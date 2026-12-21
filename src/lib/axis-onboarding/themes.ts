import { FORGIVE_OPTIONS } from "@/lib/axis-onboarding/boardData";
import type { AxisOnboardingState } from "@/lib/axis-onboarding/types";
import { CHANGE_BY_ID, CONTRIBUTION_BY_ID, type WordKind } from "@/lib/why/words";
import { CHANGE_OPTIONS } from "@/lib/axis-onboarding/boardData";

export type ThemeCount = {
  kind: WordKind;
  wordId: string;
  label: string;
  sources: string[];
  count: number;
};

function changeDisplay(wordId: string): string {
  return CHANGE_OPTIONS.find((o) => o.id === wordId)?.label ?? CHANGE_BY_ID[wordId]?.label ?? wordId;
}

function pushTag(
  map: Map<string, ThemeCount>,
  kind: WordKind,
  wordId: string | null | undefined,
  source: string,
) {
  if (!wordId) return;
  const label =
    kind === "contribution" ? CONTRIBUTION_BY_ID[wordId]?.label : changeDisplay(wordId);
  if (!label) return;
  const existing = map.get(wordId);
  if (existing) {
    if (!existing.sources.includes(source)) {
      existing.sources.push(source);
      existing.count = existing.sources.length;
    }
    return;
  }
  map.set(wordId, { kind, wordId, label, sources: [source], count: 1 });
}

function scene1Words(state: AxisOnboardingState, key: "scene1" | "extra"): string[] {
  const rec = key === "scene1" ? state.board.scene1 : state.board.extraScene;
  if (!rec || rec.skipped) return [];
  return rec.wordIds.filter(Boolean);
}

/** 貢献語: 枠2と枠3（追加場面があればそれも） */
export function contributionTags(state: AxisOnboardingState): ThemeCount[] {
  const map = new Map<string, ThemeCount>();
  for (const id of scene1Words(state, "scene1")) {
    pushTag(map, "contribution", id, "scene1");
  }
  pushTag(map, "contribution", state.board.scene2.contributionId, "scene2");
  for (const id of scene1Words(state, "extra")) {
    pushTag(map, "contribution", id, "extra");
  }
  // v1 移行直後で board が空のときだけ旧 story を数える
  if (map.size === 0) {
    const s1 = state.stories["1"];
    const s2 = state.stories["2"];
    if (s1?.primaryOptionId?.startsWith("act_")) {
      pushTag(map, "contribution", s1.primaryOptionId.replace("act_", ""), "story1");
    }
    if (s2?.primaryOptionId?.startsWith("act_")) {
      pushTag(map, "contribution", s2.primaryOptionId.replace("act_", ""), "story2");
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ja"));
}

/** 変化語: 枠3と枠4 */
export function changeTags(state: AxisOnboardingState): ThemeCount[] {
  const map = new Map<string, ThemeCount>();
  pushTag(map, "change", state.board.scene2.changeWordId, "scene2");
  const fg = FORGIVE_OPTIONS.find((o) => o.id === state.board.scene3.forgiveOptionId);
  pushTag(map, "change", fg?.changeWordId || state.board.scene3.changeWordId, "scene3");
  if (map.size === 0) {
    const s2 = state.stories["2"];
    const s3 = state.stories["3"];
    if (s2?.secondaryOptionId?.startsWith("out_")) {
      pushTag(map, "change", s2.secondaryOptionId.replace("out_", ""), "story2");
    }
    if (s3?.secondaryOptionId?.startsWith("want_")) {
      const tag = s3.secondaryOptionId === "want_time" ? "time_back" : s3.secondaryOptionId.replace("want_", "");
      pushTag(map, "change", tag, "story3");
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ja"));
}

export function overlappingWords(counts: ThemeCount[]): ThemeCount[] {
  return counts.filter((c) => c.count >= 2);
}

/** 互換: ボードでは枠2終了時点の途中表示は使わない */
export function midOverlapAfterStory2(state: AxisOnboardingState): ThemeCount | null {
  const map = new Map<string, ThemeCount>();
  for (const id of scene1Words(state, "scene1")) {
    pushTag(map, "contribution", id, "scene1");
  }
  pushTag(map, "contribution", state.board.scene2.contributionId, "scene2");
  const overlap = [...map.values()].filter((c) => c.count >= 2);
  return overlap[0] ?? null;
}

export function recountOverlap(state: AxisOnboardingState): AxisOnboardingState {
  const contrib = overlappingWords(contributionTags(state));
  const change = overlappingWords(changeTags(state));
  const contribPool = contrib.length ? contrib : contributionTags(state);
  const changePool = change.length ? change : changeTags(state);
  const nextContrib = contribPool.some((c) => c.wordId === state.theme.contributionWordId)
    ? state.theme.contributionWordId
    : null;
  const nextChange = changePool.some((c) => c.wordId === state.theme.changeWordId)
    ? state.theme.changeWordId
    : null;
  const hadDraft = Boolean(
    state.board.draft.contribution.trim() || state.board.draft.impact.trim(),
  );
  const overlapChanged =
    nextContrib !== state.theme.contributionWordId || nextChange !== state.theme.changeWordId;
  return {
    ...state,
    theme: {
      contributionWordId: nextContrib,
      changeWordId: nextChange,
      fellBack: contrib.length === 0 || change.length === 0,
    },
    board: {
      ...state.board,
      overlapPrompt: hadDraft && overlapChanged,
    },
  };
}
