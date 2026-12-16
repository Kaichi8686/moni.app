"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase";
import type { ProjectRow } from "@/lib/projects/types";
import { PROJECT_ICON_BG, projectHashIndex } from "@/lib/projects/projectCardVisual";
import { hasProjectBriefContent, resolveProjectBrief } from "@/lib/projects/projectBrief";
import { StackSkeleton } from "@/components/ui/Skeleton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { EMPTY_SIMILARITY_TAGS, fetchMySimilarityTags, similarityReasonLabel } from "@/lib/discover/mySimilarityTags";
import { hasAnySimilarityTags, type SimilarityResult, type SimilarityTags } from "@/lib/discover/recommendFriends";
import { businessTypeKeywords, scoreProjectMatch } from "@/lib/discover/recommendProjects";
import { ilikeOrFilter, mergeById, projectTagOrFilters } from "@/lib/discover/serverMatch";
import type { SupabaseClient } from "@supabase/supabase-js";

const PROJECT_SELECT =
  "id,owner_id,name,description,category,tags,thumbnail_url,visibility,business_type,recruitment_target,recruitment_message,coaching_context,created_at,updated_at";
const PROJECT_SELECT_FALLBACK =
  "id,owner_id,name,description,category,tags,thumbnail_url,visibility,business_type,recruitment_target,recruitment_message,created_at,updated_at";

/** プロジェクトで「求める人材」「内容」として探す列 */
const PROJECT_MATCH_COLUMNS = { wanted: ["recruitment_target"], topic: ["name", "description", "recruitment_message"] };
const PROJECT_SEARCH_COLUMNS = ["name", "description", "category", "recruitment_target", "recruitment_message"];

/** 公開プロジェクトのうち orFilter に当たるもの（新着80件より古いものも対象）。失敗時は空 */
async function fetchPublicProjectsMatching(
  client: SupabaseClient,
  orFilter: string,
  limit: number,
): Promise<ProjectRow[]> {
  for (const sel of [PROJECT_SELECT, PROJECT_SELECT_FALLBACK]) {
    const { data, error } = await client
      .from("projects")
      .select(sel)
      .eq("visibility", "public")
      .or(orFilter)
      .order("updated_at", { ascending: false })
      .limit(limit);
    if (!error) return (data ?? []) as unknown as ProjectRow[];
  }
  return [];
}

type Props = {
  showSectionHeader?: boolean;
  /** 仲間募集中のプロジェクトだけ表示（自分の募集も含む） */
  recruitBoard?: boolean;
  /** 親が検索欄を持つ場合の検索語（指定時は自前の検索欄を出さない） */
  query?: string;
};

function formatLaunchedAt(iso: string, locale: "ja" | "en"): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale === "en" ? "en-US" : "ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function DiscoverPublicProjects({ showSectionHeader = true, recruitBoard = false, query: externalQuery }: Props) {
  const { tx, locale } = useI18n();
  const [loading, setLoading] = useState(true);
  const [uid, setUid] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [ownerNames, setOwnerNames] = useState<Record<string, string>>({});
  const [memberIds, setMemberIds] = useState<Set<string>>(new Set());
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [ownQuery, setQuery] = useState("");
  const query = externalQuery ?? ownQuery;
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [detailProject, setDetailProject] = useState<ProjectRow | null>(null);
  const [joinMsgDraft, setJoinMsgDraft] = useState("");
  const [portalReady, setPortalReady] = useState(false);
  const [myTags, setMyTags] = useState<SimilarityTags>(EMPTY_SIMILARITY_TAGS);
  /** 検索語でサーバーから拾ったプロジェクト（新着80件より古いものも含む） */
  const [searchProjects, setSearchProjects] = useState<ProjectRow[]>([]);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  const load = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const userId = session?.session?.user.id ?? null;
      setUid(userId);

      const pubRes = await supabase
        .from("projects")
        .select(PROJECT_SELECT)
        .eq("visibility", "public")
        .order("updated_at", { ascending: false })
        .limit(80);

      let rows: ProjectRow[] = [];
      if (pubRes.error) {
        const msg = pubRes.error.message ?? "";
        const schemaMismatch =
          pubRes.error.code === "42703" ||
          pubRes.error.code === "PGRST204" ||
          msg.includes("does not exist") ||
          msg.includes("schema cache");
        if (!schemaMismatch) {
          setProjects([]);
          return;
        }
        const fallback = await supabase
          .from("projects")
          .select(PROJECT_SELECT_FALLBACK)
          .eq("visibility", "public")
          .order("updated_at", { ascending: false })
          .limit(80);
        if (fallback.error) {
          setProjects([]);
          return;
        }
        rows = (fallback.data ?? []) as ProjectRow[];
      } else {
        rows = (pubRes.data ?? []) as ProjectRow[];
      }
      const tags = userId ? await fetchMySimilarityTags(supabase, userId) : EMPTY_SIMILARITY_TAGS;
      setMyTags(tags);
      // 自分の興味・スキルに当てはまるプロジェクトは、古くても全件から拾う
      const client = supabase;
      const matched = await Promise.all(
        projectTagOrFilters(tags, PROJECT_MATCH_COLUMNS).map((f) => fetchPublicProjectsMatching(client, f, 40)),
      );
      rows = mergeById(rows, ...matched);

      const ownerIds = [...new Set(rows.map((p) => p.owner_id))];
      const nameMap: Record<string, string> = {};
      if (ownerIds.length > 0) {
        const { data: profiles } = await supabase.from("profiles").select("id,display_name").in("id", ownerIds);
        for (const p of profiles ?? []) {
          nameMap[p.id as string] = ((p.display_name as string | null) ?? "").trim() || tx("オーナー", "Owner");
        }
      }
      setOwnerNames(nameMap);

      let memSet = new Set<string>();
      let pendSet = new Set<string>();

      if (userId) {
        const { data: mems } = await supabase.from("project_members").select("project_id").eq("user_id", userId);
        memSet = new Set((mems ?? []).map((m: { project_id: string }) => m.project_id));

        const { data: reqs } = await supabase
          .from("project_join_requests")
          .select("project_id")
          .eq("requester_id", userId)
          .eq("status", "pending");
        pendSet = new Set((reqs ?? []).map((r: { project_id: string }) => r.project_id));
      }

      setMemberIds(memSet);
      setPendingIds(pendSet);
      setProjects(rows);
    } finally {
      setLoading(false);
    }
  }, [tx]);

  useEffect(() => {
    void load();
  }, [load]);

  // 検索語があれば、読み込み済みの一覧に無い古いプロジェクトもサーバーから探す
  useEffect(() => {
    const filter = ilikeOrFilter(PROJECT_SEARCH_COLUMNS, [query.trim()]);
    if (!supabase || !filter) {
      setSearchProjects([]);
      return;
    }
    const client = supabase;
    let cancelled = false;
    const handle = window.setTimeout(() => {
      void (async () => {
        const found = await fetchPublicProjectsMatching(client, filter, 100);
        if (cancelled) return;
        setSearchProjects(found);
        const missing = [...new Set(found.map((p) => p.owner_id))];
        if (missing.length === 0) return;
        const { data: profiles } = await client.from("profiles").select("id,display_name").in("id", missing);
        if (cancelled) return;
        setOwnerNames((prev) => {
          const next = { ...prev };
          for (const p of profiles ?? []) {
            if (next[p.id as string]) continue;
            next[p.id as string] = ((p.display_name as string | null) ?? "").trim() || tx("オーナー", "Owner");
          }
          return next;
        });
      })();
    }, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [query, tx]);

  const allProjects = useMemo(() => mergeById(projects, searchProjects), [projects, searchProjects]);

  /** 自分の興味・スキルとの近さ（タグ未設定なら空 = 従来の並び） */
  const matchById = useMemo(() => {
    const map = new Map<string, SimilarityResult>();
    if (!hasAnySimilarityTags(myTags)) return map;
    for (const p of allProjects) {
      map.set(
        p.id,
        scoreProjectMatch(myTags, {
          wanted: p.recruitment_target ?? "",
          topic: [
            p.name,
            p.description ?? "",
            p.category ?? "",
            (p.tags ?? []).join(" "),
            p.recruitment_message ?? "",
            businessTypeKeywords(p.business_type),
          ].join(" "),
        }),
      );
    }
    return map;
  }, [allProjects, myTags]);

  const browseList = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = allProjects.filter((p) => {
      const recruiting = Boolean(p.recruitment_target?.trim() || p.recruitment_message?.trim());
      const isMine = memberIds.has(p.id);
      // 通常のプロジェクト一覧では参加済みを隠す。募集ボードでは自分の募集も見えるようにする。
      if (isMine && !(recruitBoard && recruiting)) return false;
      if (recruitBoard && !recruiting) return false;
      if (!q) return true;
      const hay = `${p.name} ${p.description ?? ""} ${p.category ?? ""} ${(p.tags ?? []).join(" ")} ${p.recruitment_target ?? ""} ${p.recruitment_message ?? ""}`;
      return hay.toLowerCase().includes(q);
    });
    return [...filtered].sort((a, b) => {
      // 興味が近い順 → 募集中 → 最近更新
      const as = matchById.get(a.id)?.score ?? 0;
      const bs = matchById.get(b.id)?.score ?? 0;
      if (bs !== as) return bs - as;
      const ar = Boolean(a.recruitment_target?.trim() || a.recruitment_message?.trim()) ? 1 : 0;
      const br = Boolean(b.recruitment_target?.trim() || b.recruitment_message?.trim()) ? 1 : 0;
      if (br !== ar) return br - ar;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
  }, [allProjects, memberIds, query, recruitBoard, matchById]);

  const hasSimilarInList = browseList.some((p) => (matchById.get(p.id)?.score ?? 0) > 0);

  async function submitJoin(projectId: string) {
    if (!supabase || !uid) {
      setToast(tx("ログインが必要です。", "Please sign in."));
      window.setTimeout(() => setToast(""), 2800);
      return;
    }
    setBusyId(projectId);
    setToast("");
    try {
      const { error } = await supabase.from("project_join_requests").insert({
        project_id: projectId,
        requester_id: uid,
        message: joinMsgDraft.trim() || tx("参加したいです", "I'd like to join"),
      });
      if (error) {
        setToast(error.message);
        return;
      }
      setPendingIds((prev) => new Set(prev).add(projectId));
      setDetailProject(null);
      setJoinMsgDraft("");
      setToast(tx("参加申請を送信しました。", "Join request sent."));
      window.setTimeout(() => setToast(""), 2800);
    } finally {
      setBusyId(null);
    }
  }

  if (!supabase) return null;

  const detail = detailProject;
  const detailPending = detail ? pendingIds.has(detail.id) : false;
  const detailBusy = detail ? busyId === detail.id : false;
  const toastOk = toast.includes("送信") || toast.toLowerCase().includes("sent");

  function typeLabel(bt: ProjectRow["business_type"]) {
    if (bt === "maker") return tx("モノづくりタイプ", "Maker");
    if (bt === "software") return tx("ソフトウェアタイプ", "Software");
    if (bt === "social") return tx("社会奉仕タイプ", "Social");
    return tx("タイプ未設定", "Type unset");
  }

  function lineLabel(bt: ProjectRow["business_type"]) {
    if (bt === "maker") return tx("ものづくり・実験系", "Making & experiments");
    if (bt === "software") return tx("アプリ・デジタル系", "Apps & digital");
    if (bt === "social") return tx("社会・地域・奉仕系", "Social & community");
    return tx("系統未設定", "Uncategorized");
  }

  return (
    <div className="h-full">
      {showSectionHeader ? (
        <div className="mb-3">
          <h4 className="text-sm font-semibold text-zinc-900">
            {recruitBoard
              ? tx("仲間を募集中のプロジェクト", "Projects recruiting teammates")
              : tx("プロジェクトを探す", "Discover projects")}
          </h4>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
            {recruitBoard
              ? tx(
                  "欲しい人材を公開しているプロジェクトだけ表示します。カードをタップして詳細を見られます。",
                  "Only projects with open roles. Tap a card for details.",
                )
              : tx(
                  "欲しい人材を募集中の公開プロジェクトもここから見つかります。カードをタップして詳細を見られます。",
                  "Find public projects recruiting talent here. Tap a card for details.",
                )}
          </p>
        </div>
      ) : null}

      {externalQuery === undefined ? (
      <form
        className="grid grid-cols-[minmax(0,1fr)_48px] gap-2 sm:grid-cols-[minmax(0,1fr)_112px]"
        onSubmit={(event) => event.preventDefault()}
      >
        <input
          className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 placeholder:text-zinc-500 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 sm:text-sm"
          placeholder={tx("欲しい人材・キーワードで検索", "Search by talent or keyword")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={
            recruitBoard
              ? tx("募集を検索", "Search open roles")
              : tx("公開プロジェクトを検索", "Search public projects")
          }
        />
        <button
          type="submit"
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-zinc-900 bg-zinc-900 px-2 text-[13px] font-semibold text-white shadow-sm transition hover:bg-zinc-800 active:scale-[0.98] sm:px-4 sm:text-sm"
          aria-label={tx("絞り込む", "Search")}
        >
          <svg className="h-5 w-5 sm:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
          <span className="hidden sm:inline">{tx("絞り込む", "Search")}</span>
        </button>
      </form>
      ) : null}

      {toast ? (
        <p className={`mt-2 text-xs font-medium ${toastOk ? "text-emerald-700" : "text-rose-600"}`}>{toast}</p>
      ) : null}

      <div className="mt-3">
        {!loading && browseList.length > 0 && !query.trim() ? (
          <p className="mb-2 text-[12px] font-semibold text-zinc-500">
            {hasSimilarInList
              ? recruitBoard
                ? tx("あなたの興味に近い募集", "Open roles matching your interests")
                : tx("あなたの興味に近いプロジェクト", "Projects matching your interests")
              : recruitBoard
                ? tx("仲間募集中（最近更新）", "Open roles (recently updated)")
                : tx("注目のプロジェクト（最近更新）", "Featured projects (recently updated)")}
          </p>
        ) : null}
        {!loading && browseList.length > 0 && query.trim() ? (
          <p className="mb-2 text-[12px] font-semibold text-zinc-500">
            {tx(`${browseList.length}件見つかりました`, `${browseList.length} found`)}
          </p>
        ) : null}
        {loading ? <StackSkeleton count={5} className="py-2" /> : null}
        {!loading && browseList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-8 text-center">
            <p className="text-sm font-medium text-zinc-700">
              {query.trim()
                ? recruitBoard
                  ? tx("条件に合う募集はありません。", "No open roles match your search.")
                  : tx("条件に合う公開プロジェクトはありません。", "No public projects match your search.")
                : recruitBoard
                  ? tx("まだ公開中の募集がありません。", "No open recruitments yet.")
                  : uid
                    ? tx("まだおすすめが少ないです。検索して探してみましょう。", "Few recommendations yet. Try searching.")
                    : tx("ログインすると公開プロジェクトに応募できます。", "Sign in to apply to public projects.")}
            </p>
            {!query.trim() ? (
              <p className="mt-2 text-[12px] text-zinc-500">
                {recruitBoard
                  ? tx("プロジェクトの「募集」から欲しい人材を公開できます", "Post open roles from a project’s Recruit screen.")
                  : tx("名前・説明・カテゴリから検索できます", "Search by name, description, or category.")}
              </p>
            ) : null}
          </div>
        ) : null}
        {!loading && browseList.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {browseList.map((p) => {
              const c = PROJECT_ICON_BG[projectHashIndex(p.id, PROJECT_ICON_BG.length)];
              const thumb = p.thumbnail_url?.trim();
              const recruiting = Boolean(p.recruitment_target?.trim() || p.recruitment_message?.trim());
              const isMine = memberIds.has(p.id);
              const match = matchById.get(p.id);
              const reason = similarityReasonLabel(match?.reasonKind, match?.reasonTags, locale, "project");
              return (
                <li key={p.id} className="min-w-0">
                  <button
                    type="button"
                    className="group flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white text-left shadow-md transition hover:-translate-y-0.5 hover:shadow-lg active:opacity-90"
                    onClick={() => {
                      setDetailProject(p);
                      setJoinMsgDraft("");
                    }}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-100">
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumb}
                          alt=""
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <span
                          className={`flex h-full w-full items-center justify-center text-4xl font-semibold text-white sm:text-5xl ${c}`}
                        >
                          {(p.name.trim().charAt(0) || "P").toUpperCase()}
                        </span>
                      )}
                      {isMine ? (
                        <span className="absolute left-2 top-2 rounded-md bg-zinc-900/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          {tx("あなた", "You")}
                        </span>
                      ) : null}
                    </div>
                    <span className="flex w-full min-w-0 flex-col gap-0.5 px-2.5 py-2.5">
                      {recruitBoard ? (
                        <>
                          <span className="line-clamp-2 w-full break-words [overflow-wrap:anywhere] text-[14px] font-semibold leading-snug text-zinc-900 sm:text-[15px]">
                            {p.recruitment_target?.trim() || tx("仲間募集", "Recruiting")}
                          </span>
                          <span className="line-clamp-1 w-full text-[11px] font-medium text-zinc-500">
                            {p.name}
                          </span>
                          <span className="line-clamp-1 w-full text-[10px] font-semibold text-indigo-800 sm:text-[11px]">
                            {reason ?? lineLabel(p.business_type)}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="line-clamp-2 w-full break-words [overflow-wrap:anywhere] text-[14px] font-semibold leading-snug text-zinc-900 sm:text-[15px]">
                            {p.name}
                          </span>
                          <span className="line-clamp-1 w-full text-[10px] font-semibold text-indigo-800 sm:text-[11px]">
                            {reason ?? lineLabel(p.business_type)}
                          </span>
                          <span
                            className={`line-clamp-1 w-full text-[11px] font-medium ${recruiting ? "text-emerald-700" : "text-zinc-500"}`}
                          >
                            {recruiting
                              ? p.recruitment_target?.trim() || tx("仲間募集", "Recruiting")
                              : tx("公開中", "Public")}
                          </span>
                        </>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

      {portalReady && detail
        ? createPortal(
            <div
              className="fixed inset-0 z-[100] flex flex-col bg-white pt-[env(safe-area-inset-top,0px)]"
              role="dialog"
              aria-modal="true"
              aria-labelledby="project-detail-title"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-3 py-2.5">
                <button
                  type="button"
                  className="rounded-full p-2.5 text-lg leading-none text-zinc-700 transition hover:bg-zinc-100"
                  onClick={() => setDetailProject(null)}
                  aria-label={tx("閉じる", "Close")}
                >
                  ←
                </button>
                <h3 id="project-detail-title" className="text-sm font-semibold text-zinc-900">
                  {tx("プロジェクト詳細", "Project details")}
                </h3>
                <span className="w-11 shrink-0" aria-hidden />
              </div>

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 pt-4">
                  <div className="flex gap-3">
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-indigo-50 ring-1 ring-indigo-100">
                      {detail.thumbnail_url?.trim() ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={detail.thumbnail_url.trim()} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span
                          className={`flex h-full w-full items-center justify-center text-3xl text-white ${PROJECT_ICON_BG[projectHashIndex(detail.id, PROJECT_ICON_BG.length)]}`}
                        >
                          {(detail.name.trim().charAt(0) || "P").toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className="text-[22px] font-bold leading-tight tracking-tight text-zinc-900">{detail.name}</p>
                      <p className="mt-1 text-xs text-zinc-500">{typeLabel(detail.business_type ?? null)}</p>
                      {detail.category?.trim() ? (
                        <p className="mt-1.5 inline-block rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                          {detail.category}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <dl className="mt-6 space-y-4 text-sm">
                    {(() => {
                      const brief = resolveProjectBrief({
                        coachingContext: detail.coaching_context,
                        description: detail.description,
                      });
                      if (hasProjectBriefContent(brief)) {
                        return (
                          <>
                            {brief.problemMotivation ? (
                              <div>
                                <dt className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                                  {tx(
                                    "どのようなことを解決したくて思いついたか",
                                    "What problem sparked this project",
                                  )}
                                </dt>
                                <dd className="mt-1 whitespace-pre-wrap leading-relaxed text-zinc-800">
                                  {brief.problemMotivation}
                                </dd>
                              </div>
                            ) : null}
                            {brief.projectGoal ? (
                              <div>
                                <dt className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                                  {tx("このプロジェクトのゴール", "Project goal")}
                                </dt>
                                <dd className="mt-1 whitespace-pre-wrap leading-relaxed text-zinc-800">
                                  {brief.projectGoal}
                                </dd>
                              </div>
                            ) : null}
                            {brief.whatToDo ? (
                              <div>
                                <dt className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                                  {tx("何をするのか", "What we’ll do")}
                                </dt>
                                <dd className="mt-1 whitespace-pre-wrap leading-relaxed text-zinc-800">
                                  {brief.whatToDo}
                                </dd>
                              </div>
                            ) : null}
                          </>
                        );
                      }
                      return (
                        <div>
                          <dt className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                            {tx("説明", "Description")}
                          </dt>
                          <dd className="mt-1 whitespace-pre-wrap leading-relaxed text-zinc-800">
                            {detail.description?.trim() || tx("未設定", "Not set")}
                          </dd>
                        </div>
                      );
                    })()}
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                        {tx("発足", "Launched")}
                      </dt>
                      <dd className="mt-1 text-zinc-800">{formatLaunchedAt(detail.created_at, locale)}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                        {tx("オーナー", "Owner")}
                      </dt>
                      <dd className="mt-1 text-zinc-800">
                        {ownerNames[detail.owner_id] ?? tx("オーナー", "Owner")}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                        {tx("欲しい仲間・姿勢", "Who we’re looking for")}
                      </dt>
                      <dd className="mt-1 whitespace-pre-wrap leading-relaxed text-zinc-800">
                        {detail.recruitment_target?.trim() || tx("未設定", "Not set")}
                      </dd>
                    </div>
                    {(detail.recruitment_message ?? "").trim() ? (
                      <div>
                        <dt className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                          {tx("理念・ビジョン", "Vision")}
                        </dt>
                        <dd className="mt-1 whitespace-pre-wrap leading-relaxed text-zinc-800">
                          {detail.recruitment_message}
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  {memberIds.has(detail.id) ? (
                    <p className="mt-6 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-center text-[12px] leading-relaxed text-emerald-800">
                      {tx(
                        "これはあなたのプロジェクトの募集です。探すタブにもこのように表示されます。",
                        "This is your project’s recruitment. This is how it appears on Discover.",
                      )}
                    </p>
                  ) : (
                    <p className="mt-6 rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2 text-center text-[12px] leading-relaxed text-zinc-500">
                      {tx(
                        "探すタブからは説明と募集内容のみ確認できます。中身を見るには参加申請が承認される必要があります。",
                        "From Discover you can only view the description and recruitment info. Join and get approved to open the project.",
                      )}
                    </p>
                  )}
                </div>

                <div className="shrink-0 border-t border-zinc-200 bg-white px-5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] pt-3">
                  {memberIds.has(detail.id) ? (
                    <Link
                      href={`/projects/${detail.id}/recruit`}
                      className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-zinc-900 text-sm font-semibold text-white"
                      onClick={() => setDetailProject(null)}
                    >
                      {tx("募集を編集する", "Edit recruitment")}
                    </Link>
                  ) : uid ? (
                    detailPending ? (
                      <p className="py-2 text-center text-sm font-medium text-amber-800">
                        {tx("参加申請済みです", "Join request already sent")}
                      </p>
                    ) : (
                      <div className="flex flex-col gap-2">
                        <textarea
                          className="w-full resize-none rounded-xl border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-sky-500"
                          rows={2}
                          placeholder={tx("参加申請のメッセージ（任意）", "Message with your request (optional)")}
                          value={joinMsgDraft}
                          onChange={(e) => setJoinMsgDraft(e.target.value)}
                        />
                        <button
                          type="button"
                          disabled={detailBusy}
                          onClick={() => void submitJoin(detail.id)}
                          className="min-h-[44px] rounded-xl border border-sky-600 bg-sky-50 text-sm font-semibold text-sky-900 disabled:opacity-50"
                        >
                          {detailBusy ? tx("送信中…", "Sending…") : tx("参加申請を送る", "Send join request")}
                        </button>
                      </div>
                    )
                  ) : (
                    <p className="py-2 text-center text-xs text-zinc-500">
                      {tx("参加申請にはログインが必要です", "Sign in to send a join request")}
                    </p>
                  )}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
