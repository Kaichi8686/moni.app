import type { AxisOnboardingState, RootCanvasState, RootItem, RootScreen, RootYearsAhead } from "@/lib/axis-onboarding/types";

export const ROOT_PLACE_MIN = 5;
export const ROOT_KEEP_COUNT = 3;
export const ROOT_CUSTOM_MAX = 14;
export const ROOT_SENTENCE_MAX = 80;
export const ROOT_SENTENCE_MIN = 8;
export const ROOT_NICKNAME_MAX = 12;
export const ROOT_GLOW_FULL_AT = 9;

export const ROOT_SCREENS: RootScreen[] = ["place", "keep", "write", "speak", "sign", "sealed"];

export function emptyRoot(): RootCanvasState {
  return {
    yearsAhead: 10,
    items: [],
    keptIds: [],
    draftText: "",
    checks: { face: false, noProduct: false },
    nickname: "",
    updatedAt: null,
  };
}

export function charCount(text: string): number {
  return Array.from(text).length;
}

export function clipChars(text: string, max: number): string {
  return Array.from(text).slice(0, max).join("");
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(1, Math.max(0, value));
}

export function glowAmount(placedCount: number): number {
  return Math.min(1, Math.max(0, placedCount) / ROOT_GLOW_FULL_AT);
}

export function isRootScreen(value: string | null | undefined): value is RootScreen {
  return ROOT_SCREENS.includes(value as RootScreen);
}

export function normalizeRoot(raw: Partial<RootCanvasState> | null | undefined): RootCanvasState {
  const base = emptyRoot();
  if (!raw || typeof raw !== "object") return base;
  const years = raw.yearsAhead === 5 || raw.yearsAhead === 30 ? raw.yearsAhead : 10;
  const items = Array.isArray(raw.items)
    ? raw.items
        .filter((item): item is RootItem => Boolean(item && typeof item.id === "string" && typeof item.text === "string"))
        .map((item) => ({
          id: item.id,
          text: clipChars(item.text.trim(), item.isCustom ? ROOT_CUSTOM_MAX : 40),
          isCustom: Boolean(item.isCustom),
          x: clamp01(item.x),
          y: clamp01(item.y),
        }))
        .filter((item) => item.text.length > 0)
    : [];
  const ids = new Set(items.map((item) => item.id));
  const keptIds = Array.isArray(raw.keptIds) ? raw.keptIds.filter((id) => ids.has(id)).slice(0, ROOT_KEEP_COUNT) : [];
  return {
    yearsAhead: years,
    items,
    keptIds,
    draftText: typeof raw.draftText === "string" ? clipChars(raw.draftText, ROOT_SENTENCE_MAX) : "",
    checks: {
      face: Boolean(raw.checks?.face),
      noProduct: Boolean(raw.checks?.noProduct),
    },
    nickname: typeof raw.nickname === "string" ? clipChars(raw.nickname, ROOT_NICKNAME_MAX) : "",
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : null,
  };
}

export function rootScreenOf(state: AxisOnboardingState): RootScreen {
  const step = state.masu[1].stepId;
  if (isRootScreen(step) && step !== "sealed") return step;
  if (state.why?.status === "confirmed" && state.masu[1].status !== "cleared") return "sealed";
  return "place";
}

export function withRootScreen(state: AxisOnboardingState, screen: RootScreen): AxisOnboardingState {
  return {
    ...state,
    currentMasu: 1,
    masu: {
      ...state.masu,
      1: {
        ...state.masu[1],
        stepId: screen,
        status: state.masu[1].status === "cleared" ? "cleared" : "in_progress",
      },
    },
    phase: "in_progress",
  };
}

export function touchRoot(state: AxisOnboardingState, root: RootCanvasState): AxisOnboardingState {
  return {
    ...state,
    root: { ...root, updatedAt: new Date().toISOString() },
  };
}

export function randomCanvasPoint(existing: RootItem[]): { x: number; y: number } {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const x = 0.08 + Math.random() * 0.7;
    const y = 0.1 + Math.random() * 0.68;
    const crowded = existing.some((item) => Math.hypot(item.x - x, item.y - y) < 0.16);
    if (!crowded) return { x, y };
  }
  return { x: 0.12 + Math.random() * 0.6, y: 0.14 + Math.random() * 0.6 };
}

export function keepSelection(keptIds: string[], id: string): string[] {
  if (keptIds.includes(id)) return keptIds.filter((kept) => kept !== id);
  if (keptIds.length >= ROOT_KEEP_COUNT) return keptIds;
  return [...keptIds, id];
}

export function discardUnkept(root: RootCanvasState): RootCanvasState {
  const kept = new Set(root.keptIds);
  return {
    ...root,
    items: root.items.filter((item) => kept.has(item.id)),
    keptIds: root.keptIds.filter((id) => root.items.some((item) => item.id === id)),
    updatedAt: new Date().toISOString(),
  };
}

export function keptWords(root: RootCanvasState): string[] {
  return root.keptIds
    .map((id) => root.items.find((item) => item.id === id)?.text ?? "")
    .filter(Boolean);
}

export function sentenceReady(root: RootCanvasState): boolean {
  return charCount(root.draftText.trim()) >= ROOT_SENTENCE_MIN && root.checks.face && root.checks.noProduct;
}

export function yearsAheadOf(value: number): RootYearsAhead {
  if (value === 5 || value === 30) return value;
  return 10;
}
