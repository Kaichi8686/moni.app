import type {
  AxisMasuId,
  AxisOnboardingState,
  AxisStoryId,
  AxisStoryRecord,
  AxisWhyFields,
  AxisWhyStatement,
} from "@/lib/axis-onboarding/types";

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
    version: 1,
    sessionId: crypto.randomUUID(),
    startedAt: new Date().toISOString(),
    completedAt: null,
    overviewSeen: false,
    currentMasu: 1,
    clearingMasu: null,
    masu: {
      1: emptyMasu("intro", "available"),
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
    why: null,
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

function parseState(raw: string | null): AxisOnboardingState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AxisOnboardingState>;
    if (!parsed || parsed.version !== 1 || typeof parsed.sessionId !== "string") return null;
    const base = emptyAxisState();
    return {
      ...base,
      ...parsed,
      version: 1,
      sessionId: parsed.sessionId,
      masu: { ...base.masu, ...(parsed.masu as AxisOnboardingState["masu"]) },
      stories: {
        "1": { ...base.stories["1"], ...(parsed.stories?.["1"] ?? {}) },
        "2": { ...base.stories["2"], ...(parsed.stories?.["2"] ?? {}) },
        "3": { ...base.stories["3"], ...(parsed.stories?.["3"] ?? {}) },
      },
      theme: { ...base.theme, ...(parsed.theme ?? {}) },
      beneficiaries: parsed.beneficiaries ?? base.beneficiaries,
      researchMethods: Array.isArray(parsed.researchMethods) ? parsed.researchMethods : [],
      researchRecords: Array.isArray(parsed.researchRecords) ? parsed.researchRecords : [],
      researchSources: Array.isArray(parsed.researchSources) ? parsed.researchSources : [],
      painPoints: Array.isArray(parsed.painPoints) ? parsed.painPoints : [],
      whatCandidates: Array.isArray(parsed.whatCandidates) ? parsed.whatCandidates : [],
      whatRejectRounds: typeof parsed.whatRejectRounds === "number" ? parsed.whatRejectRounds : 0,
    };
  } catch {
    return null;
  }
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
      s.masu[1].status === "cleared" ||
      s.phase === "paused",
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

export function axisLineOf(state: AxisOnboardingState): string {
  if (!state.why) return "";
  return formatAxisLine(state.why.contribution, state.why.impact);
}

export function emptyWhyDraft(): AxisWhyStatement {
  return {
    contribution: "",
    impact: "",
    who: "",
    avoid: "",
    isDraft: true,
    confirmedAt: null,
    version: 0,
    history: [],
    rereadAt: null,
    rereadResponse: null,
  };
}

export function confirmWhy(
  state: AxisOnboardingState,
  fields: AxisWhyFields,
  isDraft: boolean,
  previous?: AxisWhyFields | null,
): AxisOnboardingState {
  const now = new Date();
  const reread = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const base = state.why ?? emptyWhyDraft();
  let history = base.history;
  if (previous && base.confirmedAt) {
    const keys: Array<keyof AxisWhyFields> = ["contribution", "impact", "who", "avoid"];
    const extra = keys
      .filter((k) => previous[k] !== fields[k])
      .map((k) => ({
        id: crypto.randomUUID(),
        field: k,
        before: previous[k],
        after: fields[k],
        changedAt: now.toISOString(),
      }));
    if (extra.length) history = [...history, ...extra];
  }
  return {
    ...state,
    why: {
      ...base,
      ...fields,
      isDraft,
      confirmedAt: now.toISOString(),
      version: base.version + 1,
      history,
      rereadAt: reread.toISOString(),
      rereadResponse: null,
    },
  };
}

export function clearMasu(
  state: AxisOnboardingState,
  masuId: AxisMasuId,
  markLabel: string,
): AxisOnboardingState {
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
  if (state.phase === "complete" && [1, 2, 3, 4].every((id) => state.masu[id as AxisMasuId].status === "cleared")) {
    return false;
  }
  if (!state.overviewSeen && state.currentMasu === 1 && state.masu[1].stepId === "intro") {
    return false;
  }
  return (
    state.phase === "paused" ||
    state.overviewSeen ||
    state.masu[1].status === "cleared" ||
    Boolean(state.why?.confirmedAt) ||
    state.beneficiaries.optionIds.length > 0
  );
}

export function hasStartedAxis(state: AxisOnboardingState): boolean {
  return state.overviewSeen || hasIncompleteAxis(state) || Boolean(state.why?.confirmedAt);
}
