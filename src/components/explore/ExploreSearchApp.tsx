"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { AppBottomNav } from "@/components/AppBottomNav";
import { AppBrandHeader } from "@/components/AppBrandHeader";
import { ExploreFriendCard } from "@/components/explore/ExploreFriendCard";
import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import { ProjectNoticeBell } from "@/components/projects/ProjectNoticeBell";
import { CardGridSkeleton } from "@/components/ui/Skeleton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { readStoredAvatarUrl } from "@/lib/memberAvatar";
import { ageFromBirthday } from "@/lib/profile/birthday";
import { toggleFollowRelation } from "@/lib/profile/followActions";
import { fetchMySimilarityTags, similarityReasonLabel } from "@/lib/discover/mySimilarityTags";
import { profilesOverlapOrFilter } from "@/lib/discover/serverMatch";
import {
  hasAnySimilarityTags,
  rankBySimilarity,
  type SimilarityReasonKind,
  type SimilarityTags,
} from "@/lib/discover/recommendFriends";
import { parseInterestFields } from "@/lib/profile/interestFields";
import { parseStringTagArray } from "@/lib/profile/skillsTraits";
import { parseSocialIssues } from "@/lib/profile/socialIssues";
import { supabase, supabaseEnabled } from "@/lib/supabase";

const DiscoverPublicProjects = dynamic(
  () => import("@/components/projects/DiscoverPublicProjects").then((m) => m.DiscoverPublicProjects),
);
const DiscoverRecruitBoard = dynamic(
  () => import("@/components/projects/DiscoverRecruitBoard").then((m) => m.DiscoverRecruitBoard),
);
const ExploreFriendProfilePreview = dynamic(
  () => import("@/components/explore/ExploreFriendProfilePreview").then((m) => m.ExploreFriendProfilePreview),
);

type ExploreSegment = "friends" | "projects";
/** プロジェクトタブ内の切り替え（旧「募集」タブは recruiting に統合） */
type ProjectFilter = "all" | "recruiting";

type MatchMember = {
  id?: string;
  name: string;
  goal: string;
  strength: string;
  avatarUrl?: string | null;
  birthday?: string | null;
  age?: number | null;
  gender?: string | null;
  country?: string | null;
  skills?: string[];
  traits?: string[];
  interestFields?: string[];
  socialIssues?: string[];
  /** おすすめ理由（共通点） */
  reasonKind?: SimilarityReasonKind | null;
  reasonTags?: string[];
};

type PeerProjectSummary = {
  id: string;
  name: string;
  description: string;
  visibility: string;
  updated_at?: string;
};

const INPUT_CLASS =
  "min-h-[44px] rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-base text-zinc-900 placeholder:text-zinc-500 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 sm:text-sm";

/** 日本語はスペースなしでも1語として扱えるよう、区切りが無ければ全文を1キーワードにする */
function matchingKeywords(raw: string): string[] {
  const t = raw.trim();
  if (!t) return [];
  const parts = t.split(/[\s、。,.，．]+/).filter(Boolean);
  return parts.length > 0 ? parts : [t];
}

/** LIKE の % _ をユーザー入力から除く */
function sanitizeLikeTerm(term: string): string {
  return term.replace(/%/g, "").replace(/_/g, "").trim();
}

function strengthFromRole(role: string | null | undefined): string {
  if (role === "investor") return "投資/事業経験";
  if (role === "parent") return "保護者視点";
  return "子ども起業家";
}

function mapProfileToMatchMember(row: {
  id: string;
  display_name: string | null;
  goal: string | null;
  role: string | null;
  avatar_url?: string | null;
  birthday?: string | null;
  age?: number | string | null;
  gender?: string | null;
  country?: string | null;
  skills?: unknown;
  traits?: unknown;
  interest_fields?: unknown;
  social_issues?: unknown;
}): MatchMember {
  const id = row.id;
  const skills = parseStringTagArray(row.skills);
  const traits = parseStringTagArray(row.traits);
  const interestFields = parseInterestFields(row.interest_fields);
  const socialIssues = parseSocialIssues(row.social_issues);
  const strength = skills[0] || strengthFromRole(row.role);
  const birthdayRaw = (row.birthday ?? "").trim().slice(0, 10);
  const birthday = /^\d{4}-\d{2}-\d{2}$/.test(birthdayRaw) ? birthdayRaw : null;
  const ageFromDob = ageFromBirthday(birthday);
  const ageLegacy =
    typeof row.age === "number" && Number.isFinite(row.age)
      ? row.age
      : typeof row.age === "string" && /^\d+$/.test(row.age)
        ? Number(row.age)
        : null;
  const age = ageFromDob ?? ageLegacy;
  const genderRaw = (row.gender ?? "").trim();
  const gender =
    genderRaw === "male" || genderRaw === "female" || genderRaw === "other" || genderRaw === "prefer_not"
      ? genderRaw
      : null;
  const country = (row.country ?? "").trim().toUpperCase() || null;
  return {
    id,
    name: row.display_name || "ユーザー",
    goal: row.goal || "目標未設定",
    strength,
    avatarUrl: (row.avatar_url ?? null) || readStoredAvatarUrl(id),
    birthday,
    age,
    gender,
    country,
    skills,
    traits,
    interestFields,
    socialIssues,
  };
}

/** おすすめ候補を何人から選ぶか（新着順にこの人数を読み、似ている順に並べ替える） */
const RECOMMEND_POOL_SIZE = 200;
const RECOMMEND_SHOW_COUNT = 12;

/** 列が未作成の環境でも動くよう、多い順に試す */
const RECOMMEND_SELECTS = [
  "id,display_name,goal,role,avatar_url,created_at,skills,traits,interest_fields,social_issues,birthday,age,gender,country",
  "id,display_name,goal,role,avatar_url,created_at,skills,traits,interest_fields,birthday,age,gender,country",
  "id,display_name,goal,role,avatar_url,created_at,skills,traits,birthday,age,gender,country",
  "id,display_name,goal,role,avatar_url,created_at",
];

function similarityTagsOf(m: MatchMember): SimilarityTags {
  return {
    interestFields: m.interestFields ?? [],
    socialIssues: m.socialIssues ?? [],
    skills: m.skills ?? [],
    traits: m.traits ?? [],
  };
}

function rowToMatchMember(row: Record<string, unknown>): MatchMember {
  return mapProfileToMatchMember({
    id: row.id as string,
    display_name: row.display_name as string | null,
    goal: row.goal as string | null,
    role: row.role as string | null,
    avatar_url: (row.avatar_url as string | null) ?? null,
    birthday: (row.birthday as string | null) ?? null,
    age: (row.age as number | string | null) ?? null,
    gender: (row.gender as string | null) ?? null,
    country: (row.country as string | null) ?? null,
    skills: row.skills,
    traits: row.traits,
    interest_fields: row.interest_fields,
    social_issues: row.social_issues,
  });
}

/** URL → タブ。旧リンク ?segment=recruit は「プロジェクト > 募集中だけ」に読み替える */
function parseExploreParams(params: URLSearchParams): { segment: ExploreSegment; filter: ProjectFilter } {
  const segment = params.get("segment");
  if (segment === "recruit") return { segment: "projects", filter: "recruiting" };
  if (segment === "projects") {
    return { segment: "projects", filter: params.get("filter") === "recruiting" ? "recruiting" : "all" };
  }
  return { segment: "friends", filter: "all" };
}

export function ExploreSearchApp() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale: language, t, tx } = useI18n();

  const [exploreSegment, setExploreSegment] = useState<ExploreSegment>(
    () => parseExploreParams(new URLSearchParams(searchParams.toString())).segment,
  );
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>(
    () => parseExploreParams(new URLSearchParams(searchParams.toString())).filter,
  );
  const [session, setSession] = useState<Session | null>(null);
  const [matchGoal, setMatchGoal] = useState("");
  const [matches, setMatches] = useState<MatchMember[]>([]);
  const [matchSource, setMatchSource] = useState<"recommended" | "search">("recommended");
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchNotice, setMatchNotice] = useState("");
  const [activeProfileMember, setActiveProfileMember] = useState<MatchMember | null>(null);
  const [peerProfileProjects, setPeerProfileProjects] = useState<PeerProjectSummary[]>([]);
  const [peerProfileProjectsLoading, setPeerProfileProjectsLoading] = useState(false);
  const [profilePortalReady, setProfilePortalReady] = useState(false);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [outgoingRequestIds, setOutgoingRequestIds] = useState<string[]>([]);
  const [followNotice, setFollowNotice] = useState("");

  useEffect(() => {
    setProfilePortalReady(true);
  }, []);

  useEffect(() => {
    const parsed = parseExploreParams(new URLSearchParams(searchParams.toString()));
    setExploreSegment(parsed.segment);
    setProjectFilter(parsed.filter);
  }, [searchParams]);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadFollowState = useCallback(async (userId: string) => {
    if (!supabase) {
      setFollowingIds([]);
      setOutgoingRequestIds([]);
      return;
    }
    const [followingRes, outgoingRes] = await Promise.all([
      supabase.from("follows").select("following_id").eq("follower_id", userId),
      supabase
        .from("follow_requests")
        .select("following_id")
        .eq("follower_id", userId)
        .eq("status", "pending"),
    ]);
    const followErrorCode = (followingRes as { error?: { code?: string } }).error?.code;
    if (followErrorCode === "42P01" || followErrorCode === "PGRST205") {
      setFollowingIds([]);
      setOutgoingRequestIds([]);
      return;
    }
    setFollowingIds(((followingRes.data ?? []) as Array<{ following_id: string }>).map((r) => r.following_id));
    setOutgoingRequestIds(
      ((outgoingRes.data ?? []) as Array<{ following_id: string }>).map((r) => r.following_id),
    );
  }, []);

  useEffect(() => {
    if (!session?.user.id) {
      setFollowingIds([]);
      setOutgoingRequestIds([]);
      return;
    }
    void loadFollowState(session.user.id);
  }, [session?.user.id, loadFollowState]);

  const selectSegment = useCallback(
    (segment: ExploreSegment, filter: ProjectFilter = segment === exploreSegment ? projectFilter : "all") => {
      setExploreSegment(segment);
      setProjectFilter(filter);
      const params = new URLSearchParams(searchParams.toString());
      params.delete("filter");
      if (segment === "friends") params.delete("segment");
      else {
        params.set("segment", segment);
        if (filter === "recruiting") params.set("filter", "recruiting");
      }
      const qs = params.toString();
      router.replace(qs ? `/discover?${qs}` : "/discover", { scroll: false });
    },
    [router, searchParams, exploreSegment, projectFilter],
  );

  const loadRecommendedFriends = useCallback(async () => {
    if (!supabase || !session) {
      setMatches([]);
      setMatchSource("recommended");
      setMatchNotice(tx("ログインすると、おすすめのユーザーが表示されます。", "Sign in to see suggested people."));
      return;
    }
    const client = supabase;
    const myId = session.user.id;
    setMatchLoading(true);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    try {
      const loadCandidates = async (
        orFilter?: string | null,
      ): Promise<{ rows: Array<Record<string, unknown>> } | { error: string }> => {
        let lastError = "";
        for (const sel of RECOMMEND_SELECTS) {
          let q = client.from("profiles").select(sel).neq("id", myId);
          if (orFilter) q = q.or(orFilter);
          const { data, error } = await q
            .order("created_at", { ascending: false })
            .limit(RECOMMEND_POOL_SIZE)
            .abortSignal(controller.signal);
          if (!error) return { rows: (data ?? []) as unknown as Array<Record<string, unknown>> };
          lastError = error.message;
        }
        return { error: lastError };
      };

      const loadFollowingIds = async (): Promise<Set<string>> => {
        const { data, error } = await client
          .from("follows")
          .select("following_id")
          .eq("follower_id", myId)
          .abortSignal(controller.signal);
        if (error) return new Set();
        return new Set(((data ?? []) as Array<{ following_id: string }>).map((r) => r.following_id));
      };

      const myTags = await fetchMySimilarityTags(client, myId, controller.signal);
      const overlapFilter = profilesOverlapOrFilter(myTags);
      const [candidates, overlapping, following] = await Promise.all([
        loadCandidates(),
        // 興味分野・社会課題が重なる人は、登録が古くても全員の中から拾う
        overlapFilter ? loadCandidates(overlapFilter) : Promise.resolve({ rows: [] }),
        loadFollowingIds(),
      ]);

      if ("error" in candidates) {
        setMatches([]);
        setMatchNotice(
          tx(`おすすめの読み込みに失敗: ${candidates.error}`, `Failed to load suggestions: ${candidates.error}`),
        );
        return;
      }

      // すでにフォロー中の人はおすすめから外す
      const overlapRows = "rows" in overlapping ? overlapping.rows : [];
      const seen = new Set<string>();
      const pool = [...candidates.rows, ...overlapRows]
        .map(rowToMatchMember)
        .filter((m) => {
          if (m.id && (following.has(m.id) || seen.has(m.id))) return false;
          if (m.id) seen.add(m.id);
          return true;
        });
      const ranked = hasAnySimilarityTags(myTags)
        ? rankBySimilarity(myTags, pool, similarityTagsOf).map(({ item, result }) => ({
            ...item,
            reasonKind: result.reasonKind,
            reasonTags: result.reasonTags,
          }))
        : pool;
      const mapped = ranked.slice(0, RECOMMEND_SHOW_COUNT);

      setMatches(mapped);
      setMatchSource("recommended");
      setMatchNotice(
        mapped.length === 0
          ? tx("まだおすすめが少ないです。検索して探してみましょう。", "Few suggestions yet. Try a search.")
          : "",
      );
    } catch {
      setMatches([]);
      setMatchNotice(tx("おすすめを読み込めませんでした。もう一度お試しください。", "Couldn’t load suggestions. Try again."));
    } finally {
      window.clearTimeout(timeout);
      setMatchLoading(false);
    }
  }, [session, tx]);

  const searchFriendsByGoal = useCallback(
    async (rawGoal: string, opts?: { fromSubmit?: boolean }) => {
      const terms = matchingKeywords(rawGoal).map(sanitizeLikeTerm).filter(Boolean);
      if (terms.length === 0) {
        if (opts?.fromSubmit) {
          setMatchNotice(tx("条件を入力して検索してください。", "Enter a keyword to search."));
        }
        await loadRecommendedFriends();
        return;
      }

      if (!supabase || !session) {
        setMatches([]);
        setMatchSource("search");
        setMatchNotice(tx("ログインすると、登録ユーザーの中から仲間を検索できます。", "Sign in to search people."));
        return;
      }

      setMatchLoading(true);
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 10_000);
      const orFilter = terms.flatMap((term) => [`goal.ilike.%${term}%`, `display_name.ilike.%${term}%`]).join(",");

      try {
        const applyRows = (rows: Array<Record<string, unknown>>) => {
          const mapped = rows.map((row) =>
            mapProfileToMatchMember({
              id: row.id as string,
              display_name: row.display_name as string | null,
              goal: row.goal as string | null,
              role: row.role as string | null,
              avatar_url: (row.avatar_url as string | null) ?? null,
              birthday: (row.birthday as string | null) ?? null,
              age: (row.age as number | string | null) ?? null,
              gender: (row.gender as string | null) ?? null,
              country: (row.country as string | null) ?? null,
              skills: row.skills,
              traits: row.traits,
              interest_fields: row.interest_fields,
            }),
          );
          setMatches(mapped);
          setMatchSource("search");
          setMatchNotice(
            mapped.length === 0
              ? tx("条件に合うユーザーがまだいません。キーワードを変えて試してください。", "No matches. Try different keywords.")
              : tx(`${mapped.length}件見つかりました。`, `Found ${mapped.length}.`),
          );
        };

        const { data, error } = await supabase
          .from("profiles")
          .select("id,display_name,goal,role,avatar_url,skills,traits,interest_fields,birthday,age,gender,country")
          .neq("id", session.user.id)
          .or(orFilter)
          .limit(30)
          .abortSignal(controller.signal);

        if (error) {
          const mid = await supabase
            .from("profiles")
            .select("id,display_name,goal,role,avatar_url,skills,traits,birthday,age,gender,country")
            .neq("id", session.user.id)
            .or(orFilter)
            .limit(30)
            .abortSignal(controller.signal);
          if (!mid.error && mid.data) {
            applyRows(mid.data as Array<Record<string, unknown>>);
            return;
          }
          const fallback = await supabase
            .from("profiles")
            .select("id,display_name,goal,role,avatar_url")
            .neq("id", session.user.id)
            .or(orFilter)
            .limit(30)
            .abortSignal(controller.signal);
          if (fallback.error) {
            setMatchNotice(
              tx(`マッチング検索に失敗: ${fallback.error.message}`, `Search failed: ${fallback.error.message}`),
            );
            return;
          }
          applyRows((fallback.data ?? []) as Array<Record<string, unknown>>);
          return;
        }
        applyRows((data ?? []) as Array<Record<string, unknown>>);
      } catch {
        setMatchNotice(tx("検索結果を読み込めませんでした。もう一度お試しください。", "Couldn’t load results. Try again."));
      } finally {
        window.clearTimeout(timeout);
        setMatchLoading(false);
      }
    },
    [loadRecommendedFriends, session, tx],
  );

  useEffect(() => {
    if (exploreSegment !== "friends") return;
    const handle = window.setTimeout(() => {
      void searchFriendsByGoal(matchGoal);
    }, 320);
    return () => window.clearTimeout(handle);
  }, [matchGoal, exploreSegment, session?.user.id, searchFriendsByGoal]);

  useEffect(() => {
    if (!supabase || !activeProfileMember?.id) {
      setPeerProfileProjects([]);
      setPeerProfileProjectsLoading(false);
      return;
    }
    const uid = activeProfileMember.id;
    let cancelled = false;
    setPeerProfileProjectsLoading(true);
    void (async () => {
      const mapRows = (rows: unknown): PeerProjectSummary[] => {
        if (!Array.isArray(rows)) return [];
        const out: PeerProjectSummary[] = [];
        for (const row of rows) {
          const r = row as { projects?: PeerProjectSummary | null };
          if (r.projects && typeof r.projects === "object" && r.projects.id) out.push(r.projects);
        }
        return out;
      };

      let list: PeerProjectSummary[] = [];
      const nested = await supabase
        .from("project_members")
        .select("projects(id, name, description, visibility, updated_at)")
        .eq("user_id", uid);
      if (!cancelled && !nested.error && nested.data?.length) {
        list = mapRows(nested.data);
      }

      if (!cancelled && list.length === 0) {
        const memOnly = await supabase.from("project_members").select("project_id").eq("user_id", uid);
        if (!cancelled && !memOnly.error && memOnly.data?.length) {
          const ids = [...new Set(memOnly.data.map((x) => x.project_id as string))];
          const projs = await supabase
            .from("projects")
            .select("id, name, description, visibility, updated_at")
            .in("id", ids)
            .order("updated_at", { ascending: false });
          if (!cancelled) list = (projs.data ?? []) as PeerProjectSummary[];
        }
      }

      if (cancelled) return;
      list.sort((a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? ""));
      setPeerProfileProjects(list);
      setPeerProfileProjectsLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [activeProfileMember?.id]);

  useEffect(() => {
    if (!supabase || !activeProfileMember?.id) return;
    const uid = activeProfileMember.id;
    let cancelled = false;
    void (async () => {
      for (const sel of [
        "id,display_name,goal,role,avatar_url,skills,traits,interest_fields,birthday,age,gender,country",
        "id,display_name,goal,role,avatar_url,skills,traits,interest_fields,age,gender,country",
        "id,display_name,goal,role,avatar_url,skills,traits,interest_fields",
        "id,display_name,goal,role,avatar_url,skills,traits,birthday,age,gender,country",
        "id,display_name,goal,role,avatar_url,skills,traits",
        "id,display_name,goal,role,avatar_url",
      ]) {
        const { data, error } = await supabase.from("profiles").select(sel).eq("id", uid).maybeSingle();
        if (cancelled) return;
        if (error || !data) continue;
        const row = data as unknown as {
          id: string;
          display_name: string | null;
          goal: string | null;
          role: string | null;
          avatar_url?: string | null;
          birthday?: string | null;
          age?: number | null;
          gender?: string | null;
          country?: string | null;
          skills?: unknown;
          traits?: unknown;
          interest_fields?: unknown;
        };
        const mapped = mapProfileToMatchMember({
          id: row.id,
          display_name: row.display_name,
          goal: row.goal,
          role: row.role,
          avatar_url: row.avatar_url ?? null,
          birthday: row.birthday ?? null,
          age: row.age ?? null,
          gender: row.gender ?? null,
          country: row.country ?? null,
          skills: row.skills,
          traits: row.traits,
          interest_fields: row.interest_fields,
        });
        setActiveProfileMember((prev) => {
          if (!prev || prev.id !== uid) return prev;
          return { ...prev, ...mapped };
        });
        return;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeProfileMember?.id]);

  async function runMatching(event: FormEvent) {
    event.preventDefault();
    await searchFriendsByGoal(matchGoal, { fromSubmit: true });
  }

  async function toggleFollow(targetUserId: string) {
    if (!supabase || !session) {
      setFollowNotice(tx("フォローするにはログインしてください。", "Sign in to follow."));
      return;
    }
    const result = await toggleFollowRelation(supabase, session.user.id, targetUserId);
    if (!result.ok) {
      setFollowNotice(tx(`フォロー操作に失敗: ${result.error}`, `Follow failed: ${result.error}`));
      return;
    }
    if (result.state === "following") {
      setFollowingIds((prev) => (prev.includes(targetUserId) ? prev : [...prev, targetUserId]));
      setOutgoingRequestIds((prev) => prev.filter((id) => id !== targetUserId));
      setFollowNotice(tx("フォローしました。", "Followed."));
    } else if (result.state === "pending") {
      setOutgoingRequestIds((prev) => (prev.includes(targetUserId) ? prev : [...prev, targetUserId]));
      setFollowingIds((prev) => prev.filter((id) => id !== targetUserId));
      setFollowNotice(tx("フォローリクエストを送りました。", "Follow request sent."));
    } else {
      const wasFollowing = followingIds.includes(targetUserId);
      setFollowingIds((prev) => prev.filter((id) => id !== targetUserId));
      setOutgoingRequestIds((prev) => prev.filter((id) => id !== targetUserId));
      setFollowNotice(
        wasFollowing
          ? tx("フォローを解除しました。", "Unfollowed.")
          : tx("フォローリクエストを取り消しました。", "Follow request canceled."),
      );
    }
    await loadFollowState(session.user.id);
  }

  if (!supabaseEnabled) {
    return <p className="p-8 text-center text-sm text-gray-500">Supabase 未接続</p>;
  }

  return (
    <div className="relative flex min-h-[100dvh] min-h-screen flex-col bg-white pt-[env(safe-area-inset-top,0px)] text-zinc-900 antialiased">
      <div className="relative mx-auto flex w-full max-w-none flex-1 flex-col pb-bottom-nav">
        <div className="flex min-h-0 flex-1 flex-col">
          <AppBrandHeader
            className="border-zinc-100"
            right={
              !session ? (
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] shrink-0 touch-manipulation items-center rounded-lg border border-zinc-900 bg-zinc-900 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800"
                >
                  {tx("ログイン", "Log in")}
                </Link>
              ) : (
                <ProjectNoticeBell
                  userId={session.user.id}
                  onAccepted={() => {
                    void loadFollowState(session.user.id);
                  }}
                />
              )
            }
          />

          <main className="flex min-h-0 flex-1 flex-col bg-white px-4 py-4 sm:px-5">
            <div className="flex min-h-0 flex-1 flex-col">
              {/* 検索欄は全タブ共通。タブを切り替えても入力は残る */}
              <form
                onSubmit={(e) => {
                  if (exploreSegment === "friends") void runMatching(e);
                  else e.preventDefault();
                }}
                className="w-full shrink-0"
                role="search"
              >
                <div className="grid grid-cols-[minmax(0,1fr)_48px] gap-2 sm:grid-cols-[minmax(0,1fr)_112px]">
                  <input
                    className={`min-w-0 w-full flex-1 ${INPUT_CLASS}`}
                    placeholder={tx("人・プロジェクト・募集を検索", "Search people, projects, and roles")}
                    aria-label={tx("探す", "Search")}
                    value={matchGoal}
                    onChange={(e) => setMatchGoal(e.target.value)}
                  />
                  <button
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-zinc-900 bg-zinc-900 px-2 text-[13px] font-semibold text-white shadow-sm transition hover:bg-zinc-800 active:scale-[0.98] sm:px-4 sm:text-sm"
                    type="submit"
                    aria-label={tx("検索", "Search")}
                  >
                    <svg
                      className="h-5 w-5 sm:hidden"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      aria-hidden
                    >
                      <circle cx="11" cy="11" r="7" />
                      <path d="m20 20-4-4" />
                    </svg>
                    <span className="hidden sm:inline">{tx("検索", "Search")}</span>
                  </button>
                </div>
              </form>

              <div className="mt-2 flex shrink-0 gap-1 border-b border-zinc-100" role="tablist" aria-label={t("searchTitle")}>
                {(
                  [
                    ["friends", tx("人", "People")],
                    ["projects", t("searchProjects")],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={exploreSegment === id}
                    className={`relative min-h-[44px] flex-1 px-2 text-[14px] font-semibold transition sm:px-3 ${
                      exploreSegment === id ? "text-zinc-900" : "text-zinc-400 hover:text-zinc-700"
                    }`}
                    onClick={() => selectSegment(id)}
                  >
                    {label}
                    {exploreSegment === id ? (
                      <span
                        className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-zinc-900 sm:inset-x-3"
                        aria-hidden
                      />
                    ) : null}
                  </button>
                ))}
              </div>

              {followNotice ? <p className="mt-2 shrink-0 text-sm text-zinc-500">{followNotice}</p> : null}

              {exploreSegment === "friends" ? (
                <div className="flex flex-col pt-3" role="tabpanel">
                  {matchNotice ? <p className="mt-2 shrink-0 text-sm text-zinc-500">{matchNotice}</p> : null}
                  {!matchLoading && matches.length > 0 ? (
                    <p className="mt-3 shrink-0 text-[12px] font-semibold text-zinc-500">
                      {matchSource === "recommended"
                        ? matches.some((m) => m.reasonKind)
                          ? language === "ja"
                            ? "興味が近いユーザー"
                            : "People with similar interests"
                          : language === "ja"
                            ? "おすすめのユーザー（新着）"
                            : "Suggested people"
                        : language === "ja"
                          ? "検索結果"
                          : "Results"}
                    </p>
                  ) : null}
                  {matchLoading ? <CardGridSkeleton count={6} className="mt-4" /> : null}
                  {!matchLoading && matches.length === 0 ? (
                    <div className="mt-4 rounded-2xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-8 text-center">
                      <p className="text-sm font-medium text-zinc-700">
                        {matchGoal.trim()
                          ? tx("条件に合うユーザーが見つかりませんでした。", "No matching people found.")
                          : tx(
                              "まだおすすめが少ないです。検索して探してみましょう。",
                              "Few suggestions yet. Try a search.",
                            )}
                      </p>
                      <p className="mt-2 text-[12px] text-zinc-500">
                        {tx("名前・得意分野・目標から検索できます", "Search by name, strengths, or goals.")}
                      </p>
                    </div>
                  ) : null}
                  <ul className="mt-2 grid grid-cols-2 gap-3 pb-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {!matchLoading
                      ? matches.map((m) => (
                          <ExploreFriendCard
                            key={m.id ?? `${m.name}-${m.goal}`}
                            member={{
                              id: m.id,
                              name: m.name,
                              goal: m.goal,
                              strength: m.strength,
                              avatarUrl: m.avatarUrl,
                              reason:
                                matchSource === "recommended"
                                  ? similarityReasonLabel(m.reasonKind, m.reasonTags, language === "en" ? "en" : "ja", "people")
                                  : null,
                            }}
                            avatar={
                              <MemberAvatarBubble
                                userId={m.id}
                                name={m.name}
                                avatarUrl={m.avatarUrl}
                                size="md"
                              />
                            }
                            onOpenProfile={() => setActiveProfileMember(m)}
                          />
                        ))
                      : null}
                  </ul>
                </div>
              ) : (
                <div className="flex-1 pt-3" role="tabpanel">
                  <div className="mb-3 flex gap-2" role="group" aria-label={tx("表示の切り替え", "Filter")}>
                    {(
                      [
                        ["all", tx("すべて", "All")],
                        ["recruiting", tx("募集中だけ", "Recruiting only")],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={projectFilter === id}
                        onClick={() => selectSegment("projects", id)}
                        className={`min-h-[36px] rounded-full border px-4 text-[13px] font-semibold transition ${
                          projectFilter === id
                            ? "border-zinc-900 bg-zinc-900 text-white"
                            : "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {projectFilter === "recruiting" ? (
                    <DiscoverRecruitBoard query={matchGoal} />
                  ) : (
                    <DiscoverPublicProjects showSectionHeader={false} query={matchGoal} />
                  )}
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {profilePortalReady && activeProfileMember
        ? createPortal(
            <ExploreFriendProfilePreview
              key={activeProfileMember.id ?? activeProfileMember.name}
              member={activeProfileMember}
              projects={peerProfileProjects}
              projectsLoading={peerProfileProjectsLoading}
              isFollowing={Boolean(activeProfileMember.id && followingIds.includes(activeProfileMember.id))}
              isPending={Boolean(activeProfileMember.id && outgoingRequestIds.includes(activeProfileMember.id))}
              onClose={() => setActiveProfileMember(null)}
              onToggleFollow={() => {
                if (!activeProfileMember.id) return;
                void toggleFollow(activeProfileMember.id);
              }}
            />,
            document.body,
          )
        : null}

      <AppBottomNav />
    </div>
  );
}
