import { SHAPE_STRENGTH_OPTIONS } from "@/lib/shape/options";
import { CONTRIBUTION_WORDS } from "@/lib/why/words";
import { STORY_ACTION_OPTIONS, optionTag } from "@/lib/why/stories";
import type { WhyPersistedState } from "@/lib/why/types";
import type { WhyOption } from "@/lib/why/types";

/** Cで選んだ貢献語を先頭に、残りを追加候補に */
export function strengthOptionsFromWhy(why: WhyPersistedState): {
  prior: WhyOption[];
  extra: WhyOption[];
} {
  const prior: WhyOption[] = [];
  const seen = new Set<string>();

  const pushWord = (wordId: string | null | undefined) => {
    if (!wordId) return;
    const word = CONTRIBUTION_WORDS.find((w) => w.id === wordId);
    if (!word || seen.has(word.id)) return;
    seen.add(word.id);
    prior.push({ id: word.id, label: word.label });
  };

  pushWord(why.theme?.contributionWordId);
  for (const id of ["1", "2"] as const) {
    const story = why.stories?.[id];
    if (!story || story.skipped) continue;
    pushWord(optionTag(STORY_ACTION_OPTIONS, story.primaryOptionId));
  }

  const extra = SHAPE_STRENGTH_OPTIONS.filter((o) => !seen.has(o.id) && !seen.has(o.label)).map(
    (o) => {
      // 固定リストの id を貢献語 id に寄せる
      const mapped =
        CONTRIBUTION_WORDS.find((w) => w.label === o.label)?.id ??
        (o.id === "organize" ? "arrange" : o.id === "tell" ? "convey" : o.id);
      return { id: mapped, label: o.label };
    },
  ).filter((o) => !seen.has(o.id));

  return { prior, extra };
}

export function strengthLabels(
  selectedIds: string[],
  why: WhyPersistedState,
): string[] {
  const { prior, extra } = strengthOptionsFromWhy(why);
  const all = [...prior, ...extra];
  return selectedIds
    .map((id) => all.find((o) => o.id === id)?.label ?? CONTRIBUTION_WORDS.find((w) => w.id === id)?.label ?? id)
    .filter(Boolean);
}
