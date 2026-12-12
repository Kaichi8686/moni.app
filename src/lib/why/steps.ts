import type { WhyPersistedState } from "@/lib/why/types";

export type WhyStepKind =
  | "intro"
  | "q0"
  | "story"
  | "d_money"
  | "d_praise"
  | "themes"
  | "axis"
  | "paused"
  | "done"
  | "reread";

export type WhyStep = {
  id: string;
  kind: WhyStepKind;
  refId?: string;
};

function buildBaseSteps(): WhyStep[] {
  return [
    { id: "intro", kind: "intro" },
    { id: "q0", kind: "q0" },
    { id: "story:1", kind: "story", refId: "1" },
    { id: "story:2", kind: "story", refId: "2" },
    { id: "story:3", kind: "story", refId: "3" },
    { id: "d_money", kind: "d_money" },
    { id: "d_praise", kind: "d_praise" },
    { id: "themes", kind: "themes" },
    { id: "axis", kind: "axis" },
    { id: "done", kind: "done" },
    { id: "reread", kind: "reread" },
    { id: "paused", kind: "paused" },
  ];
}

export const WHY_ALL_STEPS: WhyStep[] = buildBaseSteps();

/** 進捗バーに含めるステップ（paused/reread/done除外） */
export const WHY_PROGRESS_STEPS = WHY_ALL_STEPS.filter(
  (s) => s.kind !== "paused" && s.kind !== "reread" && s.kind !== "done",
);

export function stepById(id: string): WhyStep | undefined {
  return WHY_ALL_STEPS.find((s) => s.id === id);
}

export function isKnownStepId(id: string): boolean {
  return Boolean(stepById(id));
}

export function activeSteps(state: WhyPersistedState): WhyStep[] {
  return WHY_ALL_STEPS.filter((s) => {
    if (s.kind === "paused") return state.currentStepId === "paused" || state.phase === "paused";
    if (s.kind === "reread") return state.currentStepId === "reread";
    if (s.kind === "done") {
      return Boolean(state.statement?.confirmedAt) || state.currentStepId === "done";
    }
    return true;
  });
}

export function progressRatio(state: WhyPersistedState): number {
  const steps = WHY_PROGRESS_STEPS;
  if (!steps.length) return 0;
  const id = state.currentStepId === "paused" ? findResumeStepId(state) : state.currentStepId;
  const idx = steps.findIndex((s) => s.id === id);
  if (idx < 0) {
    if (state.currentStepId === "done" || state.currentStepId === "reread") return 1;
    return 0;
  }
  return Math.min(1, Math.max(0, idx / Math.max(1, steps.length - 1)));
}

export function findResumeStepId(state: WhyPersistedState): string {
  if (state.resumeStepId && isKnownStepId(state.resumeStepId) && state.resumeStepId !== "paused") {
    return state.resumeStepId;
  }
  return "intro";
}

export function nextStepId(state: WhyPersistedState): string | null {
  if (state.currentStepId === "paused") return findResumeStepId(state);
  const steps = WHY_PROGRESS_STEPS;
  const idx = steps.findIndex((s) => s.id === state.currentStepId);
  if (idx < 0) return steps[0]?.id ?? null;
  return steps[idx + 1]?.id ?? null;
}

export function prevStepId(state: WhyPersistedState): string | null {
  if (state.currentStepId === "paused") return null;
  const steps = WHY_PROGRESS_STEPS;
  const idx = steps.findIndex((s) => s.id === state.currentStepId);
  if (idx <= 0) return null;
  return steps[idx - 1]?.id ?? null;
}

export function shouldOfferReread(state: WhyPersistedState, now = new Date()): boolean {
  const at = state.statement?.rereadAt;
  if (!at || !state.statement?.confirmedAt) return false;
  if (state.statement.rereadResponse) return false;
  return now.getTime() >= new Date(at).getTime();
}

export function hasIncompleteWhy(state: WhyPersistedState): boolean {
  if (state.phase === "complete" && state.statement?.confirmedAt) return false;
  const startedStories = Object.values(state.stories).some(
    (s) => s.primaryOptionId || s.secondaryOptionId || s.skipped || s.note,
  );
  const started =
    Boolean(state.beneficiaries.optionIds.length) ||
    Object.keys(state.answers).length > 0 ||
    startedStories ||
    Boolean(state.theme.contributionWordId || state.theme.changeWordId);
  if (state.currentStepId === "intro" && !started) {
    return false;
  }
  return state.phase === "paused" || state.phase === "in_progress" || started;
}

export function formatAxisLine(contribution: string, impact: string): string {
  const a = contribution.trim();
  const b = impact.trim();
  if (!a && !b) return "";
  return `${a || "……"}ことで、${b || "……"}になってほしい`;
}
