import { Q4_OPTIONS, Q5_OPTIONS } from "@/lib/why/questions";
import type { WhyPersistedState } from "@/lib/why/types";
import type { WhyOption } from "@/lib/why/types";
import { SHAPE_STRENGTH_OPTIONS } from "@/lib/shape/options";

/** 問い4・5の選択を先頭に、固定リストを続ける（重複ラベルは1回） */
export function strengthOptionsFromWhy(why: WhyPersistedState): {
  prior: WhyOption[];
  extra: WhyOption[];
} {
  const prior: WhyOption[] = [];
  const seen = new Set<string>();

  const pushFrom = (ids: string[] | undefined, options: WhyOption[], prefix: string) => {
    for (const id of ids ?? []) {
      if (id === "unsure") continue;
      const opt = options.find((o) => o.id === id);
      if (!opt) continue;
      const key = opt.label;
      if (seen.has(key)) continue;
      seen.add(key);
      prior.push({ id: `${prefix}:${opt.id}`, label: opt.label });
    }
  };

  pushFrom(why.answers.q4?.selectedOptionIds, Q4_OPTIONS, "q4");
  pushFrom(why.answers.q5?.selectedOptionIds, Q5_OPTIONS, "q5");

  const extra = SHAPE_STRENGTH_OPTIONS.filter((o) => !seen.has(o.label));
  return { prior, extra };
}

export function strengthLabels(
  selectedIds: string[],
  why: WhyPersistedState,
): string[] {
  const { prior, extra } = strengthOptionsFromWhy(why);
  const all = [...prior, ...extra];
  return selectedIds
    .map((id) => all.find((o) => o.id === id)?.label ?? id)
    .filter(Boolean);
}
