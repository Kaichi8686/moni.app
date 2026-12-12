import type { ShapePersistedState } from "@/lib/shape/types";

export type ShapeStepKind =
  | "intro"
  | "example"
  | "combine"
  | "form"
  | "seed"
  | "seed_done"
  | "paused";

export type ShapeStep = {
  id: string;
  kind: ShapeStepKind;
  /** example ステップの index */
  exampleIndex?: number;
};

export function buildShapeSteps(exampleIds: string[]): ShapeStep[] {
  const steps: ShapeStep[] = [{ id: "intro", kind: "intro" }];
  exampleIds.forEach((id, index) => {
    steps.push({ id: `example:${id}`, kind: "example", exampleIndex: index });
  });
  steps.push(
    { id: "combine", kind: "combine" },
    { id: "form", kind: "form" },
    { id: "seed", kind: "seed" },
    { id: "seed_done", kind: "seed_done" },
    { id: "paused", kind: "paused" },
  );
  return steps;
}

export function progressSteps(exampleIds: string[]): ShapeStep[] {
  return buildShapeSteps(exampleIds).filter(
    (s) => s.kind !== "paused" && s.kind !== "seed_done",
  );
}

export function stepById(exampleIds: string[], id: string): ShapeStep | undefined {
  return buildShapeSteps(exampleIds).find((s) => s.id === id);
}

export function progressRatio(state: ShapePersistedState): number {
  const steps = progressSteps(state.exampleIds);
  if (!steps.length) return 0;
  const id = state.currentStepId === "paused" ? findResumeStepId(state) : state.currentStepId;
  if (state.currentStepId === "seed_done") return 1;
  const idx = steps.findIndex((s) => s.id === id);
  if (idx < 0) return 0;
  return Math.min(1, Math.max(0, idx / Math.max(1, steps.length - 1)));
}

export function findResumeStepId(state: ShapePersistedState): string {
  if (state.resumeStepId && state.resumeStepId !== "paused") return state.resumeStepId;
  return "intro";
}

export function nextStepId(state: ShapePersistedState): string | null {
  if (state.currentStepId === "paused") return findResumeStepId(state);
  const steps = progressSteps(state.exampleIds);
  const idx = steps.findIndex((s) => s.id === state.currentStepId);
  if (idx < 0) return steps[0]?.id ?? null;
  return steps[idx + 1]?.id ?? "seed_done";
}

export function prevStepId(state: ShapePersistedState): string | null {
  if (state.currentStepId === "paused") return null;
  if (state.currentStepId === "seed_done") return "seed";
  const steps = progressSteps(state.exampleIds);
  const idx = steps.findIndex((s) => s.id === state.currentStepId);
  if (idx <= 0) return null;
  return steps[idx - 1]?.id ?? null;
}
