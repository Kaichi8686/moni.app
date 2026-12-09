import { WHY_FACTS } from "@/lib/why/facts";
import { MOTIVE_QUESTIONS } from "@/lib/why/questions";
import { WHY_WRITE_FIELDS, type WhyPersistedState } from "@/lib/why/types";

export type WhyStepKind =
  | "opening"
  | "fact"
  | "fact_unreal"
  | "cause"
  | "facing"
  | "cases"
  | "case_role"
  | "session_break"
  | "motive"
  | "write"
  | "review"
  | "done"
  | "reread";

export type WhyStep = {
  id: string;
  kind: WhyStepKind;
  session: 1 | 2;
  /** fact / cause / motive / write の参照ID */
  refId?: string;
};

function buildBaseSteps(): WhyStep[] {
  const steps: WhyStep[] = [{ id: "opening", kind: "opening", session: 1 }];

  for (const fact of WHY_FACTS) {
    steps.push({ id: `fact:${fact.id}`, kind: "fact", session: 1, refId: fact.id });
    steps.push({
      id: `fact_unreal:${fact.id}`,
      kind: "fact_unreal",
      session: 1,
      refId: fact.id,
    });
  }

  for (const fact of WHY_FACTS) {
    steps.push({ id: `cause:${fact.id}`, kind: "cause", session: 1, refId: fact.id });
  }

  steps.push(
    { id: "facing", kind: "facing", session: 1 },
    { id: "cases", kind: "cases", session: 1 },
    { id: "case_role", kind: "case_role", session: 1 },
    { id: "session_break", kind: "session_break", session: 1 },
  );

  for (const q of MOTIVE_QUESTIONS) {
    steps.push({ id: `motive:${q.id}`, kind: "motive", session: 2, refId: q.id });
  }

  for (const field of WHY_WRITE_FIELDS) {
    steps.push({ id: `write:${field.id}`, kind: "write", session: 2, refId: field.id });
  }

  steps.push(
    { id: "review", kind: "review", session: 2 },
    { id: "done", kind: "done", session: 2 },
    { id: "reread", kind: "reread", session: 2 },
  );

  return steps;
}

export const WHY_ALL_STEPS: WhyStep[] = buildBaseSteps();

export function stepById(id: string): WhyStep | undefined {
  return WHY_ALL_STEPS.find((s) => s.id === id);
}

/** 「実感が湧かない」を選んだ事実だけ unreal フォローを通す */
export function isStepActive(step: WhyStep, state: WhyPersistedState): boolean {
  if (step.kind !== "fact_unreal" || !step.refId) return true;
  const emotion = state.answers[`emotion:${step.refId}`];
  return emotion?.selectedOptionIds.includes("unreal") === true;
}

export function activeSteps(state: WhyPersistedState): WhyStep[] {
  return WHY_ALL_STEPS.filter((s) => {
    if (s.kind === "reread") {
      // 読み返しは確定後かつ期限到来、または明示的にそのステップにいるとき
      if (state.currentStepId === "reread") return true;
      return false;
    }
    if (s.kind === "done") {
      return Boolean(state.statement?.confirmedAt) || state.currentStepId === "done";
    }
    return isStepActive(s, state);
  });
}

export function progressRatio(state: WhyPersistedState): number {
  const steps = activeSteps(state).filter(
    (s) => s.kind !== "done" && s.kind !== "reread" && s.kind !== "session_break",
  );
  if (!steps.length) return 0;
  const idx = steps.findIndex((s) => s.id === state.currentStepId);
  if (idx < 0) {
    if (state.currentStepId === "done" || state.currentStepId === "reread") return 1;
    if (state.currentStepId === "session_break") {
      const before = steps.findIndex((s) => s.id === "case_role");
      return Math.max(0, (before + 1) / steps.length);
    }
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
