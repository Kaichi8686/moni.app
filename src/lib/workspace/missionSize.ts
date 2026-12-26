import { ymd } from "@/lib/workspace/missionHelpers";

/** ミッションの大きさ（日数）。2日〜1週間でできる軽さにそろえる */
export const MISSION_SIZES = [2, 3, 7] as const;
export type MissionSize = (typeof MISSION_SIZES)[number];

/** これより長いミッションは「分けてみない？」とすすめる（禁止はしない） */
export const MISSION_MAX_DAYS = 7;

/** project_issues に専用の列がないので、取り組み日などと同じく labels に残す */
const SIZE_PREFIX = "size:";

export function isMissionSize(value: unknown): value is MissionSize {
  return MISSION_SIZES.some((size) => size === value);
}

export function missionSizeFromLabels(labels: string[] | null | undefined): MissionSize | null {
  const raw = (labels ?? []).find((label) => label.startsWith(SIZE_PREFIX))?.slice(SIZE_PREFIX.length);
  const days = Number(raw);
  return isMissionSize(days) ? days : null;
}

export function withMissionSizeLabel(labels: string[], size: MissionSize | null | undefined): string[] {
  const rest = labels.filter((label) => !label.startsWith(SIZE_PREFIX));
  return size ? [...rest, `${SIZE_PREFIX}${size}`] : rest;
}

export function missionSizeLabel(size: MissionSize, tx: (ja: string, en: string) => string): string {
  return size === 7 ? tx("1週間", "1 week") : tx(`${size}日`, `${size} days`);
}

/** 期限を選ぶときの名前（「2日後」「1週間後」） */
export function missionDueLabel(size: MissionSize, tx: (ja: string, en: string) => string): string {
  return size === 7 ? tx("1週間後", "In 1 week") : tx(`${size}日後`, `In ${size} days`);
}

/** 始める前の期限の言い方（「始めてから2日」）。日数だけだと「残り」に見えるので、いつから数えるかも書く */
export function missionAfterStartLabel(size: MissionSize, tx: (ja: string, en: string) => string): string {
  const days = missionSizeLabel(size, tx);
  return tx(`始めてから${days}`, `${days} once started`);
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDaysTo(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** 今日始めたら、この大きさで終える日（YYYY-MM-DD）。期限は「やる」を押した日から数える */
export function dueKeyForSize(size: MissionSize, now = new Date()): string {
  return ymd(addDaysTo(startOfDay(now), size));
}

/** 期限（YYYY-MM-DD）が今日から1週間より先か */
export function isLongerThanMission(dueKey: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueKey)) return false;
  return dueKey > ymd(addDaysTo(startOfDay(now), MISSION_MAX_DAYS));
}
