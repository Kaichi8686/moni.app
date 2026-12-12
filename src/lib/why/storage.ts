import { isKnownStepId } from "@/lib/why/steps";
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
  return `moni.why.v2:${id}`;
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
    version: 2,
    sessionId: crypto.randomUUID(),
    startedAt: new Date().toISOString(),
    completedAt: null,
    currentStepId: "intro",
    resumeStepId: null,
    phase: "in_progress",
    answers: {},
    statement: null,
    beneficiaries: { optionIds: [], otherText: "" },
  };
}

function parseState(raw: string | null): WhyPersistedState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<WhyPersistedState> & { version?: number };
    if (!parsed || typeof parsed.sessionId !== "string") return null;
    if (typeof parsed.currentStepId !== "string") return null;

    // 旧v1フローはステップ構成が違うので新規開始（確定済みWhy文は引き継ぐ）
    if (parsed.version !== 2) {
      const fresh = emptyWhyState();
      if (parsed.statement?.confirmedAt) {
        fresh.statement = parsed.statement as WhyStatement;
        fresh.phase = "complete";
        fresh.completedAt = parsed.completedAt ?? parsed.statement.confirmedAt;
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
      version: 2,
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

  // 旧キーから確定文だけ引き継ぎ
  if (ownerId) {
    const legacy = parseState(window.localStorage.getItem(WHY_STORAGE_KEY_LEGACY));
    if (legacy) {
      window.localStorage.setItem(key, JSON.stringify(legacy));
      return legacy;
    }
    const v1key = `moni.why.v1:${ownerId}`;
    const v1 = parseState(window.localStorage.getItem(v1key));
    if (v1) {
      window.localStorage.setItem(key, JSON.stringify(v1));
      return v1;
    }
  } else {
    const guestV1 = parseState(window.localStorage.getItem("moni.why.v1:guest"));
    if (guestV1) {
      window.localStorage.setItem(key, JSON.stringify(guestV1));
      return guestV1;
    }
  }

  return emptyWhyState();
}

/**
 * guest / ログインユーザーどちらに確定Whyがあっても拾う。
 * （Why保存キーと shape 入口の読み込みずれ対策）
 */
export function loadBestWhyState(ownerId?: string | null): WhyPersistedState {
  if (typeof window === "undefined") return emptyWhyState();
  const candidates: WhyPersistedState[] = [];
  if (ownerId) candidates.push(loadWhyState(ownerId));
  candidates.push(loadWhyState(null));
  const confirmed = candidates.find((s) => s.statement?.confirmedAt);
  if (confirmed) return confirmed;
  return candidates[0] ?? emptyWhyState();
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
