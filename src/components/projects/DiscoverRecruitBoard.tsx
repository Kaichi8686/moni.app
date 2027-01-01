"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  listOpenRecruitmentsForDiscover,
  searchOpenRecruitmentsForDiscover,
  type ProjectRecruitment,
} from "@/lib/projects/projectRecruitments";
import { Chips } from "@/app/messages/_components/FormSheet";
import { RecruitTeamInfo } from "@/components/projects/RecruitTeamInfo";
import { JOIN_REASONS, toggleItem } from "@/lib/projects/recruitmentTeamInfo";
import { applyToRecruitment } from "@/lib/projects/projectRecruitmentApplications";
import { DiscoverProjectLists, type DiscoverProjectItem } from "@/components/explore/DiscoverProjectLists";
import {
  DISCOVER_LINK_BUTTON,
  DISCOVER_TEXTAREA,
  DiscoverDetailHeader,
  DiscoverEmpty,
  DiscoverSearchField,
  DiscoverTileSkeleton,
} from "@/components/explore/discoverUi";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { supabase } from "@/lib/supabase";
import { EMPTY_SIMILARITY_TAGS, fetchMySimilarityTags, similarityReasonLabel } from "@/lib/discover/mySimilarityTags";
import { hasAnySimilarityTags, type SimilarityResult, type SimilarityTags } from "@/lib/discover/recommendFriends";
import { businessTypeKeywords, scoreProjectMatch } from "@/lib/discover/recommendProjects";
import { ilikeOrFilter, mergeById, projectTagOrFilters } from "@/lib/discover/serverMatch";

/** 募集テーブルで「求める人材」「内容」として探す列 */
const RECRUIT_MATCH_COLUMNS = { wanted: ["skill_name", "title"], topic: ["title", "message"] };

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
  const [joinReasons, setJoinReasons] = useState<string[]>([]);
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

  const searching = Boolean(query.trim());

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
        message:
          [
            ...JOIN_REASONS.filter((r) => joinReasons.includes(r.key)).map((r) => tx(r.ja, r.en)),
            joinMsgDraft.trim(),
          ]
            .filter(Boolean)
            .join("\n") || tx("参加したいです", "I'd like to join"),
      });
      setPendingIds((prev) => new Set(prev).add(row.projectId));
      setDetail(null);
      setJoinMsgDraft("");
      setJoinReasons([]);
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

  const items: DiscoverProjectItem[] = browseList.map((r) => {
    const match = matchById.get(r.id);
    return {
      id: r.id,
      projectId: r.projectId,
      title: r.title,
      sub: r.projectName,
      reason: similarityReasonLabel(match?.reasonKind, match?.reasonTags, locale, "project"),
      businessType: r.projectBusinessType,
      thumbnailUrl: r.projectThumbnailUrl,
      mine: memberIds.has(r.projectId),
      onOpen: () => {
        setDetail(r);
        setJoinMsgDraft("");
        setJoinReasons([]);
      },
    };
  });

  return (
    <div className="h-full">
      {externalQuery === undefined ? (
        <DiscoverSearchField
          value={query}
          onChange={setQuery}
          placeholder={tx("欲しい人材・キーワードで検索", "Search by talent or keyword")}
          label={tx("募集を検索", "Search open roles")}
        />
      ) : null}

      {toast ? <p className="mb-3 text-[14px] font-bold text-[#A85600]">{toast}</p> : null}

      <div className={externalQuery === undefined ? "mt-5" : ""}>
        {loading ? <DiscoverTileSkeleton /> : null}
        {!loading && browseList.length === 0 ? (
          <DiscoverEmpty
            title={
              query.trim()
                ? tx("条件に合う募集はありません。", "No open roles match your search.")
                : tx("まだ公開中の募集がありません。", "No open recruitments yet.")
            }
            hint={
              fallbackHint
                ? tx(
                    "プロジェクトの「募集」から欲しい人材を追加するとここに表示されます。",
                    "Add openings from a project’s Recruit screen to show them here.",
                  )
                : tx("キーワードを変えて探してみてください。", "Try another keyword.")
            }
          />
        ) : null}
        {!loading && browseList.length > 0 ? (
          <DiscoverProjectLists
            key={query.trim()}
            items={items}
            similarTitle={tx("興味が近い募集", "Roles matching your interests")}
            resultTitle={searching ? tx(`${items.length}件見つかりました`, `${items.length} found`) : undefined}
          />
        ) : null}
      </div>

      {portalReady && detail
        ? createPortal(
            <div
              className="fixed inset-0 z-[100] flex flex-col bg-white pt-[env(safe-area-inset-top,0px)]"
              role="dialog"
              aria-modal="true"
              aria-labelledby="recruit-detail-title"
            >
              <DiscoverDetailHeader
                id="recruit-detail-title"
                title={tx("募集詳細", "Recruitment details")}
                onClose={() => setDetail(null)}
              />
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                <p className="text-[26px] font-black leading-snug text-[#202124]">
                  {detail.title}
                </p>
                <p className="mt-1.5 text-sm text-[#5F6368]">{detail.projectName}</p>
                {detail.message ? (
                  <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[#202124]">{detail.message}</p>
                ) : null}
                <p className="mt-3 text-[12px] text-[#5F6368]">
                  {[detail.skillName, detail.duration, detail.compensation].filter(Boolean).join(" · ")}
                </p>
                <RecruitTeamInfo key={detail.id} recruitmentId={detail.id} projectId={detail.projectId} />

                <div className="mt-6 flex flex-col gap-2">
                  {memberIds.has(detail.projectId) ? (
                    <>
                      <p className="rounded-2xl bg-[#FFF4E0] px-4 py-3 text-center text-[13px] text-[#8A4A00]">
                        {tx(
                          "これはあなたのプロジェクトの募集です。",
                          "This is your project’s recruitment.",
                        )}
                      </p>
                      <Link
                        href={`/projects/${detail.projectId}/recruit`}
                        className={DISCOVER_LINK_BUTTON}
                        onClick={() => setDetail(null)}
                      >
                        {tx("募集を管理する", "Manage recruitments")}
                      </Link>
                    </>
                  ) : (
                    <>
                      <p className="rounded-2xl bg-[#f8f9fa] px-4 py-3 text-center text-[13px] text-[#5F6368]">
                        {tx(
                          "参加申請が承認されると、プロジェクトの中身を見られます。",
                          "Once your join request is approved, you can open the project.",
                        )}
                      </p>
                      {uid ? (
                        pendingIds.has(detail.projectId) ? (
                          <p className="text-center text-sm font-extrabold text-[#A85600]">
                            {tx("参加申請済みです", "Join request already sent")}
                          </p>
                        ) : (
                          <>
                            <p className="mt-2 text-[13px] font-extrabold text-[#202124]">
                              {tx("伝えたいことを選ぶ（いくつでも）", "Pick what you want to say (any number)")}
                            </p>
                            <Chips
                              options={JOIN_REASONS.map((r) => ({ value: r.key, label: tx(r.ja, r.en) }))}
                              selected={joinReasons}
                              onToggle={(v) => setJoinReasons((prev) => toggleItem(prev, v))}
                            />
                            <textarea
                              className={DISCOVER_TEXTAREA}
                              rows={2}
                              placeholder={tx("ほかに伝えたいこと（任意）", "Anything else? (optional)")}
                              value={joinMsgDraft}
                              onChange={(e) => setJoinMsgDraft(e.target.value)}
                            />
                            <DuoButton
                            fullWidth
                              disabled={busyId === detail.projectId}
                              onClick={() => void submitJoin(detail)}
                            >
                              {busyId === detail.projectId
                                ? tx("送信中…", "Sending…")
                                : tx("参加申請を送る", "Send join request")}
                            </DuoButton>
                          </>
                        )
                      ) : (
                        <p className="text-center text-xs text-[#5F6368]">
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
