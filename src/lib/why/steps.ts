import { WHY_WRITE_FIELDS, type WhyPersistedState } from "@/lib/why/types";

export type WhyStepKind =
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
  | "write"
  | "review"
  | "done"
  | "reread";

export type WhyStep = {
  id: string;
  kind: WhyStepKind;
  /** write の参照フィールド */
  refId?: string;
};

function buildBaseSteps(): WhyStep[] {
  const steps: WhyStep[] = [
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
  ];

  for (const field of WHY_WRITE_FIELDS) {
    steps.push({ id: `write:${field.id}`, kind: "write", refId: field.id });
  }

  steps.push(
    { id: "review", kind: "review" },
    { id: "done", kind: "done" },
    { id: "reread", kind: "reread" },
  );

  return steps;
}

export const WHY_ALL_STEPS: WhyStep[] = buildBaseSteps();

export function stepById(id: string): WhyStep | undefined {
  return WHY_ALL_STEPS.find((s) => s.id === id);
}

/** 旧フローのステップIDなど、現行に無いものは無効 */
export function isKnownStepId(id: string): boolean {
  return Boolean(stepById(id));
}

export function isStepActive(step: WhyStep, _state: WhyPersistedState): boolean {
  void _state;
  return true;
}

export function activeSteps(state: WhyPersistedState): WhyStep[] {
  return WHY_ALL_STEPS.filter((s) => {
    if (s.kind === "reread") {
      return state.currentStepId === "reread";
    }
    if (s.kind === "done") {
      return Boolean(state.statement?.confirmedAt) || state.currentStepId === "done";
    }
    return true;
  });
}

export function progressRatio(state: WhyPersistedState): number {
  const steps = activeSteps(state).filter((s) => s.kind !== "done" && s.kind !== "reread");
  if (!steps.length) return 0;
  const idx = steps.findIndex((s) => s.id === state.currentStepId);
  if (idx < 0) {
    if (state.currentStepId === "done" || state.currentStepId === "reread") return 1;
    return 0;
  }
  return Math.min(1, Math.max(0, idx / Math.max(1, steps.length - 1)));
}

export function nextStepId(state: WhyPersistedState): string | null {
  const steps = activeSteps(state);
  const idx = steps.findIndex((s) => s.id === state.currentStepId);
  if (idx < 0) return steps[0]?.id ?? null;
  return steps[idx + 1]?.id ?? null;
}

export function prevStepId(state: WhyPersistedState): string | null {
  const steps = activeSteps(state);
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
