import { emptyBoard } from "@/lib/axis-onboarding/board";
import { FORGIVE_OPTIONS } from "@/lib/axis-onboarding/boardData";
import { emptyRoot, isRootScreen, normalizeRoot, rootAnswersStarted } from "@/lib/axis-onboarding/rootCanvas";
import type {
  AxisMasuId,
  AxisOnboardingState,
  AxisStoryId,
  AxisStoryRecord,
  AxisWhyFields,
  AxisWhyStatement,
  RootCanvasState,
  WhyArchiveEntry,
  WhyBoard,
  WhyReview,
  WhyStatus,
} from "@/lib/axis-onboarding/types";
import { rejectConfirmedWhyMutation, statementFields } from "@/lib/axis-onboarding/whyLock";

export function axisStorageKey(ownerId: string | null | undefined): string {
  const id = (ownerId ?? "").trim() || "guest";
  return `moni.axis.v1:${id}`;
}

function emptyStory(storyId: AxisStoryId): AxisStoryRecord {
  return {
    storyId,
    primaryOptionId: null,
    secondaryOptionId: null,
    note: "",
    retryHintId: null,
    skipped: false,
    updatedAt: new Date().toISOString(),
  };
}

function emptyMasu(stepId: string, status: AxisOnboardingState["masu"][1]["status"]) {
  return { status, stepId, clearedAt: null, markLabel: null };
}

export function emptyAxisState(): AxisOnboardingState {
  return {
    version: 2,
    sessionId: crypto.randomUUID(),
    startedAt: new Date().toISOString(),
    completedAt: null,
    overviewSeen: false,
    currentMasu: 1,
    clearingMasu: null,
    masu: {
      1: emptyMasu("future", "available"),
      2: emptyMasu("target", "locked"),
      3: emptyMasu("candidates", "locked"),
      4: emptyMasu("process", "locked"),
    },
    beneficiaries: { optionIds: [], otherText: "" },
    stories: {
      "1": emptyStory("1"),
      "2": emptyStory("2"),
      "3": emptyStory("3"),
    },
    theme: { contributionWordId: null, changeWordId: null, fellBack: false },
    board: emptyBoard(),
    root: emptyRoot(),
    why: null,
    whyReview: null,
    whyArchive: [],
    whyNotifyTomorrow: false,
    rebuildRequestedAt: null,
    target: null,
    researchMethods: [],
    researchRecords: [],
    researchSources: [],
    painPoints: [],
    whatCandidates: [],
    whatRejectRounds: 0,
    what: null,
    how: null,
    phase: "in_progress",
    resumeMasu: null,
    resumeStepId: null,
  };
}

function migrateWhy(raw: Partial<AxisWhyStatement> | null | undefined): AxisWhyStatement | null {
  if (!raw) return null;
  if (typeof raw.contribution !== "string" && typeof raw.text !== "string") return null;
  if (typeof raw.contribution !== "string") raw = { ...raw, contribution: raw.text ?? "" };
  let status: WhyStatus = raw.status ?? "draft";
  if (!raw.status) {
    if (raw.isDraft) status = "draft";
    else if (raw.confirmedAt) status = "confirmed";
  }
  // 一晩置く導線は廃止。未確定の pending は下書きとして続ける
  if (status === "pending") status = "draft";
  const text = typeof raw.text === "string" ? raw.text : "";
  const reread =
    raw.rereadResponse === "yes"
      ? "yes"
      : raw.rereadResponse === "different" || raw.rereadResponse === ("somewhat" as never)
        ? "different"
        : null;
  return {
    contribution: raw.contribution ?? "",
    impact: raw.impact ?? "",
    who: raw.who ?? "",
    avoid: raw.avoid ?? "",
    text,
    nickname: typeof raw.nickname === "string" ? raw.nickname : "",
    status,
    isDraft: status !== "confirmed",
    pendingFrom: raw.pendingFrom ?? null,
    confirmedAt: raw.confirmedAt ?? null,
    version: raw.version ?? 1,
    history: [],
    rereadAt: raw.rereadAt ?? null,
    rereadResponse: reread,
    rereadNote: raw.rereadNote ?? "",
  };
}

function migrateBoard(parsed: Partial<AxisOnboardingState>, why: AxisWhyStatement | null): WhyBoard {
  const base = emptyBoard();
  if (parsed.board) {
    return {
      ...base,
      ...parsed.board,
      scene1: { ...base.scene1, ...(parsed.board.scene1 ?? {}) },
      scene2: { ...base.scene2, ...(parsed.board.scene2 ?? {}) },
      scene3: { ...base.scene3, ...(parsed.board.scene3 ?? {}) },
      extraScene: parsed.board.extraScene
        ? { ...base.scene1, ...parsed.board.extraScene }
        : null,
      draft: { ...base.draft, ...(parsed.board.draft ?? {}) },
    };
  }
  const s1 = parsed.stories?.["1"];
  const s2 = parsed.stories?.["2"];
  const s3 = parsed.stories?.["3"];
  if (s1?.primaryOptionId?.startsWith("act_")) {
    base.scene1.wordIds = [s1.primaryOptionId.replace("act_", "")];
    base.scene1.note = s1.note ?? "";
  }
  if (s2?.primaryOptionId?.startsWith("act_")) {
    base.scene2.contributionId = s2.primaryOptionId.replace("act_", "");
  }
  if (s2?.secondaryOptionId?.startsWith("out_")) {
    base.scene2.changeWordId = s2.secondaryOptionId.replace("out_", "");
  }
  if (s3?.primaryOptionId) {
    const fg = FORGIVE_OPTIONS.find((o) => o.id === s3.primaryOptionId);
    base.scene3.forgiveOptionId = s3.primaryOptionId;
    base.scene3.changeWordId = fg?.changeWordId || null;
    base.scene3.note = s3.note ?? "";
  }
  if (why) {
    base.draft = {
      contribution: why.contribution,
      impact: why.impact,
      who: why.who,
      avoid: why.avoid,
      updatedAt: why.confirmedAt,
    };
  }
  return base;
}

function applyLockGate(state: AxisOnboardingState): AxisOnboardingState {
  if (state.why?.status === "confirmed") return state;
  const laterProgress =
    state.masu[2].status !== "locked" ||
    state.masu[3].status !== "locked" ||
    state.masu[4].status !== "locked" ||
    Boolean(state.target) ||
    state.researchRecords.length > 0;
  if (state.why && laterProgress && state.masu[1].status === "cleared") {
    return {
      ...state,
      why: {
        ...state.why,
        status: "confirmed",
        isDraft: false,
        confirmedAt: state.why.confirmedAt ?? new Date().toISOString(),
      },
    };
  }
  const masu = { ...state.masu };
  if (masu[1].status === "cleared") {
    masu[1] = { ...masu[1], status: "in_progress", clearedAt: null };
  }
  masu[2] = { ...masu[2], status: "locked" };
  masu[3] = { ...masu[3], status: "locked" };
  masu[4] = { ...masu[4], status: "locked" };
  return {
    ...state,
    masu,
    currentMasu: state.currentMasu > 1 ? 1 : state.currentMasu,
  };
}

function parseState(raw: string | null): AxisOnboardingState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AxisOnboardingState> & { version?: number };
    if (!parsed || typeof parsed.sessionId !== "string") return null;
    const version = parsed.version as number | undefined;
    if (version !== 1 && version !== 2) return null;
    const base = emptyAxisState();
    const why = migrateWhy(parsed.why as Partial<AxisWhyStatement> | null);
    const merged: AxisOnboardingState = {
      ...base,
      ...parsed,
      version: 2,
      sessionId: parsed.sessionId,
      masu: { ...base.masu, ...(parsed.masu as AxisOnboardingState["masu"]) },
      stories: {
        "1": { ...base.stories["1"], ...(parsed.stories?.["1"] ?? {}) },
        "2": { ...base.stories["2"], ...(parsed.stories?.["2"] ?? {}) },
        "3": { ...base.stories["3"], ...(parsed.stories?.["3"] ?? {}) },
      },
      theme: { ...base.theme, ...(parsed.theme ?? {}) },
      beneficiaries: parsed.beneficiaries ?? base.beneficiaries,
      board: migrateBoard(parsed, why),
      root: normalizeRoot(parsed.root as Partial<RootCanvasState> | undefined),
      why,
      whyReview: parsed.whyReview ?? null,
      whyArchive: Array.isArray(parsed.whyArchive) ? parsed.whyArchive : [],
      whyNotifyTomorrow: Boolean(parsed.whyNotifyTomorrow),
      rebuildRequestedAt: parsed.rebuildRequestedAt ?? null,
      researchMethods: Array.isArray(parsed.researchMethods) ? parsed.researchMethods : [],
      researchRecords: Array.isArray(parsed.researchRecords) ? parsed.researchRecords : [],
      researchSources: Array.isArray(parsed.researchSources) ? parsed.researchSources : [],
      painPoints: Array.isArray(parsed.painPoints) ? parsed.painPoints : [],
      whatCandidates: Array.isArray(parsed.whatCandidates) ? parsed.whatCandidates : [],
      whatRejectRounds: typeof parsed.whatRejectRounds === "number" ? parsed.whatRejectRounds : 0,
    };
    return settleRootOnly(applyLockGate(merged));
  } catch {
    return null;
  }
}

/** 軸づくりは根っこの一文だけ。途中の情報収集以降や、確定後の次マスには戻さない。 */
export function settleRootOnly(state: AxisOnboardingState): AxisOnboardingState {
  const confirmed = state.why?.status === "confirmed";
  if (confirmed) {
    const cleared = state.masu[1].status === "cleared";
    return {
      ...state,
      overviewSeen: true,
      currentMasu: 1,
      clearingMasu: null,
      phase: state.phase === "paused" ? "paused" : cleared ? "complete" : "in_progress",
      completedAt: cleared ? (state.completedAt ?? state.masu[1].clearedAt ?? state.why?.confirmedAt ?? null) : null,
      masu: {
        ...state.masu,
        1: {
          ...state.masu[1],
          stepId: "sealed",
          status: cleared ? "cleared" : "in_progress",
        },
      },
    };
  }
  const step = state.masu[1].stepId;
  const rootStep = isRootScreen(step) && step !== "sealed" ? step : "future";
  return {
    ...state,
    currentMasu: 1,
    clearingMasu: null,
    completedAt: null,
    phase: state.phase === "paused" ? "paused" : "in_progress",
    masu: {
      ...state.masu,
      1: {
        ...state.masu[1],
        stepId: rootStep,
        status: state.masu[1].status === "cleared" ? "in_progress" : state.masu[1].status,
        clearedAt: state.masu[1].status === "cleared" ? null : state.masu[1].clearedAt,
      },
    },
  };
}

export function finishRoot(state: AxisOnboardingState, markLabel: string): AxisOnboardingState {
  if (state.why?.status !== "confirmed") return state;
  const now = new Date().toISOString();
  return settleRootOnly({
    ...state,
    masu: {
      ...state.masu,
      1: {
        ...state.masu[1],
        status: "cleared",
        stepId: "sealed",
        clearedAt: state.masu[1].clearedAt ?? now,
        markLabel,
      },
    },
    phase: "complete",
    completedAt: state.completedAt ?? now,
    clearingMasu: null,
    currentMasu: 1,
  });
}

export function loadAxisState(ownerId?: string | null): AxisOnboardingState {
  if (typeof window === "undefined") return emptyAxisState();
  return parseState(window.localStorage.getItem(axisStorageKey(ownerId))) ?? emptyAxisState();
}

export function loadBestAxisState(ownerId?: string | null): AxisOnboardingState {
  if (typeof window === "undefined") return emptyAxisState();
  const candidates: AxisOnboardingState[] = [];
  if (ownerId) candidates.push(loadAxisState(ownerId));
  candidates.push(loadAxisState(null));
  const progressed = candidates.find(
    (s) =>
      s.overviewSeen ||
      s.why?.confirmedAt ||
      s.why?.status === "pending" ||
      s.masu[1].status === "cleared" ||
      s.phase === "paused" ||
      s.beneficiaries.optionIds.length > 0 ||
      s.board.scene1.wordIds.length > 0 ||
      rootAnswersStarted(s.root),
  );
  return progressed ?? candidates[0] ?? emptyAxisState();
}

export function saveAxisState(state: AxisOnboardingState, ownerId?: string | null): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(axisStorageKey(ownerId), JSON.stringify(state));
  if (ownerId) {
    window.localStorage.setItem(axisStorageKey(null), JSON.stringify(state));
  }
}

export function formatAxisLine(contribution: string, impact: string): string {
  const a = contribution.trim();
  const b = impact.trim();
  if (!a && !b) return "";
  return `${a || "……"}ことで、${b || "……"}になってほしい`;
}

/** 確定済みの一文。旧データは contribution / impact から組み立てる */
export function statementLine(why: AxisWhyStatement | null | undefined): string {
  if (!why) return "";
  const text = why.text?.trim() ?? "";
  if (text) return text;
  if (!why.impact.trim()) return why.contribution.trim();
  return formatAxisLine(why.contribution, why.impact);
}

/** マス②〜④の固定表示は、確定済みの本文だけを返す */
export function axisLineOf(state: AxisOnboardingState): string {
  if (!state.why || state.why.status !== "confirmed") return "";
  return statementLine(state.why);
}

/** 軸の一文が確定し、封まで終わっている。アプリ利用の前提。 */
export function isAxisReady(state: AxisOnboardingState): boolean {
  const settled = settleRootOnly(state);
  return (
    settled.why?.status === "confirmed" &&
    settled.masu[1].status === "cleared" &&
    Boolean(statementLine(settled.why))
  );
}

export function decidedAxisLine(ownerId?: string | null): string {
  const state = loadBestAxisState(ownerId);
  if (state.why?.status !== "confirmed") return "";
  return statementLine(state.why);
}

/** 別端末などでプロフィールに残った一文から、確定済みの軸を復元する */
export function restoreDecidedAxis(line: string, ownerId?: string | null): AxisOnboardingState {
  const text = line.trim();
  let state = emptyAxisState();
  state = confirmRoot(state, { text, nickname: "" });
  state = finishRoot(state, text.slice(0, 10));
  saveAxisState(state, ownerId);
  return state;
}

export function emptyWhyDraft(): AxisWhyStatement {
  return {
    contribution: "",
    impact: "",
    who: "",
    avoid: "",
    text: "",
    nickname: "",
    status: "draft",
    isDraft: true,
    pendingFrom: null,
    confirmedAt: null,
    version: 0,
    history: [],
    rereadAt: null,
    rereadResponse: null,
    rereadNote: "",
  };
}

export function saveWhyDraft(state: AxisOnboardingState, fields: AxisWhyFields): AxisOnboardingState {
  if (state.why?.status === "confirmed") return state;
  const now = new Date().toISOString();
  return {
    ...state,
    board: {
      ...state.board,
      draft: { ...fields, updatedAt: now },
      overlapPrompt: false,
    },
    why: {
      ...(state.why ?? emptyWhyDraft()),
      ...fields,
      status: state.why?.status === "pending" ? "pending" : "draft",
      isDraft: true,
      history: [],
    },
  };
}

export function setWhyPending(
  state: AxisOnboardingState,
  fields: AxisWhyFields,
  notify: boolean,
): AxisOnboardingState {
  if (state.why?.status === "confirmed") return state;
  const now = new Date().toISOString();
  return {
    ...state,
    whyNotifyTomorrow: notify,
    board: { ...state.board, draft: { ...fields, updatedAt: now } },
    why: {
      ...(state.why ?? emptyWhyDraft()),
      ...fields,
      status: "pending",
      isDraft: true,
      pendingFrom: state.why?.pendingFrom ?? now,
      confirmedAt: null,
      history: [],
    },
  };
}

export function confirmRoot(
  state: AxisOnboardingState,
  input: { text: string; nickname: string },
): AxisOnboardingState {
  const text = input.text.trim();
  const nickname = input.nickname.trim();
  const gate = rejectConfirmedWhyMutation(state, statementFields(text));
  if (!gate.ok && state.why) return state;
  const now = new Date();
  const base = state.why ?? emptyWhyDraft();
  return {
    ...state,
    root: {
      ...state.root,
      draftText: text,
      nickname,
      updatedAt: now.toISOString(),
    },
    why: {
      ...base,
      contribution: text,
      impact: "",
      who: "",
      avoid: "",
      text,
      nickname,
      status: "confirmed",
      isDraft: false,
      pendingFrom: null,
      confirmedAt: now.toISOString(),
      version: base.version + 1,
      history: [],
      rereadAt: null,
      rereadResponse: null,
      rereadNote: "",
    },
    masu: {
      ...state.masu,
      1: { ...state.masu[1], stepId: "sealed", status: "in_progress" },
    },
  };
}

export function confirmWhy(
  state: AxisOnboardingState,
  fields: AxisWhyFields,
): AxisOnboardingState {
  const gate = rejectConfirmedWhyMutation(state, fields);
  if (!gate.ok && state.why) return state;
  const now = new Date();
  const reread = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const base = state.why ?? emptyWhyDraft();
  return {
    ...state,
    board: {
      ...state.board,
      draft: { ...fields, updatedAt: now.toISOString() },
      overlapPrompt: false,
    },
    why: {
      ...base,
      ...fields,
      status: "confirmed",
      isDraft: false,
      pendingFrom: null,
      confirmedAt: now.toISOString(),
      version: base.version + 1,
      history: [],
      rereadAt: reread.toISOString(),
      rereadResponse: null,
      rereadNote: "",
    },
  };
}

export function tryUpdateConfirmedWhy(
  state: AxisOnboardingState,
  fields: AxisWhyFields,
): { state: AxisOnboardingState; rejected: boolean } {
  const gate = rejectConfirmedWhyMutation(state, fields);
  if (!gate.ok) return { state, rejected: true };
  if (state.why?.status === "confirmed") return { state, rejected: false };
  return { state: saveWhyDraft(state, fields), rejected: false };
}

export function recordWhyReview(
  state: AxisOnboardingState,
  answer: "yes" | "different",
  note: string,
): AxisOnboardingState {
  if (!state.why || state.why.status !== "confirmed") return state;
  const review: WhyReview = {
    checkedAt: new Date().toISOString(),
    answer,
    note: answer === "different" ? note.trim() : "",
  };
  return {
    ...state,
    whyReview: review,
    why: {
      ...state.why,
      rereadResponse: answer,
      rereadNote: review.note,
    },
  };
}

export function archiveAndResetWhy(state: AxisOnboardingState): AxisOnboardingState {
  if (!state.why || state.why.status !== "confirmed") return state;
  const archived: WhyArchiveEntry = {
    whyId: `${state.sessionId}:${state.why.version}`,
    text: statementLine(state.why),
    contribution: state.why.contribution,
    impact: state.why.impact,
    who: state.why.who,
    avoid: state.why.avoid,
    confirmedAt: state.why.confirmedAt ?? new Date().toISOString(),
    archivedAt: new Date().toISOString(),
  };
  return {
    ...state,
    whyArchive: [...state.whyArchive, archived],
    why: null,
    whyReview: null,
    rebuildRequestedAt: new Date().toISOString(),
    board: emptyBoard(),
    root: emptyRoot(),
    beneficiaries: { optionIds: [], otherText: "" },
    theme: { contributionWordId: null, changeWordId: null, fellBack: false },
    currentMasu: 1,
    clearingMasu: null,
    completedAt: null,
    phase: "in_progress",
    overviewSeen: true,
    masu: {
      ...state.masu,
      1: { status: "available", stepId: "future", clearedAt: null, markLabel: null },
      2: { ...state.masu[2], status: "locked" },
      3: { ...state.masu[3], status: "locked" },
      4: { ...state.masu[4], status: "locked" },
    },
  };
}

export function clearMasu(
  state: AxisOnboardingState,
  masuId: AxisMasuId,
  markLabel: string,
): AxisOnboardingState {
  if (masuId > 1 && state.why?.status !== "confirmed") return state;
  const nextMasu = Math.min(4, (masuId + 1) as AxisMasuId) as AxisMasuId;
  const masu = { ...state.masu };
  masu[masuId] = {
    ...masu[masuId],
    status: "cleared",
    clearedAt: new Date().toISOString(),
    markLabel,
  };
  if (masuId < 4) {
    masu[nextMasu] = {
      ...masu[nextMasu],
      status: masu[nextMasu].status === "locked" ? "available" : masu[nextMasu].status,
    };
  }
  const allCleared = [1, 2, 3, 4].every((id) => masu[id as AxisMasuId].status === "cleared");
  return {
    ...state,
    masu,
    clearingMasu: masuId,
    currentMasu: allCleared ? 4 : nextMasu,
    phase: allCleared ? "complete" : state.phase,
    completedAt: allCleared ? new Date().toISOString() : state.completedAt,
  };
}

export function hasIncompleteAxis(state: AxisOnboardingState): boolean {
  if (state.why?.status === "confirmed" && state.masu[1].status === "cleared") return false;
  if (state.phase === "complete" && state.masu[1].status === "cleared") return false;
  if (
    !state.overviewSeen &&
    state.currentMasu === 1 &&
    state.beneficiaries.optionIds.length === 0 &&
    !state.why &&
    !rootAnswersStarted(state.root)
  ) {
    return false;
  }
  return (
    state.phase === "paused" ||
    state.overviewSeen ||
    Boolean(state.why?.confirmedAt) ||
    state.why?.status === "pending" ||
    state.beneficiaries.optionIds.length > 0 ||
    state.board.scene1.wordIds.length > 0 ||
    rootAnswersStarted(state.root)
  );
}

export function hasStartedAxis(state: AxisOnboardingState): boolean {
  return state.overviewSeen || hasIncompleteAxis(state) || Boolean(state.why?.confirmedAt);
}
