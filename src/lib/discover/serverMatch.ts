/**
 * 「探す」で新着の上限より古い人・プロジェクトも拾うための、Supabase の .or() フィルタ作り。
 * PostgREST の or 構文を壊す文字（, ( ) " \）と LIKE のワイルドカードは取り除く。
 */

import type { SimilarityTags } from "@/lib/discover/recommendFriends";
import { searchTermsForTag } from "@/lib/discover/recommendProjects";
import { INTEREST_FIELD_PRESETS } from "@/lib/profile/interestFields";
import type { LocaleLabel } from "@/lib/profile/skillsTraits";
import { SKILL_PRESETS } from "@/lib/profile/skillsTraits";
import { SOCIAL_ISSUE_PRESETS } from "@/lib/profile/socialIssues";

/** フィルタに安全に入れられる形にする。空になったら null */
export function sanitizeFilterTerm(raw: string): string | null {
  const s = raw.replace(/[%_*,()"\\]/g, " ").replace(/\s+/g, " ").trim();
  return s ? s : null;
}

/** fields のどれかに terms のどれかを含む（ilike）。条件が無ければ null */
export function ilikeOrFilter(fields: string[], terms: string[]): string | null {
  const safe = [...new Set(terms.map(sanitizeFilterTerm).filter((t): t is string => Boolean(t)))];
  if (safe.length === 0 || fields.length === 0) return null;
  return safe.flatMap((t) => fields.map((f) => `${f}.ilike.%${t}%`)).join(",");
}

/** プリセットなら日英どちらで保存されていても当たるよう、両方の表記を返す */
function storedVariants(tag: string, presets: LocaleLabel[]): string[] {
  const t = tag.trim();
  const hit = presets.find((p) => p.ja === t || p.en === t);
  return hit ? [hit.ja, hit.en] : [t];
}

/** jsonb 配列の列について「index 0..max-1 のどれかが値と一致」の条件 */
function jsonbArrayHasAny(column: string, values: string[], maxLen: number): string[] {
  const out: string[] = [];
  for (const v of values) {
    const safe = sanitizeFilterTerm(v);
    if (!safe || safe !== v.trim()) continue;
    for (let i = 0; i < maxLen; i++) out.push(`${column}->>${i}.eq.${safe}`);
  }
  return out;
}

/**
 * profiles 用: 自分と興味分野か社会課題が1つでも重なる人（どちらも最大3件の jsonb 配列）。
 * 該当条件が無ければ null。
 */
export function profilesOverlapOrFilter(me: SimilarityTags): string | null {
  const conds = [
    ...jsonbArrayHasAny(
      "interest_fields",
      me.interestFields.flatMap((t) => storedVariants(t, INTEREST_FIELD_PRESETS)),
      3,
    ),
    ...jsonbArrayHasAny(
      "social_issues",
      me.socialIssues.flatMap((t) => storedVariants(t, SOCIAL_ISSUE_PRESETS)),
      3,
    ),
  ];
  return conds.length > 0 ? conds.join(",") : null;
}

/** 一度に投げる問い合わせを増やしすぎないための上限 */
const MAX_SKILL_QUERIES = 6;

/**
 * プロジェクト・募集用: タグ1つにつき1本の .or() フィルタ（URL が長くなりすぎないよう分ける）。
 * スキルは「求める人材」の列、興味分野・社会課題は「内容」の列から探す。
 */
export function projectTagOrFilters(
  me: SimilarityTags,
  columns: { wanted: string[]; topic: string[] },
): string[] {
  const filters: string[] = [];
  for (const tag of me.interestFields) {
    const f = ilikeOrFilter(columns.topic, searchTermsForTag(tag, INTEREST_FIELD_PRESETS));
    if (f) filters.push(f);
  }
  for (const tag of me.socialIssues) {
    const f = ilikeOrFilter(columns.topic, searchTermsForTag(tag, SOCIAL_ISSUE_PRESETS));
    if (f) filters.push(f);
  }
  for (const tag of me.skills.slice(0, MAX_SKILL_QUERIES)) {
    const f = ilikeOrFilter(columns.wanted, searchTermsForTag(tag, SKILL_PRESETS));
    if (f) filters.push(f);
  }
  return filters;
}

/** id で重複を除いて連結（先に来たものを残す） */
export function mergeById<T extends { id: string }>(...lists: T[][]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const list of lists) {
    for (const item of list) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}
