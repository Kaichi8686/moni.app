import { addDaysYmdJapan, todayKeyJapan } from "@/lib/projects/teamActivityStreak";

/** project_activity_events の1行（必要な列だけ） */
export type MomentumEvent = {
  projectId: string;
  userId: string | null;
  kind: string;
  createdAt: string;
};

/** 月間最優秀社員の点数。建物のポイント（10 / 50）と同じ比率にそろえる */
const KIND_POINTS: Record<string, number> = { issue_done: 10, task_done: 10, phase: 50 };

/** 参加やコメントは「プロジェクトを進めた」に数えない */
function isProgress(e: MomentumEvent): boolean {
  return e.kind in KIND_POINTS;
}

function dayOf(e: MomentumEvent): string {
  return todayKeyJapan(new Date(e.createdAt));
}

/** いま続いている日数。今日がまだなら昨日までの記録を返す（今日が終わるまでは途切れない） */
export function currentStreak(days: ReadonlySet<string>, today: string): number {
  let cursor = days.has(today) ? today : addDaysYmdJapan(today, -1);
  let n = 0;
  while (days.has(cursor)) {
    n += 1;
    cursor = addDaysYmdJapan(cursor, -1);
  }
  return n;
}

export function bestStreak(days: ReadonlySet<string>): number {
  let best = 0;
  for (const day of days) {
    if (days.has(addDaysYmdJapan(day, -1))) continue;
    let n = 1;
    let cursor = addDaysYmdJapan(day, 1);
    while (days.has(cursor)) {
      n += 1;
      cursor = addDaysYmdJapan(cursor, 1);
    }
    best = Math.max(best, n);
  }
  return best;
}

export type MonthScore = { userId: string; points: number };

/** その月（YYYY-MM）の点数。多い順。いまのメンバーだけを数える */
export function monthScores(events: MomentumEvent[], month: string, memberIds: readonly string[]): MonthScore[] {
  const members = new Set(memberIds);
  const points = new Map<string, number>();
  for (const e of events) {
    if (!e.userId || !members.has(e.userId) || !isProgress(e) || !dayOf(e).startsWith(month)) continue;
    points.set(e.userId, (points.get(e.userId) ?? 0) + KIND_POINTS[e.kind]!);
  }
  return [...points].map(([userId, p]) => ({ userId, points: p })).sort((a, b) => b.points - a.points);
}

/** 1位の人。同点なら全員。ひとりのプロジェクトでは選ばない */
export function topOfMonth(events: MomentumEvent[], month: string, memberIds: readonly string[]): string[] {
  if (memberIds.length < 2) return [];
  const scores = monthScores(events, month, memberIds);
  return scores.filter((s) => s.points === scores[0]!.points).map((s) => s.userId);
}

export function previousMonth(month: string): string {
  return addDaysYmdJapan(`${month}-01`, -1).slice(0, 7);
}

export type ProjectMomentum = {
  streak: number;
  best: number;
  doneToday: boolean;
  /** 直近7日（古い順） */
  week: { date: string; done: boolean }[];
  /** 今日すすめた人 */
  activeToday: Set<string>;
  memberStreaks: Record<string, number>;
  month: string;
  scores: MonthScore[];
  lastMonth: string;
  lastMonthTop: string[];
};

export function computeProjectMomentum(
  events: MomentumEvent[],
  memberIds: readonly string[],
  now = new Date(),
): ProjectMomentum {
  const today = todayKeyJapan(now);
  const days = new Set<string>();
  const byUser = new Map<string, Set<string>>();
  for (const e of events) {
    if (!isProgress(e)) continue;
    const day = dayOf(e);
    days.add(day);
    if (!e.userId) continue;
    const set = byUser.get(e.userId) ?? new Set<string>();
    set.add(day);
    byUser.set(e.userId, set);
  }
  const month = today.slice(0, 7);
  const lastMonth = previousMonth(month);
  return {
    streak: currentStreak(days, today),
    best: bestStreak(days),
    doneToday: days.has(today),
    week: Array.from({ length: 7 }, (_, i) => {
      const date = addDaysYmdJapan(today, i - 6);
      return { date, done: days.has(date) };
    }),
    activeToday: new Set([...byUser].filter(([, d]) => d.has(today)).map(([id]) => id)),
    memberStreaks: Object.fromEntries(memberIds.map((id) => [id, currentStreak(byUser.get(id) ?? new Set(), today)])),
    month,
    scores: monthScores(events, month, memberIds),
    lastMonth,
    lastMonthTop: topOfMonth(events, lastMonth, memberIds),
  };
}

/** スキンの解放に使う、その人の記録（参加している全プロジェクトの合計） */
export type PersonalRecord = { best: number; awards: number };

export function computePersonalRecord(
  events: MomentumEvent[],
  userId: string,
  membersByProject: Record<string, string[]>,
  now = new Date(),
): PersonalRecord {
  const thisMonth = todayKeyJapan(now).slice(0, 7);
  const mine = events.filter((e) => e.userId === userId && isProgress(e));
  const months = new Set(mine.map((e) => `${e.projectId}|${dayOf(e).slice(0, 7)}`));
  let awards = 0;
  for (const key of months) {
    const [projectId, month] = key.split("|") as [string, string];
    if (month >= thisMonth) continue; // 月が終わるまでは決まらない
    const inProject = events.filter((e) => e.projectId === projectId);
    if (topOfMonth(inProject, month, membersByProject[projectId] ?? []).includes(userId)) awards += 1;
  }
  return { best: bestStreak(new Set(mine.map(dayOf))), awards };
}
