/** now: すぐやる / next: そのうち / issue: 長期の課題 */
export type FocusBucket = "now" | "next" | "issue";

export type FocusItem = {
  id: string;
  text: string;
  bucket: FocusBucket;
  createdAt: string;
  /** その場所に入れた日時。古い順に並べるので、移したものは一番下に入る */
  placedAt: string;
  doneAt?: string;
  /** ミッションに上げたので、メモとしては終わり */
  promoted?: true;
  /** 「思い出す」に出て、やる・まだ先 を選んだ日時 */
  seenAt?: string;
};

/** coaching_context に置く形。null は削除（ほかの人が同時に足したものを消さないよう、1件ずつ上書きする） */
export type FocusMap = Record<string, FocusItem | null>;

export const FOCUS_TEXT_MAX = 200;
/** 1つのプロジェクトに置ける数（終わったものも含む） */
export const FOCUS_LIMIT = 300;

export function parseFocusList(raw: unknown): FocusMap | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: FocusMap = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!id || !value || typeof value !== "object") continue;
    const o = value as Record<string, unknown>;
    const text = typeof o.text === "string" ? o.text.trim().slice(0, FOCUS_TEXT_MAX) : "";
    if (!text) continue;
    const createdAt = typeof o.createdAt === "string" ? o.createdAt : "";
    out[id] = {
      id,
      text,
      bucket: o.bucket === "now" || o.bucket === "issue" ? o.bucket : "next",
      createdAt,
      placedAt: typeof o.placedAt === "string" ? o.placedAt : createdAt,
      ...(typeof o.doneAt === "string" && o.doneAt ? { doneAt: o.doneAt } : {}),
      ...(o.promoted === true && o.doneAt ? { promoted: true as const } : {}),
      ...(typeof o.seenAt === "string" && o.seenAt ? { seenAt: o.seenAt } : {}),
    };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function mergeFocusList(prev: FocusMap | undefined, patch: FocusMap): FocusMap | undefined {
  return parseFocusList({ ...prev, ...patch });
}

export type FocusGroups = Record<FocusBucket, FocusItem[]> & { done: FocusItem[] };

export function groupFocusList(map: FocusMap | undefined): FocusGroups {
  const all = Object.values(map ?? {}).filter((item): item is FocusItem => item !== null);
  const open = all.filter((item) => !item.doneAt).sort((a, b) => a.placedAt.localeCompare(b.placedAt));
  return {
    now: open.filter((item) => item.bucket === "now"),
    next: open.filter((item) => item.bucket === "next"),
    issue: open.filter((item) => item.bucket === "issue"),
    done: all.filter((item) => item.doneAt).sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? "")),
  };
}

const DAY = 86_400_000;
/** これだけ触っていないものを思い出させる */
const REMIND_AFTER_DAYS = 7;

export function daysSince(iso: string, now: number): number {
  const at = Date.parse(iso);
  return Number.isNaN(at) ? 0 : Math.max(0, Math.floor((now - at) / DAY));
}

/**
 * 忘れていそうなもの。「そのうち」「長期の課題」で1週間触っていないものを、いちばん長く見ていない順に1つだけ。
 * うるさくならないよう、答えたら次の日まで出さない。
 */
export function pickReminder(map: FocusMap | undefined, now: number): FocusItem | null {
  const all = Object.values(map ?? {}).filter((item): item is FocusItem => item !== null);
  if (all.some((item) => item.seenAt && daysSince(item.seenAt, now) < 1)) return null;
  const touched = (item: FocusItem) => (item.seenAt && item.seenAt > item.placedAt ? item.seenAt : item.placedAt);
  return (
    all
      .filter((item) => !item.doneAt && item.bucket !== "now" && daysSince(touched(item), now) >= REMIND_AFTER_DAYS)
      .sort((a, b) => touched(a).localeCompare(touched(b)))[0] ?? null
  );
}
