import { markLocalStateChanged } from "@/lib/cloudState";
import { selectExamples } from "@/lib/shape/selectExamples";
import type {
  HowStatement,
  ShapeExampleReaction,
  ShapeForm,
  ShapePersistedState,
  ShapeSeed,
  ShapeSessionPhase,
} from "@/lib/shape/types";
import type { WhyPersistedState } from "@/lib/why/types";
import { CHANGE_TO_DOMAIN } from "@/lib/why/words";

export function shapeStorageKey(ownerId: string | null | undefined): string {
  const id = (ownerId ?? "").trim() || "guest";
  return `moni.shape.v2:${id}`;
}

export function emptyHow(): HowStatement {
  return { strengths: [], styles: [], note: "" };
}

export function emptyShapeState(exampleIds: string[] = []): ShapePersistedState {
  return {
    version: 2,
    sessionId: crypto.randomUUID(),
    startedAt: new Date().toISOString(),
    completedAt: null,
    currentStepId: "intro",
    resumeStepId: null,
    phase: "in_progress",
    exampleIds,
    reactions: {},
    how: emptyHow(),
    strengths: [],
    strengthNote: "",
    form: null,
    seed: null,
    deferredAt: null,
  };
}

function normalizeHow(raw: unknown, strengths: string[], strengthNote: string): HowStatement {
  if (raw && typeof raw === "object") {
    const h = raw as Partial<HowStatement>;
    return {
      strengths: Array.isArray(h.strengths) ? h.strengths : strengths,
      styles: Array.isArray(h.styles) ? h.styles : [],
      note: typeof h.note === "string" ? h.note : strengthNote,
    };
  }
  return { strengths, styles: [], note: strengthNote };
}

function mapLegacyStepId(id: string): string {
  if (id === "combine") return "how_strengths";
  if (id === "seed_done") return "circles";
  return id;
}

function parseState(raw: string | null): ShapePersistedState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ShapePersistedState> & { version?: number };
    if (!parsed || typeof parsed.sessionId !== "string") return null;
    if (typeof parsed.currentStepId !== "string") return null;
    const ver = parsed.version as number | undefined;
    if (ver !== 1 && ver !== 2) return null;

    const phase: ShapeSessionPhase =
      parsed.phase === "complete" ||
      parsed.phase === "paused" ||
      parsed.phase === "deferred"
        ? parsed.phase
        : "in_progress";
    const strengths = Array.isArray(parsed.strengths) ? parsed.strengths : [];
    const strengthNote = typeof parsed.strengthNote === "string" ? parsed.strengthNote : "";
    const how = normalizeHow(parsed.how, strengths, strengthNote);

    return {
      version: 2,
      sessionId: parsed.sessionId,
      startedAt: parsed.startedAt ?? new Date().toISOString(),
      completedAt: parsed.completedAt ?? null,
      currentStepId: mapLegacyStepId(parsed.currentStepId),
      resumeStepId:
        typeof parsed.resumeStepId === "string" ? mapLegacyStepId(parsed.resumeStepId) : null,
      phase,
      exampleIds: Array.isArray(parsed.exampleIds) ? parsed.exampleIds : [],
      reactions: (parsed.reactions as Record<string, ShapeExampleReaction>) ?? {},
      how,
      strengths: how.strengths,
      strengthNote: how.note,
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
  const key = shapeStorageKey(ownerId);
  const own = parseState(window.localStorage.getItem(key));
  if (own) return own;
  const id = (ownerId ?? "").trim() || "guest";
  const v1 = parseState(window.localStorage.getItem(`moni.shape.v1:${id}`));
  if (v1) {
    window.localStorage.setItem(key, JSON.stringify(v1));
    return v1;
  }
  return null;
}

export function saveShapeState(state: ShapePersistedState, ownerId?: string | null): void {
  if (typeof window === "undefined") return;
  const synced: ShapePersistedState = {
    ...state,
    version: 2,
    strengths: state.how.strengths,
    strengthNote: state.how.note,
  };
  window.localStorage.setItem(shapeStorageKey(ownerId), JSON.stringify(synced));
  markLocalStateChanged(shapeStorageKey(ownerId));
}

export function domainIdsFromWhy(why: WhyPersistedState): string[] {
  const changeId = why.theme?.changeWordId;
  if (changeId && CHANGE_TO_DOMAIN[changeId]) return CHANGE_TO_DOMAIN[changeId];
  return [];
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

export function saveSeed(state: ShapePersistedState, text: string): ShapePersistedState {
  const now = new Date().toISOString();
  const trimmed = text.trim();
  if (state.seed) {
    const before = state.seed.text;
    if (before === trimmed) {
      return {
        ...state,
        phase: "complete",
        completedAt: state.completedAt ?? now,
        currentStepId: "circles",
        deferredAt: null,
      };
    }
    return {
      ...state,
      phase: "complete",
      completedAt: state.completedAt ?? now,
      currentStepId: "circles",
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
    currentStepId: "circles",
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
  if (
    state.currentStepId === "intro" &&
    Object.keys(state.reactions).length === 0 &&
    !state.how.strengths.length &&
    !state.how.styles.length
  ) {
    return false;
  }
  return (
    state.phase === "in_progress" ||
    Object.keys(state.reactions).length > 0 ||
    state.how.strengths.length > 0
  );
}

export function hasSavedSeed(state: ShapePersistedState | null): boolean {
  return Boolean(state?.seed?.text.trim());
}

export function freshShapeState(why: WhyPersistedState): ShapePersistedState {
  const ids = selectExamples({
    audienceIds: why.beneficiaries.optionIds,
    domainIds: domainIdsFromWhy(why),
  }).map((e) => e.id);
  return emptyShapeState(ids);
}
