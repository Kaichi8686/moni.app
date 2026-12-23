import { isIssueAssignedTo, issueAssigneeIds } from "@/lib/workspace/issueAssignees";
import { daysUntilDue, isIssueSubmitted, isoToDateInput } from "@/lib/workspace/issueWork";
import { sortIssuesByDueDate } from "@/lib/workspace/sortIssuesByDueDate";
import type { BuiltinTaskGenre, Issue, TaskGenre, Project } from "@/lib/workspace/types";
import { hasMeaningfulTargetDate } from "@/lib/workspace/issueDueSchedule";

/** ミッション名からビルトインジャンルを推測するキーワード（先に当たったものを採用） */
const GENRE_KEYWORDS: Array<{ genre: BuiltinTaskGenre; words: string[] }> = [
  {
    genre: "spread",
    words: ["SNS", "インスタ", "Instagram", "X ", "ツイート", "TikTok", "告知", "宣伝", "広め", "拡散", "投稿", "チラシ", "配る", "案内", "PR"],
  },
  {
    genre: "make",
    words: ["作る", "つくる", "作成", "制作", "デザイン", "描く", "かく", "試作", "工作", "看板", "ポスター", "動画", "撮影", "編集", "装飾"],
  },
  {
    genre: "talk",
    words: ["相談", "連絡", "聞く", "きく", "ヒアリング", "インタビュー", "アンケート", "予約", "電話", "メール", "話す", "お願い", "依頼", "交渉"],
  },
  {
    genre: "run",
    words: ["予算", "会計", "お金", "スケジュール", "日程", "役割", "分担", "準備", "買い出し", "申請", "集金", "シフト", "片付け", "当日"],
  },
  {
    genre: "think",
    words: ["考える", "かんがえる", "書く", "企画", "台本", "調べ", "リサーチ", "まとめ", "アイデア", "案を"],
  },
];

/** タイトルから合いそうなジャンルを返す（候補にないときは null） */
export function suggestGenreFromTitle(title: string, available: TaskGenre[]): TaskGenre | null {
  const text = title.trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  for (const { genre, words } of GENRE_KEYWORDS) {
    if (!available.includes(genre)) continue;
    if (words.some((word) => lower.includes(word.toLowerCase()))) return genre;
  }
  return null;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function ymd(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 取り組み日は日本の日付で判定する（begin_at は +09:00 で保存される） */
function tokyoDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  return `${year}-${month}-${day}`;
}

function tokyoDateKeyFromIso(iso: string): string {
  const parsed = new Date(iso);
  if (!Number.isNaN(parsed.getTime())) return tokyoDateKey(parsed);
  return iso.match(/^(\d{4}-\d{2}-\d{2})/)?.[1] ?? "";
}

/**
 * やり始める日が来ているか。
 * 日付が無いミッションは、いつでも一覧からクリアできる。
 * 取り組み日の当日になったらクリアできる。
 */
export function hasMissionStartArrived(
  beginAt: string | undefined | null,
  now = new Date(),
): boolean {
  if (!beginAt) return true;
  const startKey = tokyoDateKeyFromIso(beginAt);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startKey)) return true;
  return tokyoDateKey(now) >= startKey;
}

/** 「あと2日」「今日まで」「3日すぎてる」 */
export function dueLabel(
  dueDate: string | undefined | null,
  tx: (ja: string, en: string) => string,
): { text: string; urgent: boolean } | null {
  const days = daysUntilDue(dueDate);
  if (days === null) return null;
  if (days < 0) return { text: tx(`${-days}日すぎてる`, `${-days}d overdue`), urgent: true };
  if (days === 0) return { text: tx("今日まで", "Due today"), urgent: true };
  if (days === 1) return { text: tx("明日まで", "Due tomorrow"), urgent: true };
  if (days <= 6) return { text: tx(`あと${days}日`, `${days} days left`), urgent: false };
  const date = new Date(dueDate as string);
  return { text: tx(`${date.getMonth() + 1}/${date.getDate()}まで`, `Due ${date.getMonth() + 1}/${date.getDate()}`), urgent: false };
}

/** 「やる」を押して取り組んでいる途中か。いくつでも同時に進められる */
export function isMissionDoing(issue: Pick<Issue, "status" | "submittedAt">): boolean {
  return !isIssueSubmitted(issue) && (issue.status === "in_progress" || issue.status === "in_review");
}

/**
 * ほかの人だけが担当しているミッションなら、その人のID。
 * 自分も担当しているもの、担当がいないもの、担当がもうメンバーでないものは null（自分も始められる）。
 */
export function otherOwnerId(
  issue: Pick<Issue, "assigneeId" | "assigneeIds" | "labels">,
  uid: string | null,
  memberIds: ReadonlySet<string>,
): string | null {
  if (isIssueAssignedTo(issue, uid)) return null;
  return issueAssigneeIds(issue).find((id) => memberIds.has(id)) ?? null;
}

/** いまやってる：自分のものを先に、期限が近い順 */
export function sortDoingMissions(issues: Issue[], uid: string | null): Issue[] {
  const sorted = sortIssuesByDueDate(issues);
  return [
    ...sorted.filter((issue) => isIssueAssignedTo(issue, uid)),
    ...sorted.filter((issue) => !isIssueAssignedTo(issue, uid)),
  ];
}

/** のこりのミッション：ピン留め → 期限が近い順 → 足した順（期限なし） */
export function sortTodoMissions(issues: Issue[]): Issue[] {
  const due = (issue: Issue) => isoToDateInput(issue.dueDate) || "9999";
  return [...issues].sort(
    (a, b) =>
      (b.pinnedAt ?? "").localeCompare(a.pinnedAt ?? "") ||
      due(a).localeCompare(due(b)) ||
      a.createdAt.localeCompare(b.createdAt),
  );
}

/**
 * プロジェクトで、何日連続でミッションを提出しているか。
 * 今日まだ提出がなくても、昨日まで続いていれば途切れていない扱い。
 */
export function missionStreakDays(issues: Issue[], now = new Date()): number {
  const days = new Set<string>();
  for (const issue of issues) {
    if (!isIssueSubmitted(issue) || !issue.submittedAt) continue;
    const date = new Date(issue.submittedAt);
    if (Number.isNaN(date.getTime())) continue;
    days.add(ymd(date));
  }
  if (days.size === 0) return 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(ymd(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(ymd(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/**
 * 完成予定日（YYYY-MM-DD）。決めていなければ null。
 * 未設定のプロジェクトは targetDate に作成日時がそのまま入るので（mapRows）、それは未設定とみなす。
 */
export function projectGoalDateKey(
  project: Pick<Project, "startDate" | "targetDate" | "createdAt"> | null | undefined,
): string | null {
  if (!project?.targetDate || project.targetDate === project.createdAt) return null;
  if (!hasMeaningfulTargetDate(project.targetDate, project.startDate)) return null;
  const key = project.targetDate.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(key) ? key : null;
}
