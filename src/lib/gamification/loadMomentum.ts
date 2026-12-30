import type { SupabaseClient } from "@supabase/supabase-js";
import { currentStreak, computePersonalRecord, type MomentumEvent, type PersonalRecord } from "@/lib/gamification/momentum";
import { addDaysYmdJapan, todayKeyJapan } from "@/lib/projects/teamActivityStreak";

const PROGRESS_KINDS = ["issue_done", "task_done", "phase"];
const PAGE = 1000;
const MAX_PAGES = 5;

/** 進めた記録を新しい順に読む。projectIds のプロジェクトに限る */
export async function loadMomentumEvents(client: SupabaseClient, projectIds: string[]): Promise<MomentumEvent[]> {
  if (projectIds.length === 0) return [];
  const out: MomentumEvent[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await client
      .from("project_activity_events")
      .select("project_id,user_id,kind,created_at")
      .in("project_id", projectIds)
      .in("kind", PROGRESS_KINDS)
      .order("created_at", { ascending: false })
      .order("id")
      .range(page * PAGE, (page + 1) * PAGE - 1);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) {
      out.push({
        projectId: r.project_id as string,
        userId: (r.user_id as string | null) ?? null,
        kind: r.kind as string,
        createdAt: r.created_at as string,
      });
    }
    if ((data?.length ?? 0) < PAGE) break;
  }
  return out;
}

export async function loadPersonalRecord(client: SupabaseClient, userId: string): Promise<PersonalRecord> {
  const [joined, owned] = await Promise.all([
    client.from("project_members").select("project_id").eq("user_id", userId),
    client.from("projects").select("id").eq("owner_id", userId),
  ]);
  if (joined.error) throw new Error(joined.error.message);
  if (owned.error) throw new Error(owned.error.message);
  const ids = [
    ...new Set([...joined.data.map((r) => r.project_id as string), ...owned.data.map((r) => r.id as string)]),
  ];
  if (ids.length === 0) return { best: 0, awards: 0 };

  const [members, projects, events] = await Promise.all([
    client.from("project_members").select("project_id,user_id").in("project_id", ids),
    client.from("projects").select("id,owner_id").in("id", ids),
    loadMomentumEvents(client, ids),
  ]);
  const byProject: Record<string, Set<string>> = {};
  const add = (projectId: string, id: string | null) => {
    if (id) (byProject[projectId] ??= new Set()).add(id);
  };
  for (const r of members.data ?? []) add(r.project_id as string, r.user_id as string);
  for (const r of projects.data ?? []) add(r.id as string, r.owner_id as string | null);
  return computePersonalRecord(
    events,
    userId,
    Object.fromEntries(Object.entries(byProject).map(([id, set]) => [id, [...set]])),
  );
}

/** 2日以上続いていて、今日はまだ進めていない人 → 連続日数（サーバーの定期処理用） */
export async function loadLiveStreaks(admin: SupabaseClient): Promise<Map<string, number>> {
  const today = todayKeyJapan();
  const { data: recent } = await admin
    .from("project_activity_events")
    .select("user_id")
    .in("kind", PROGRESS_KINDS)
    .not("user_id", "is", null)
    .gte("created_at", `${addDaysYmdJapan(today, -1)}T00:00:00+09:00`)
    .limit(PAGE);
  const out = new Map<string, number>();
  for (const userId of new Set((recent ?? []).map((r) => r.user_id as string))) {
    const { data } = await admin
      .from("project_activity_events")
      .select("created_at")
      .eq("user_id", userId)
      .in("kind", PROGRESS_KINDS)
      .order("created_at", { ascending: false })
      .limit(PAGE);
    const days = new Set((data ?? []).map((r) => todayKeyJapan(new Date(r.created_at as string))));
    const streak = currentStreak(days, today);
    if (streak >= 2 && !days.has(today)) out.set(userId, streak);
  }
  return out;
}
