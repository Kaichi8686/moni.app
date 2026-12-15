/** 「探す」のおすすめに使う、自分のプロフィールのタグ読み込みと理由ラベル */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { SimilarityReasonKind, SimilarityTags } from "@/lib/discover/recommendFriends";
import { interestFieldLabel, parseInterestFields } from "@/lib/profile/interestFields";
import { displayTagLabel, parseStringTagArray, SKILL_PRESETS, TRAIT_PRESETS } from "@/lib/profile/skillsTraits";
import { parseSocialIssues, socialIssueLabel } from "@/lib/profile/socialIssues";

export const EMPTY_SIMILARITY_TAGS: SimilarityTags = { interestFields: [], socialIssues: [], skills: [], traits: [] };

/** 列が未作成の環境でも動くよう、多い順に試す */
const MY_TAG_SELECTS = ["interest_fields,social_issues,skills,traits", "interest_fields,skills,traits", "skills,traits"];

export async function fetchMySimilarityTags(
  client: SupabaseClient,
  userId: string,
  signal?: AbortSignal,
): Promise<SimilarityTags> {
  for (const sel of MY_TAG_SELECTS) {
    let q = client.from("profiles").select(sel).eq("id", userId);
    if (signal) q = q.abortSignal(signal);
    const { data, error } = await q.maybeSingle();
    if (error || !data) continue;
    const row = data as unknown as Record<string, unknown>;
    return {
      interestFields: parseInterestFields(row.interest_fields),
      socialIssues: parseSocialIssues(row.social_issues),
      skills: parseStringTagArray(row.skills),
      traits: parseStringTagArray(row.traits),
    };
  }
  return EMPTY_SIMILARITY_TAGS;
}

function tagLabel(kind: SimilarityReasonKind, tag: string, locale: "ja" | "en"): string {
  if (kind === "interest") return interestFieldLabel(tag, locale);
  if (kind === "social") return socialIssueLabel(tag, locale);
  if (kind === "skill") return displayTagLabel(tag, SKILL_PRESETS, locale);
  return displayTagLabel(tag, TRAIT_PRESETS, locale);
}

/**
 * カードに出すおすすめ理由。
 * - people: 「音楽・起業が共通」
 * - project: スキルなら「デザインを募集」、興味・社会課題なら「音楽に関連」
 */
export function similarityReasonLabel(
  kind: SimilarityReasonKind | null | undefined,
  tags: string[] | undefined,
  locale: "ja" | "en",
  target: "people" | "project",
): string | null {
  if (!kind || !tags?.length) return null;
  const joined = tags
    .slice(0, 2)
    .map((t) => tagLabel(kind, t, locale))
    .join(locale === "ja" ? "・" : ", ");
  if (target === "people") return locale === "ja" ? `${joined}が共通` : `Both into ${joined}`;
  if (kind === "skill") return locale === "ja" ? `${joined}を募集` : `Looking for ${joined}`;
  return locale === "ja" ? `${joined}に関連` : `Related to ${joined}`;
}
