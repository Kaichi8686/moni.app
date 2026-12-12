import { selectExamples } from "@/lib/shape/selectExamples";
import type {
  ShapeExampleReaction,
  ShapeForm,
  ShapePersistedState,
  ShapeSeed,
  ShapeSessionPhase,
} from "@/lib/shape/types";
import type { WhyPersistedState } from "@/lib/why/types";

export function shapeStorageKey(ownerId: string | null | undefined): string {
  const id = (ownerId ?? "").trim() || "guest";
  return `moni.shape.v1:${id}`;
}

export function emptyShapeState(exampleIds: string[] = []): ShapePersistedState {
  return {
    version: 1,
    sessionId: crypto.randomUUID(),
    startedAt: new Date().toISOString(),
    completedAt: null,
    currentStepId: "intro",
    resumeStepId: null,
    phase: "in_progress",
    exampleIds,
    reactions: {},
    strengths: [],
    strengthNote: "",
    form: null,
    seed: null,
    deferredAt: null,
  };
}

function parseState(raw: string | null): ShapePersistedState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ShapePersistedState>;
    if (!parsed || parsed.version !== 1 || typeof parsed.sessionId !== "string") return null;
    if (typeof parsed.currentStepId !== "string") return null;
    const phase: ShapeSessionPhase =
      parsed.phase === "complete" ||
      parsed.phase === "paused" ||
      parsed.phase === "deferred"
        ? parsed.phase
        : "in_progress";
    return {
      version: 1,
      sessionId: parsed.sessionId,
      startedAt: parsed.startedAt ?? new Date().toISOString(),
      completedAt: parsed.completedAt ?? null,
      currentStepId: parsed.currentStepId,
      resumeStepId: typeof parsed.resumeStepId === "string" ? parsed.resumeStepId : null,
      phase,
      exampleIds: Array.isArray(parsed.exampleIds) ? parsed.exampleIds : [],
      reactions: (parsed.reactions as Record<string, ShapeExampleReaction>) ?? {},
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
      strengthNote: typeof parsed.strengthNote === "string" ? parsed.strengthNote : "",
      form: (parsed.form as ShapeForm | null) ?? null,
      seed: (parsed.seed as ShapeSeed | null) ?? null,
      deferredAt: parsed.deferredAt ?? null,
    };
  } catch {
    return null;
  }
}

export function loadShapeState(ownerId?: string | null): ShapePersistedState | null {
  if (typeof window === "undefined") return null;
  return parseState(window.localStorage.getItem(shapeStorageKey(ownerId)));
}

export function saveShapeState(state: ShapePersistedState, ownerId?: string | null): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(shapeStorageKey(ownerId), JSON.stringify(state));
}

export function upsertReaction(
  state: ShapePersistedState,
  exampleId: string,
  reaction: ShapeExampleReaction["reaction"],
  reasons: string[],
): ShapePersistedState {
  return {
    ...state,
    reactions: {
      ...state.reactions,
      [exampleId]: {
        exampleId,
        reaction,
        reasons,
        reactedAt: new Date().toISOString(),
      },
    },
  };
}

export function saveSeed(
  state: ShapePersistedState,
  text: string,
): ShapePersistedState {
  const now = new Date().toISOString();
  const trimmed = text.trim();
  if (state.seed) {
    const before = state.seed.text;
    if (before === trimmed) {
      return {
        ...state,
        phase: "complete",
        completedAt: state.completedAt ?? now,
        currentStepId: "seed_done",
        deferredAt: null,
      };
    }
    return {
      ...state,
      phase: "complete",
      completedAt: state.completedAt ?? now,
      currentStepId: "seed_done",
      deferredAt: null,
      seed: {
        ...state.seed,
        text: trimmed,
        version: state.seed.version + 1,
        updatedAt: now,
        history: [
          ...state.seed.history,
          {
            id: crypto.randomUUID(),
            before,
            after: trimmed,
            changedAt: now,
          },
        ],
      },
    };
  }
  return {
    ...state,
    phase: "complete",
    completedAt: now,
    currentStepId: "seed_done",
    deferredAt: null,
    seed: {
      text: trimmed,
      version: 1,
      createdAt: now,
      updatedAt: now,
      history: [],
    },
  };
}

export function deferSeed(state: ShapePersistedState): ShapePersistedState {
  return {
    ...state,
    phase: "deferred",
    deferredAt: new Date().toISOString(),
    currentStepId: "seed",
  };
}

export function hasIncompleteShape(state: ShapePersistedState | null): boolean {
  if (!state) return false;
  if (state.phase === "complete" && state.seed?.text.trim()) return false;
  if (state.phase === "deferred") return true;
  if (state.phase === "paused") return true;
  if (state.currentStepId === "intro" && Object.keys(state.reactions).length === 0) {
    return false;
  }
  return state.phase === "in_progress" || Object.keys(state.reactions).length > 0;
}

export function hasSavedSeed(state: ShapePersistedState | null): boolean {
  return Boolean(state?.seed?.text.trim());
}

/** 確認用: 反応・種を捨てて入口からやり直す（何回でも可） */
export function freshShapeState(why: WhyPersistedState): ShapePersistedState {
  const ids = selectExamples({
    audienceIds: why.beneficiaries.optionIds,
    domainIds: why.answers.q7_field?.selectedOptionIds ?? [],
  }).map((e) => e.id);
  return emptyShapeState(ids);
}
