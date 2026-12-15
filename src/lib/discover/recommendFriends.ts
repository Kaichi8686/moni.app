/** 「探す > 友達」のおすすめ: 興味が似ている順に並べる */

import { INTEREST_FIELD_PRESETS } from "@/lib/profile/interestFields";
import type { LocaleLabel } from "@/lib/profile/skillsTraits";
import { SKILL_PRESETS, TRAIT_PRESETS } from "@/lib/profile/skillsTraits";
import { SOCIAL_ISSUE_PRESETS } from "@/lib/profile/socialIssues";

export type SimilarityTags = {
  interestFields: string[];
  socialIssues: string[];
  skills: string[];
  traits: string[];
};

export type SimilarityReasonKind = "interest" | "social" | "skill" | "trait";

export type SimilarityResult = {
  score: number;
  /** 一番強い共通点（カードに出す理由） */
  reasonKind: SimilarityReasonKind | null;
  /** 共通タグ（保存値のまま。表示時にラベル化する） */
  reasonTags: string[];
};

export const SIMILARITY_WEIGHTS: Record<SimilarityReasonKind, number> = {
  interest: 3,
  social: 2,
  skill: 1,
  trait: 1,
};

/** 日本語/英語どちらで保存されていても同じタグとして比べる */
function canonicalKey(tag: string, presets: LocaleLabel[]): string {
  const t = tag.trim();
  const hit = presets.find((p) => p.ja === t || p.en === t);
  return (hit ? hit.ja : t).toLowerCase();
}

function sharedTags(mine: string[], theirs: string[], presets: LocaleLabel[]): string[] {
  const mineKeys = new Set(mine.map((t) => canonicalKey(t, presets)));
  const out: string[] = [];
  const seen = new Set<string>();
  for (const t of theirs) {
    const k = canonicalKey(t, presets);
    if (mineKeys.has(k) && !seen.has(k)) {
      seen.add(k);
      out.push(t);
    }
  }
  return out;
}

export function hasAnySimilarityTags(tags: SimilarityTags): boolean {
  return (
    tags.interestFields.length + tags.socialIssues.length + tags.skills.length + tags.traits.length > 0
  );
}

export function scoreSimilarity(me: SimilarityTags, other: SimilarityTags): SimilarityResult {
  const groups: Array<[SimilarityReasonKind, string[]]> = [
    ["interest", sharedTags(me.interestFields, other.interestFields, INTEREST_FIELD_PRESETS)],
    ["social", sharedTags(me.socialIssues, other.socialIssues, SOCIAL_ISSUE_PRESETS)],
    ["skill", sharedTags(me.skills, other.skills, SKILL_PRESETS)],
    ["trait", sharedTags(me.traits, other.traits, TRAIT_PRESETS)],
  ];
  let score = 0;
  let reasonKind: SimilarityReasonKind | null = null;
  let reasonTags: string[] = [];
  for (const [kind, shared] of groups) {
    score += shared.length * SIMILARITY_WEIGHTS[kind];
    if (!reasonKind && shared.length > 0) {
      reasonKind = kind;
      reasonTags = shared;
    }
  }
  return { score, reasonKind, reasonTags };
}

/**
 * 似ている順（同点は元の並び = 新着順）。点数 0 の人も後ろに残すので、
 * プロフィールが空でも従来どおり新着順で表示される。
 */
export function rankBySimilarity<T>(
  me: SimilarityTags,
  candidates: T[],
  tagsOf: (c: T) => SimilarityTags,
): Array<{ item: T; result: SimilarityResult }> {
  return candidates
    .map((item, index) => ({ item, index, result: scoreSimilarity(me, tagsOf(item)) }))
    .sort((a, b) => b.result.score - a.result.score || a.index - b.index)
    .map(({ item, result }) => ({ item, result }));
}
