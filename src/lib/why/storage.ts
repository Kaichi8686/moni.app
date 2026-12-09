import type {
  WhyAnswer,
  WhyPersistedState,
  WhyStatement,
  WhyStatementField,
  WhyStatementFields,
} from "@/lib/why/types";

export const WHY_STORAGE_KEY_LEGACY = "moni.why.v1";

export function whyStorageKey(ownerId: string | null | undefined): string {
  const id = (ownerId ?? "").trim() || "guest";
  return `moni.why.v1:${id}`;
}

function emptyStatementDraft(): WhyStatement {
  return {
    who: "",
    change: "",
    reason: "",
    success: "",
    boundaries: "",
    confirmedAt: null,
    version: 0,
    history: [],
    rereadAt: null,
    rereadResponse: null,
  };
}

export function emptyWhyState(): WhyPersistedState {
  return {
    version: 1,
    sessionId: crypto.randomUUID(),
    startedAt: new Date().toISOString(),
    completedAt: null,
    currentStepId: "opening",
    phase: "session1",
    answers: {},
    statement: null,
    beneficiaries: { optionIds: [], otherText: "" },
  };
}

function parseState(raw: string | null): WhyPersistedState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<WhyPersistedState>;
    if (!parsed || parsed.version !== 1 || typeof parsed.sessionId !== "string") return null;
    if (typeof parsed.currentStepId !== "string") return null;
    return {
      version: 1,
      sessionId: parsed.sessionId,
      startedAt: parsed.startedAt ?? new Date().toISOString(),
      completedAt: parsed.completedAt ?? null,
      currentStepId: parsed.currentStepId,
      phase: parsed.phase === "session2" || parsed.phase === "complete" ? parsed.phase : "session1",
      answers: (parsed.answers as Record<string, WhyAnswer>) ?? {},
      statement: (parsed.statement as WhyStatement | null) ?? null,
      beneficiaries: parsed.beneficiaries ?? { optionIds: [], otherText: "" },
    };
  } catch {
    return null;
  }
}

export function loadWhyState(ownerId?: string | null): WhyPersistedState {
  if (typeof window === "undefined") return emptyWhyState();
  const key = whyStorageKey(ownerId);
  const own = parseState(window.localStorage.getItem(key));
  if (own) return own;

  if (ownerId) {
    const legacy = parseState(window.localStorage.getItem(WHY_STORAGE_KEY_LEGACY));
    if (legacy) {
      window.localStorage.setItem(key, JSON.stringify(legacy));
      window.localStorage.removeItem(WHY_STORAGE_KEY_LEGACY);
      return legacy;
    }
  }

  return emptyWhyState();
}

export function saveWhyState(state: WhyPersistedState, ownerId?: string | null): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(whyStorageKey(ownerId), JSON.stringify(state));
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
    const fields: WhyStatementField[] = ["who", "change", "reason", "success", "boundaries"];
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
    who: s.who,
    change: s.change,
    reason: s.reason,
    success: s.success,
    boundaries: s.boundaries,
  };
}

/** 履歴パネル用: 加工せず原文を並べる */
export function answerHistoryLines(state: WhyPersistedState): Array<{ label: string; text: string }> {
  const lines: Array<{ label: string; text: string }> = [];

  if (state.beneficiaries.optionIds.length || state.beneficiaries.otherText) {
    const labels = state.beneficiaries.optionIds.join(", ");
    const other = state.beneficiaries.otherText.trim();
    lines.push({
      label: "最初に選んだ人",
      text: [labels, other].filter(Boolean).join(" / "),
    });
  }

  for (const [qid, ans] of Object.entries(state.answers)) {
    const parts = [...ans.selectedOptionIds];
    if (ans.freeText) parts.push(ans.freeText);
    lines.push({ label: qid, text: parts.join(" / ") });
  }

  return lines;
}
