import { isoToDateInput } from "@/lib/workspace/issueWork";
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

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDaysTo(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** 今日からこの大きさで終える日（YYYY-MM-DD） */
export function dueKeyForSize(size: MissionSize, now = new Date()): string {
  return ymd(addDaysTo(startOfDay(now), size));
}

/**
 * 上から順にこなす前提で、期限を積み上げる。
 * すでに残っているミッションがあれば、その最後の期限の続きから始める
 * （ずっと先の期限のものに引っぱられて、新しいミッションまで先にならないようにする）。
 */
export function chainDueKeys(
  sizes: MissionSize[],
  openDueDates: (string | null | undefined)[],
  now = new Date(),
): string[] {
  let cursor = startOfDay(now);
  const horizon = addDaysTo(cursor, MISSION_MAX_DAYS * 2);
  for (const due of openDueDates) {
    const key = isoToDateInput(due ?? undefined);
    if (!key) continue;
    const day = new Date(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10));
    if (day > cursor && day <= horizon) cursor = day;
  }
  return sizes.map((size) => {
    cursor = addDaysTo(cursor, size);
    return ymd(cursor);
  });
}

/** 期限（YYYY-MM-DD）が今日から1週間より先か */
export function isLongerThanMission(dueKey: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueKey)) return false;
  return dueKey > ymd(addDaysTo(startOfDay(now), MISSION_MAX_DAYS));
}
