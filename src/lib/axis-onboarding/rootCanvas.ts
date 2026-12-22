import type { AxisOnboardingState, RootCanvasState, RootScreen } from "@/lib/axis-onboarding/types";

export const ROOT_ANSWER_MAX = 40;
export const ROOT_SENTENCE_MAX = 80;
export const ROOT_SENTENCE_MIN = 8;
export const ROOT_NICKNAME_MAX = 12;
export const ROOT_MARK_MAX = 10;

export const ROOT_SCREENS: RootScreen[] = ["future", "who", "problem", "reason", "write", "speak", "sign", "sealed"];

const LEGACY_SCREENS: Record<string, RootScreen> = {
  place: "future",
  keep: "future",
  overview: "future",
  board: "future",
};

export function emptyRoot(): RootCanvasState {
  return {
    future: "",
    who: "",
    problem: "",
    reason: "",
    draftText: "",
    checks: { noProduct: false },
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

export function isRootScreen(value: string | null | undefined): value is RootScreen {
  return ROOT_SCREENS.includes(value as RootScreen);
}

export function rootMark(root: RootCanvasState): string {
  return clipChars(root.future.trim(), ROOT_MARK_MAX);
}

function answerOf(value: unknown): string {
  return typeof value === "string" ? clipChars(value.trim(), ROOT_ANSWER_MAX) : "";
}

export function normalizeRoot(raw: Partial<RootCanvasState> | null | undefined): RootCanvasState {
  const base = emptyRoot();
  if (!raw || typeof raw !== "object") return base;
  return {
    future: answerOf(raw.future),
    who: answerOf(raw.who),
    problem: answerOf(raw.problem),
    reason: answerOf(raw.reason),
    draftText: typeof raw.draftText === "string" ? clipChars(raw.draftText, ROOT_SENTENCE_MAX) : "",
    checks: { noProduct: Boolean(raw.checks?.noProduct) },
    nickname: typeof raw.nickname === "string" ? clipChars(raw.nickname, ROOT_NICKNAME_MAX) : "",
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : null,
  };
}

export function rootScreenOf(state: AxisOnboardingState): RootScreen {
  const step = state.masu[1].stepId;
  if (isRootScreen(step) && step !== "sealed") return step;
  if (step && LEGACY_SCREENS[step]) return LEGACY_SCREENS[step];
  if (state.why?.status === "confirmed" && state.masu[1].status !== "cleared") return "sealed";
  return "future";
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

export function sentenceReady(root: RootCanvasState): boolean {
  return charCount(root.draftText.trim()) >= ROOT_SENTENCE_MIN && root.checks.noProduct;
}

export function rootAnswersStarted(root: RootCanvasState): boolean {
  return Boolean(root.future.trim() || root.who.trim() || root.problem.trim() || root.reason.trim() || root.draftText.trim());
}
