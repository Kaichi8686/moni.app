import {
  STORY_ACTION_OPTIONS,
  STORY_FORGIVE_OPTIONS,
  STORY_OUTCOME_OPTIONS,
  STORY_WANT_OPTIONS,
  optionTag,
} from "@/lib/why/stories";
import type { AxisOnboardingState } from "@/lib/axis-onboarding/types";
import { CHANGE_BY_ID, CONTRIBUTION_BY_ID, type WordKind } from "@/lib/why/words";

export type ThemeCount = {
  kind: WordKind;
  wordId: string;
  label: string;
  sources: string[];
  count: number;
};

function pushTag(
  map: Map<string, ThemeCount>,
  kind: WordKind,
  wordId: string | null,
  source: string,
) {
  if (!wordId) return;
  const label =
    kind === "contribution"
      ? CONTRIBUTION_BY_ID[wordId]?.label
      : CHANGE_BY_ID[wordId]?.label;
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

/** 貢献語: 物語1・物語2 */
export function contributionTags(state: AxisOnboardingState): ThemeCount[] {
  const map = new Map<string, ThemeCount>();
  const s1 = state.stories["1"];
  const s2 = state.stories["2"];
  if (s1 && !s1.skipped) {
    pushTag(map, "contribution", optionTag(STORY_ACTION_OPTIONS, s1.primaryOptionId), "story1");
  }
  if (s2 && !s2.skipped) {
    pushTag(map, "contribution", optionTag(STORY_ACTION_OPTIONS, s2.primaryOptionId), "story2");
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ja"));
}

/** 変化語: 物語2・物語3 */
export function changeTags(state: AxisOnboardingState): ThemeCount[] {
  const map = new Map<string, ThemeCount>();
  const s2 = state.stories["2"];
  const s3 = state.stories["3"];
  if (s2 && !s2.skipped) {
    pushTag(map, "change", optionTag(STORY_OUTCOME_OPTIONS, s2.secondaryOptionId), "story2");
  }
  if (s3 && !s3.skipped) {
    pushTag(map, "change", optionTag(STORY_WANT_OPTIONS, s3.secondaryOptionId), "story3");
    // 許せなかったことの逆側タグも素材として数える（同一ソース内で重複加算しない）
    pushTag(map, "change", optionTag(STORY_FORGIVE_OPTIONS, s3.primaryOptionId), "story3");
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ja"));
}

export function overlappingWords(counts: ThemeCount[]): ThemeCount[] {
  return counts.filter((c) => c.count >= 2);
}

/** 物語2終了時点の途中手応え用 */
export function midOverlapAfterStory2(state: AxisOnboardingState): ThemeCount | null {
  const map = new Map<string, ThemeCount>();
  const s1 = state.stories["1"];
  const s2 = state.stories["2"];
  if (s1 && !s1.skipped) {
    pushTag(map, "contribution", optionTag(STORY_ACTION_OPTIONS, s1.primaryOptionId), "story1");
  }
  if (s2 && !s2.skipped) {
    pushTag(map, "contribution", optionTag(STORY_ACTION_OPTIONS, s2.primaryOptionId), "story2");
    pushTag(map, "change", optionTag(STORY_OUTCOME_OPTIONS, s2.secondaryOptionId), "story2");
  }
  if (s1 && !s1.skipped) {
    pushTag(map, "change", optionTag(STORY_OUTCOME_OPTIONS, s1.secondaryOptionId), "story1");
  }
  const overlap = [...map.values()].filter((c) => c.count >= 2);
  return overlap[0] ?? null;
}
