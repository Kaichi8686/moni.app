import { isKnownStepId } from "@/lib/why/steps";
import type {
  StoryId,
  StoryRecord,
  ThemeSelection,
  WhyAnswer,
  WhyPersistedState,
  WhyStatement,
  WhyStatementField,
  WhyStatementFields,
} from "@/lib/why/types";
import { emptyStory } from "@/lib/why/types";

export const WHY_STORAGE_KEY_LEGACY = "moni.why.v1";

export function whyStorageKey(ownerId: string | null | undefined): string {
  const id = (ownerId ?? "").trim() || "guest";
  return `moni.why.v3:${id}`;
}

function emptyStatementDraft(): WhyStatement {
  return {
    contribution: "",
    impact: "",
    who: "",
    avoid: "",
    confirmedAt: null,
    version: 0,
    history: [],
    rereadAt: null,
    rereadResponse: null,
  };
}

function emptyStories(): Record<StoryId, StoryRecord> {
  return {
    "1": emptyStory("1"),
    "2": emptyStory("2"),
    "3": emptyStory("3"),
  };
}

function emptyTheme(): ThemeSelection {
  return { contributionWordId: null, changeWordId: null, fellBack: false };
}

export function emptyWhyState(): WhyPersistedState {
  return {
    version: 3,
    sessionId: crypto.randomUUID(),
    startedAt: new Date().toISOString(),
    completedAt: null,
    currentStepId: "intro",
    resumeStepId: null,
    phase: "in_progress",
    answers: {},
    stories: emptyStories(),
    theme: emptyTheme(),
    statement: null,
    beneficiaries: { optionIds: [], otherText: "" },
  };
}

function migrateLegacyStatement(raw: unknown): WhyStatement | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Record<string, unknown>;
  if (!s.confirmedAt || typeof s.confirmedAt !== "string") return null;

  // v3 shape
  if (typeof s.contribution === "string" || typeof s.impact === "string") {
    return {
      contribution: String(s.contribution ?? ""),
      impact: String(s.impact ?? ""),
      who: String(s.who ?? ""),
      avoid: String(s.avoid ?? ""),
      confirmedAt: s.confirmedAt,
      version: typeof s.version === "number" ? s.version : 1,
      history: Array.isArray(s.history) ? (s.history as WhyStatement["history"]) : [],
      rereadAt: typeof s.rereadAt === "string" ? s.rereadAt : null,
      rereadResponse:
        s.rereadResponse === "yes" ||
        s.rereadResponse === "somewhat" ||
        s.rereadResponse === "rewrite"
          ? s.rereadResponse
          : null,
    };
  }

  // v2 5欄 → 軸の一文へ近似マップ（AIなし・機械的）
  return {
    contribution: String(s.reason ?? ""),
    impact: String(s.change ?? ""),
    who: String(s.who ?? ""),
    avoid: String(s.boundaries ?? ""),
    confirmedAt: s.confirmedAt,
    version: typeof s.version === "number" ? s.version : 1,
    history: [],
    rereadAt: typeof s.rereadAt === "string" ? s.rereadAt : null,
    rereadResponse:
      s.rereadResponse === "yes" ||
      s.rereadResponse === "somewhat" ||
      s.rereadResponse === "rewrite"
        ? s.rereadResponse
        : null,
  };
}

function parseStories(raw: unknown): Record<StoryId, StoryRecord> {
  const base = emptyStories();
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, Partial<StoryRecord>>;
  for (const id of ["1", "2", "3"] as StoryId[]) {
    const s = obj[id];
    if (!s) continue;
    base[id] = {
      ...emptyStory(id),
      ...s,
      storyId: id,
      note: typeof s.note === "string" ? s.note : "",
      skipped: Boolean(s.skipped),
      updatedAt: typeof s.updatedAt === "string" ? s.updatedAt : new Date().toISOString(),
    };
  }
  return base;
}

function parseState(raw: string | null): WhyPersistedState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<WhyPersistedState> & {
      version?: number;
      statement?: unknown;
    };
    if (!parsed || typeof parsed.sessionId !== "string") return null;
    if (typeof parsed.currentStepId !== "string") return null;

    // 旧フローはステップ構成が違うので新規開始（確定済み軸は引き継ぐ）
    if (parsed.version !== 3) {
      const fresh = emptyWhyState();
      const migrated = migrateLegacyStatement(parsed.statement);
      if (migrated?.confirmedAt) {
        fresh.statement = migrated;
        fresh.phase = "complete";
        fresh.completedAt = parsed.completedAt ?? migrated.confirmedAt;
        fresh.currentStepId = "done";
        fresh.beneficiaries = parsed.beneficiaries ?? fresh.beneficiaries;
      }
      return fresh;
    }

    const stepId = isKnownStepId(parsed.currentStepId) ? parsed.currentStepId : "intro";
    const phase =
      parsed.phase === "complete"
        ? "complete"
        : parsed.phase === "paused"
          ? "paused"
          : "in_progress";
    return {
      version: 3,
      sessionId: parsed.sessionId,
      startedAt: parsed.startedAt ?? new Date().toISOString(),
      completedAt: parsed.completedAt ?? null,
      currentStepId: stepId,
      resumeStepId:
        typeof parsed.resumeStepId === "string" && isKnownStepId(parsed.resumeStepId)
          ? parsed.resumeStepId
          : null,
      phase,
      answers: (parsed.answers as Record<string, WhyAnswer>) ?? {},
      stories: parseStories(parsed.stories),
      theme: {
        contributionWordId: parsed.theme?.contributionWordId ?? null,
        changeWordId: parsed.theme?.changeWordId ?? null,
        fellBack: Boolean(parsed.theme?.fellBack),
      },
      statement: migrateLegacyStatement(parsed.statement),
      beneficiaries: parsed.beneficiaries ?? { optionIds: [], otherText: "" },
    };
  } catch {
    return null;
  }
}

function readKey(key: string): WhyPersistedState | null {
  if (typeof window === "undefined") return null;
  return parseState(window.localStorage.getItem(key));
}

export function loadWhyState(ownerId?: string | null): WhyPersistedState {
  if (typeof window === "undefined") return emptyWhyState();
  const key = whyStorageKey(ownerId);
  const own = readKey(key);
  if (own) return own;

  // v2 → v3 移行
  const id = (ownerId ?? "").trim() || "guest";
  const v2 = readKey(`moni.why.v2:${id}`);
  if (v2) {
    window.localStorage.setItem(key, JSON.stringify(v2));
    return v2;
  }

  if (ownerId) {
    const legacy = readKey(WHY_STORAGE_KEY_LEGACY);
    if (legacy) {
      window.localStorage.setItem(key, JSON.stringify(legacy));
      return legacy;
    }
    const v1 = readKey(`moni.why.v1:${ownerId}`);
    if (v1) {
      window.localStorage.setItem(key, JSON.stringify(v1));
      return v1;
    }
  } else {
    const guestV1 = readKey("moni.why.v1:guest");
    if (guestV1) {
      window.localStorage.setItem(key, JSON.stringify(guestV1));
      return guestV1;
    }
  }

  return emptyWhyState();
}

export function loadBestWhyState(ownerId?: string | null): WhyPersistedState {
  if (typeof window === "undefined") return emptyWhyState();
  const candidates: WhyPersistedState[] = [];
  if (ownerId) candidates.push(loadWhyState(ownerId));
  candidates.push(loadWhyState(null));
  const confirmed = candidates.find((s) => s.statement?.confirmedAt);
  if (confirmed) return confirmed;
  return candidates[0] ?? emptyWhyState();
}

export function parseWhyState(raw: unknown): WhyPersistedState | null {
  if (raw == null) return null;
  if (typeof raw === "string") return parseState(raw);
  try {
    return parseState(JSON.stringify(raw));
  } catch {
    return null;
  }
}

type WhySaveListener = (state: WhyPersistedState, ownerId: string) => void;

let whySaveListener: WhySaveListener | null = null;

export function onWhyStateSaved(listener: WhySaveListener | null): void {
  whySaveListener = listener;
}

export function saveWhyState(
  state: WhyPersistedState,
  ownerId?: string | null,
  options?: { remote?: boolean },
): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(whyStorageKey(ownerId), JSON.stringify(state));
  if (ownerId && options?.remote !== false) whySaveListener?.(state, ownerId);
}

export function upsertAnswer(
  state: WhyPersistedState,
  questionId: string,
  selectedOptionIds: string[],
  freeText?: string,
): WhyPersistedState {
  return {
    ...state,
    answers: {
      ...state.answers,
      [questionId]: {
        questionId,
        selectedOptionIds,
        freeText: freeText?.trim() ? freeText.trim() : undefined,
        updatedAt: new Date().toISOString(),
      },
    },
  };
}

export function patchStory(
  state: WhyPersistedState,
  storyId: StoryId,
  patch: Partial<StoryRecord>,
): WhyPersistedState {
  const current = state.stories[storyId] ?? emptyStory(storyId);
  return {
    ...state,
    stories: {
      ...state.stories,
      [storyId]: {
        ...current,
        ...patch,
        storyId,
        updatedAt: new Date().toISOString(),
      },
    },
  };
}

export function ensureStatement(state: WhyPersistedState): WhyPersistedState {
  if (state.statement) return state;
  return { ...state, statement: emptyStatementDraft() };
}

export function patchStatementField(
  state: WhyPersistedState,
  field: WhyStatementField,
  value: string,
  recordHistory: boolean,
): WhyPersistedState {
  const base = ensureStatement(state);
  const statement = base.statement!;
  const before = statement[field];
  const after = value;
  if (before === after) return base;

  const history =
    recordHistory && statement.confirmedAt && before.trim()
      ? [
          ...statement.history,
          {
            id: crypto.randomUUID(),
            field,
            before,
            after,
            changedAt: new Date().toISOString(),
          },
        ]
      : statement.history;

  return {
    ...base,
    statement: {
      ...statement,
      [field]: after,
      history,
    },
  };
}

export function confirmStatement(
  state: WhyPersistedState,
  previousFields?: WhyStatementFields | null,
): WhyPersistedState {
  const base = ensureStatement(state);
  const statement = base.statement!;
  const now = new Date();
  const reread = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  let history = statement.history;
  if (previousFields && statement.confirmedAt) {
    const fields: WhyStatementField[] = ["contribution", "impact", "who", "avoid"];
    const extra = fields
      .filter((field) => previousFields[field] !== statement[field])
      .map((field) => ({
        id: crypto.randomUUID(),
        field,
        before: previousFields[field],
        after: statement[field],
        changedAt: now.toISOString(),
      }));
    if (extra.length) history = [...history, ...extra];
  }

  return {
    ...base,
    phase: "complete",
    completedAt: now.toISOString(),
    currentStepId: "done",
    statement: {
      ...statement,
      confirmedAt: now.toISOString(),
      version: statement.version + 1,
      rereadAt: reread.toISOString(),
      rereadResponse: null,
      history,
    },
  };
}

export function statementFieldsOf(state: WhyPersistedState): WhyStatementFields {
  const s = state.statement ?? emptyStatementDraft();
  return {
    contribution: s.contribution,
    impact: s.impact,
    who: s.who,
    avoid: s.avoid,
  };
}

export function axisLineOf(state: WhyPersistedState): string {
  const s = state.statement;
  if (!s) return "";
  const a = s.contribution.trim();
  const b = s.impact.trim();
  if (!a && !b) return "";
  return `${a}ことで、${b}になってほしい`;
}
