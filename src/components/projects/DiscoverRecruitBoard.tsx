"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { PROJECT_ICON_BG, projectHashIndex } from "@/lib/projects/projectCardVisual";
import {
  listOpenRecruitmentsForDiscover,
  searchOpenRecruitmentsForDiscover,
  type ProjectRecruitment,
} from "@/lib/projects/projectRecruitments";
import { applyToRecruitment } from "@/lib/projects/projectRecruitmentApplications";
import { StackSkeleton } from "@/components/ui/Skeleton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { supabase } from "@/lib/supabase";
import { EMPTY_SIMILARITY_TAGS, fetchMySimilarityTags, similarityReasonLabel } from "@/lib/discover/mySimilarityTags";
import { hasAnySimilarityTags, type SimilarityResult, type SimilarityTags } from "@/lib/discover/recommendFriends";
import { businessTypeKeywords, scoreProjectMatch } from "@/lib/discover/recommendProjects";
import { ilikeOrFilter, mergeById, projectTagOrFilters } from "@/lib/discover/serverMatch";

/** 募集テーブルで「求める人材」「内容」として探す列 */
const RECRUIT_MATCH_COLUMNS = { wanted: ["skill_name", "title"], topic: ["title", "message"] };

function lineLabel(bt: string | null | undefined, tx: (ja: string, en: string) => string) {
  if (bt === "maker") return tx("ものづくり・実験系", "Making & experiments");
  if (bt === "software") return tx("アプリ・デジタル系", "Apps & digital");
  if (bt === "social") return tx("社会・地域・奉仕系", "Social & community");
  return tx("系統未設定", "Uncategorized");
}

type Props = {
  /** 親が検索欄を持つ場合の検索語（指定時は自前の検索欄を出さない） */
  query?: string;
};

export function DiscoverRecruitBoard({ query: externalQuery }: Props = {}) {
  const { tx, locale } = useI18n();
  const [loading, setLoading] = useState(true);
  const [uid, setUid] = useState<string | null>(null);
  const [memberIds, setMemberIds] = useState<Set<string>>(new Set());
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [rows, setRows] = useState<ProjectRecruitment[]>([]);
  const [ownQuery, setQuery] = useState("");
  const query = externalQuery ?? ownQuery;
  const [detail, setDetail] = useState<ProjectRecruitment | null>(null);
  const [joinMsgDraft, setJoinMsgDraft] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [portalReady, setPortalReady] = useState(false);
  const [fallbackHint, setFallbackHint] = useState(false);
  const [myTags, setMyTags] = useState<SimilarityTags>(EMPTY_SIMILARITY_TAGS);
  /** 検索語でサーバーから拾った募集（新着80件より古いものも含む） */
  const [searchRows, setSearchRows] = useState<ProjectRecruitment[]>([]);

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
      const tags = userId ? await fetchMySimilarityTags(supabase, userId) : EMPTY_SIMILARITY_TAGS;
      setMyTags(tags);

      const [list, matched] = await Promise.all([
        listOpenRecruitmentsForDiscover(supabase, { limit: 80 }),
        // 自分の興味・スキルに当てはまる募集は、古くても全件から拾う
        searchOpenRecruitmentsForDiscover(supabase, projectTagOrFilters(tags, RECRUIT_MATCH_COLUMNS)).catch(
          () => [] as ProjectRecruitment[],
        ),
      ]);
      const merged = mergeById(list, matched);
      setRows(merged);
      setFallbackHint(merged.length === 0);
    } catch {
      setRows([]);
      setFallbackHint(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // 検索語があれば、読み込み済みの一覧に無い古い募集もサーバーから探す
  useEffect(() => {
    const filter = ilikeOrFilter(["title", "message", "skill_name"], [query.trim()]);
    if (!supabase || !filter) {
      setSearchRows([]);
      return;
    }
    const client = supabase;
    let cancelled = false;
    const handle = window.setTimeout(() => {
      void searchOpenRecruitmentsForDiscover(client, [filter], { limitEach: 100 })
        .then((found) => {
          if (!cancelled) setSearchRows(found);
        })
        .catch(() => {
          if (!cancelled) setSearchRows([]);
        });
    }, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [query]);

  const allRows = useMemo(() => mergeById(rows, searchRows), [rows, searchRows]);

  /** 自分の興味・スキルとの近さ（タグ未設定なら空 = 従来の並び） */
  const matchById = useMemo(() => {
    const map = new Map<string, SimilarityResult>();
    if (!hasAnySimilarityTags(myTags)) return map;
    for (const r of allRows) {
      map.set(
        r.id,
        scoreProjectMatch(myTags, {
          wanted: `${r.skillName} ${r.title}`,
          topic: `${r.title} ${r.message} ${r.projectName ?? ""} ${businessTypeKeywords(r.projectBusinessType)}`,
        }),
      );
    }
    return map;
  }, [allRows, myTags]);

  const browseList = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = allRows.filter((r) => {
      if (!q) return true;
      const hay = `${r.title} ${r.message} ${r.projectName ?? ""} ${r.skillName}`;
      return hay.toLowerCase().includes(q);
    });
    // 興味が近い順（同点は元の並び = 新着順）
    return filtered
      .map((r, i) => ({ r, i, s: matchById.get(r.id)?.score ?? 0 }))
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map(({ r }) => r);
  }, [allRows, query, matchById]);

  const hasSimilarInList = browseList.some((r) => (matchById.get(r.id)?.score ?? 0) > 0);

  async function submitJoin(row: ProjectRecruitment) {
    if (!supabase || !uid) {
      setToast(tx("ログインが必要です。", "Please sign in."));
      window.setTimeout(() => setToast(""), 2800);
      return;
    }
    setBusyId(row.projectId);
    try {
      await applyToRecruitment(supabase, {
        recruitmentId: row.id,
        projectId: row.projectId,
        applicantId: uid,
        message: joinMsgDraft.trim() || tx("参加したいです", "I'd like to join"),
      });
      setPendingIds((prev) => new Set(prev).add(row.projectId));
      setDetail(null);
      setJoinMsgDraft("");
      setToast(tx("参加申請を送信しました。", "Join request sent."));
      window.setTimeout(() => setToast(""), 2800);
    } catch (e) {
      setToast(e instanceof Error ? e.message : tx("送信に失敗しました", "Failed to send"));
      window.setTimeout(() => setToast(""), 2800);
    } finally {
      setBusyId(null);
    }
  }

  if (!supabase) return null;

  return (
    <div className="h-full">
      {externalQuery === undefined ? (
      <form
        className="grid grid-cols-[minmax(0,1fr)_48px] gap-2 sm:grid-cols-[minmax(0,1fr)_112px]"
        onSubmit={(e) => e.preventDefault()}
      >
        <input
          className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 placeholder:text-zinc-500 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 sm:text-sm"
          placeholder={tx("欲しい人材・キーワードで検索", "Search by talent or keyword")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={tx("募集を検索", "Search open roles")}
        />
        <button
          type="submit"
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-zinc-900 bg-zinc-900 px-2 text-[13px] font-semibold text-white shadow-sm transition hover:bg-zinc-800 active:scale-[0.98] sm:px-4 sm:text-sm"
          aria-label={tx("絞り込む", "Search")}
        >
          <span className="hidden sm:inline">{tx("絞り込む", "Search")}</span>
          <svg className="h-5 w-5 sm:hidden" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
        </button>
      </form>
      ) : null}

      {toast ? <p className="mt-2 text-xs font-medium text-emerald-700">{toast}</p> : null}

      <div className="mt-3">
        {!loading && browseList.length > 0 ? (
          <p className="mb-2 text-[12px] font-semibold text-zinc-500">
            {query.trim()
              ? tx(`${browseList.length}件見つかりました`, `${browseList.length} found`)
              : hasSimilarInList
                ? tx("あなたの興味に近い募集", "Open roles matching your interests")
                : tx("仲間募集中（最近更新）", "Open roles (recently updated)")}
          </p>
        ) : null}
        {loading ? <StackSkeleton count={5} className="py-2" /> : null}
        {!loading && browseList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-8 text-center">
            <p className="text-sm font-medium text-zinc-700">
              {query.trim()
                ? tx("条件に合う募集はありません。", "No open roles match your search.")
                : tx("まだ公開中の募集がありません。", "No open recruitments yet.")}
            </p>
            <p className="mt-2 text-[12px] text-zinc-500">
              {fallbackHint
                ? tx(
                    "プロジェクトの「募集」から欲しい人材を追加するとここに表示されます。",
                    "Add openings from a project’s Recruit screen to show them here.",
                  )
                : tx("キーワードを変えて探してみてください。", "Try another keyword.")}
            </p>
          </div>
        ) : null}
        {!loading && browseList.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {browseList.map((r) => {
              const c = PROJECT_ICON_BG[projectHashIndex(r.projectId, PROJECT_ICON_BG.length)];
              const thumb = r.projectThumbnailUrl?.trim();
              const isMine = memberIds.has(r.projectId);
              const match = matchById.get(r.id);
              const reason = similarityReasonLabel(match?.reasonKind, match?.reasonTags, locale, "project");
              return (
                <li key={r.id} className="min-w-0">
                  <button
                    type="button"
                    className="group flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white text-left shadow-md transition hover:-translate-y-0.5 hover:shadow-lg active:opacity-90"
                    onClick={() => {
                      setDetail(r);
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
                          {(r.title.trim().charAt(0) || "R").toUpperCase()}
                        </span>
                      )}
                      {isMine ? (
                        <span className="absolute left-2 top-2 rounded-md bg-zinc-900/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          {tx("あなた", "You")}
                        </span>
                      ) : null}
                    </div>
                    <span className="flex w-full min-w-0 flex-col gap-1 px-2.5 py-2.5">
                      <span className="line-clamp-3 w-full break-words [overflow-wrap:anywhere] text-[17px] font-bold leading-snug tracking-tight text-zinc-950 sm:text-[18px]">
                        {r.title}
                      </span>
                      <span className="line-clamp-1 w-full text-[11px] font-medium text-zinc-500">
                        {r.projectName}
                      </span>
                      <span className="line-clamp-1 w-full text-[10px] font-semibold text-indigo-800 sm:text-[11px]">
                        {reason ?? lineLabel(r.projectBusinessType, tx)}
                      </span>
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
            >
              <div className="flex shrink-0 items-center justify-between border-b border-zinc-200 px-3 py-2.5">
                <button
                  type="button"
                  className="rounded-full p-2.5 text-lg leading-none text-zinc-700 transition hover:bg-zinc-100"
                  onClick={() => setDetail(null)}
                  aria-label={tx("閉じる", "Close")}
                >
                  ←
                </button>
                <h3 className="text-sm font-semibold text-zinc-900">{tx("募集詳細", "Recruitment details")}</h3>
                <span className="w-10" />
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                <p className="text-2xl font-bold leading-snug tracking-tight text-zinc-950">
                  {detail.title}
                </p>
                <p className="mt-1.5 text-sm text-zinc-500">{detail.projectName}</p>
                {detail.message ? (
                  <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-zinc-800">{detail.message}</p>
                ) : null}
                <p className="mt-3 text-[12px] text-zinc-500">
                  {[detail.skillName, detail.duration, detail.compensation].filter(Boolean).join(" · ")}
                </p>

                <div className="mt-6 flex flex-col gap-2">
                  {memberIds.has(detail.projectId) ? (
                    <>
                      <p className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-center text-[12px] text-emerald-800">
                        {tx(
                          "これはあなたのプロジェクトの募集です。",
                          "This is your project’s recruitment.",
                        )}
                      </p>
                      <Link
                        href={`/projects/${detail.projectId}/recruit`}
                        className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-zinc-900 text-sm font-semibold text-white"
                        onClick={() => setDetail(null)}
                      >
                        {tx("募集を管理する", "Manage recruitments")}
                      </Link>
                    </>
                  ) : (
                    <>
                      <p className="rounded-xl border border-zinc-100 bg-zinc-50 px-3 py-2 text-center text-[12px] text-zinc-500">
                        {tx(
                          "参加申請が承認されると、プロジェクトの中身を見られます。",
                          "Once your join request is approved, you can open the project.",
                        )}
                      </p>
                      {uid ? (
                        pendingIds.has(detail.projectId) ? (
                          <p className="text-center text-sm font-medium text-amber-800">
                            {tx("参加申請済みです", "Join request already sent")}
                          </p>
                        ) : (
                          <>
                            <textarea
                              className="w-full resize-none rounded-xl border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-sky-500"
                              rows={2}
                              placeholder={tx("参加申請のメッセージ（任意）", "Message with your request (optional)")}
                              value={joinMsgDraft}
                              onChange={(e) => setJoinMsgDraft(e.target.value)}
                            />
                            <button
                              type="button"
                              disabled={busyId === detail.projectId}
                              onClick={() => void submitJoin(detail)}
                              className="min-h-[44px] rounded-xl border border-sky-600 bg-sky-50 text-sm font-semibold text-sky-900 disabled:opacity-50"
                            >
                              {busyId === detail.projectId
                                ? tx("送信中…", "Sending…")
                                : tx("参加申請を送る", "Send join request")}
                            </button>
                          </>
                        )
                      ) : (
                        <p className="text-center text-xs text-zinc-500">
                          {tx("参加申請にはログインが必要です", "Sign in to send a join request")}
                        </p>
                      )}
                    </>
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
