import {
  D_MONEY_OPTIONS,
  D_PRAISE_OPTIONS,
} from "@/lib/why/questions";
import {
  STORY_ACTION_OPTIONS,
  STORY_OUTCOME_OPTIONS,
  STORY_WANT_OPTIONS,
  optionTag,
} from "@/lib/why/stories";
import type { StoryId, WhyPersistedState } from "@/lib/why/types";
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

/** 貢献語: 物語1・物語2・D(お金) の3ソース */
export function contributionTagsFromState(state: WhyPersistedState): ThemeCount[] {
  const map = new Map<string, ThemeCount>();
  const s1 = state.stories["1"];
  const s2 = state.stories["2"];
  if (s1 && !s1.skipped) {
    pushTag(map, "contribution", optionTag(STORY_ACTION_OPTIONS, s1.primaryOptionId), "story1");
  }
  if (s2 && !s2.skipped) {
    pushTag(map, "contribution", optionTag(STORY_ACTION_OPTIONS, s2.primaryOptionId), "story2");
  }
  const money = state.answers.d_money?.selectedOptionIds?.[0];
  if (money && money !== "unsure") {
    const tag = D_MONEY_OPTIONS.find((o) => o.id === money)?.tag || null;
    pushTag(map, "contribution", tag, "d_money");
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ja"));
}

/** 変化語: 物語2・物語3・D(一言) の3ソース */
export function changeTagsFromState(state: WhyPersistedState): ThemeCount[] {
  const map = new Map<string, ThemeCount>();
  const s2 = state.stories["2"];
  const s3 = state.stories["3"];
  if (s2 && !s2.skipped) {
    pushTag(map, "change", optionTag(STORY_OUTCOME_OPTIONS, s2.secondaryOptionId), "story2");
  }
  if (s3 && !s3.skipped) {
    pushTag(map, "change", optionTag(STORY_WANT_OPTIONS, s3.secondaryOptionId), "story3");
  }
  const praise = state.answers.d_praise?.selectedOptionIds?.[0];
  if (praise && praise !== "unsure") {
    const tag = D_PRAISE_OPTIONS.find((o) => o.id === praise)?.tag || null;
    pushTag(map, "change", tag, "d_praise");
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "ja"));
}

export function overlappingWords(counts: ThemeCount[]): ThemeCount[] {
  return counts.filter((c) => c.count >= 2);
}

/** 重なりなし時: 選ばれた回答の語を全部 */
export function allAnsweredWords(counts: ThemeCount[]): ThemeCount[] {
  return counts;
}

export function rememberedStoryCount(state: WhyPersistedState): number {
  const ids: StoryId[] = ["1", "2", "3"];
  return ids.filter((id) => {
    const s = state.stories[id];
    return s && !s.skipped && (s.primaryOptionId || s.secondaryOptionId);
  }).length;
}
