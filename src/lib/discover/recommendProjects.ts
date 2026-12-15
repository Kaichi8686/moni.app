/**
 * 「探す > プロジェクト / 募集」のおすすめ: 自分の興味に近い順に並べる。
 * プロジェクト側は自由入力の文章しか無いので、自分のタグをキーワードとして本文から探す。
 */

import { INTEREST_FIELD_PRESETS } from "@/lib/profile/interestFields";
import type { LocaleLabel } from "@/lib/profile/skillsTraits";
import { SKILL_PRESETS } from "@/lib/profile/skillsTraits";
import { SOCIAL_ISSUE_PRESETS } from "@/lib/profile/socialIssues";
import type { SimilarityReasonKind, SimilarityResult, SimilarityTags } from "@/lib/discover/recommendFriends";

export type ProjectMatchText = {
  /** 求めている人・スキル（recruitment_target / 募集の skill_name など） */
  wanted: string;
  /** 何をするプロジェクトか（名前・説明・カテゴリ・タグ・募集本文など） */
  topic: string;
};

export const PROJECT_MATCH_WEIGHTS = {
  /** 自分のスキルを求めている */
  skillWanted: 3,
  /** 興味分野に関係する */
  interest: 2,
  /** 関心のある社会課題に関係する */
  social: 2,
} as const;

/** プロジェクトの系統を本文に足して、興味・スキルと結びつけやすくする */
export function businessTypeKeywords(bt: string | null | undefined): string {
  if (bt === "maker") return "ものづくり ハードウェア";
  if (bt === "software") return "アプリ ソフトウェア プログラミング";
  if (bt === "social") return "社会 地域";
  return "";
}

/**
 * タグを探すための語に分ける。プリセットなら日英両方と、「・」「&」で区切った部分語も使う。
 * 例: "AI・機械学習" → ["AI・機械学習", "AI & machine learning", "AI", "機械学習", "machine learning"]
 */
export function searchTermsForTag(tag: string, presets: LocaleLabel[]): string[] {
  const t = tag.trim();
  if (!t) return [];
  const hit = presets.find((p) => p.ja === t || p.en === t);
  const bases = hit ? [hit.ja, hit.en] : [t];
  const out = new Set<string>();
  for (const base of bases) {
    out.add(base);
    for (const part of base.split(/\s*[・&/、,]\s*|\s+and\s+/)) {
      const p = part.trim();
      if (p.length >= 2) out.add(p);
    }
  }
  return [...out];
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** 英数字の語は単語単位で（"AI" が "maintain" に当たらないように）、日本語は部分一致で探す */
export function textHasTerm(text: string, term: string): boolean {
  if (!term) return false;
  if (/^[\x20-\x7e]+$/.test(term)) {
    return new RegExp(`(^|[^a-z0-9])${escapeRegExp(term.toLowerCase())}($|[^a-z0-9])`).test(text.toLowerCase());
  }
  return text.includes(term);
}

function matchedTags(tags: string[], presets: LocaleLabel[], text: string): string[] {
  if (!text.trim()) return [];
  return tags.filter((tag) => searchTermsForTag(tag, presets).some((term) => textHasTerm(text, term)));
}

export function scoreProjectMatch(me: SimilarityTags, project: ProjectMatchText): SimilarityResult {
  const groups: Array<[SimilarityReasonKind, string[], number]> = [
    ["skill", matchedTags(me.skills, SKILL_PRESETS, project.wanted), PROJECT_MATCH_WEIGHTS.skillWanted],
    ["interest", matchedTags(me.interestFields, INTEREST_FIELD_PRESETS, project.topic), PROJECT_MATCH_WEIGHTS.interest],
    ["social", matchedTags(me.socialIssues, SOCIAL_ISSUE_PRESETS, project.topic), PROJECT_MATCH_WEIGHTS.social],
  ];
  let score = 0;
  let reasonKind: SimilarityReasonKind | null = null;
  let reasonTags: string[] = [];
  for (const [kind, shared, weight] of groups) {
    score += shared.length * weight;
    if (!reasonKind && shared.length > 0) {
      reasonKind = kind;
      reasonTags = shared;
    }
  }
  return { score, reasonKind, reasonTags };
}
