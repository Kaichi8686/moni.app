import { WHY_WRITE_FIELDS, type WhyPersistedState } from "@/lib/why/types";

export type WhyStepKind =
  | "intro"
  | "q0"
  | "q1"
  | "q2"
  | "q3"
  | "q4"
  | "q5"
  | "q6"
  | "q7_fact"
  | "q7_reason"
  | "q8"
  | "words"
  | "paused"
  | "write"
  | "review"
  | "done"
  | "reread";

export type WhyStep = {
  id: string;
  kind: WhyStepKind;
  refId?: string;
};

function buildBaseSteps(): WhyStep[] {
  const steps: WhyStep[] = [
    { id: "intro", kind: "intro" },
    { id: "q0", kind: "q0" },
    { id: "q1", kind: "q1" },
    { id: "q2", kind: "q2" },
    { id: "q3", kind: "q3" },
    { id: "q4", kind: "q4" },
    { id: "q5", kind: "q5" },
    { id: "q6", kind: "q6" },
    { id: "q7_fact", kind: "q7_fact" },
    { id: "q7_reason", kind: "q7_reason" },
    { id: "q8", kind: "q8" },
    { id: "words", kind: "words" },
  ];

  for (const field of WHY_WRITE_FIELDS) {
    steps.push({ id: `write:${field.id}`, kind: "write", refId: field.id });
  }

  steps.push(
    { id: "review", kind: "review" },
    { id: "done", kind: "done" },
    { id: "reread", kind: "reread" },
    { id: "paused", kind: "paused" },
  );

  return steps;
}

export const WHY_ALL_STEPS: WhyStep[] = buildBaseSteps();

/** 進捗バーに含めるステップ（paused/reread除外） */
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

/** 保存再開用: paused の直前ステップ */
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
  if (state.currentStepId === "intro" && !state.beneficiaries.optionIds.length) {
    return false; // never started
  }
  return (
    state.phase === "paused" ||
    state.phase === "in_progress" ||
    Boolean(state.beneficiaries.optionIds.length) ||
    Object.keys(state.answers).length > 0
  );
}
