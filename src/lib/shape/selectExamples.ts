import { SHAPE_EXAMPLES } from "@/lib/shape/examples";
import type { ShapeExample, ShapeForm } from "@/lib/shape/types";

const FORM_ORDER: Array<Exclude<ShapeForm, "unknown">> = ["app", "object", "place", "system"];

export type SelectExamplesOptions = {
  audienceIds: string[];
  domainIds: string[];
  /** 本番相当: dummy を除外 */
  production?: boolean;
  /** 返す件数（既定 4、最低でも 3 を目指す） */
  count?: number;
};

/** 実行時に選べる事例（本番では dummy 除外） */
export function selectableExamples(production?: boolean): ShapeExample[] {
  const prod =
    production ??
    (typeof process !== "undefined" &&
      process.env.NODE_ENV === "production" &&
      process.env.NEXT_PUBLIC_SHAPE_ALLOW_DUMMY !== "1");
  if (prod) return SHAPE_EXAMPLES.filter((e) => !e.dummy);
  return SHAPE_EXAMPLES;
}

function scoreExample(
  ex: ShapeExample,
  audienceIds: string[],
  domainIds: string[],
): number {
  let score = 0;
  for (const a of audienceIds) {
    if (a === "unsure") continue;
    if (ex.tags.audience.includes(a)) score += 2;
  }
  for (const d of domainIds) {
    if (d === "skip") continue;
    if (ex.tags.domain.includes(d)) score += 2;
  }
  if (ex.generic) score += 0.1;
  return score;
}

/**
 * Why の問い0・問い7から 3〜4 件を選ぶ。
 * 一致がなければ generic セット。form が偏らないよう最低 3 種類を混ぜる。
 */
export function selectExamples(opts: SelectExamplesOptions): ShapeExample[] {
  const want = Math.min(4, Math.max(3, opts.count ?? 4));
  const pool = selectableExamples(opts.production);
  if (!pool.length) return [];

  const audienceIds = opts.audienceIds.filter(Boolean);
  const domainIds = opts.domainIds.filter(Boolean);

  const scored = pool
    .map((ex) => ({ ex, score: scoreExample(ex, audienceIds, domainIds) }))
    .sort((a, b) => b.score - a.score || a.ex.id.localeCompare(b.ex.id));

  const hasMatch = scored.some((s) => s.score >= 2);
  const candidates = hasMatch
    ? scored.filter((s) => s.score > 0).map((s) => s.ex)
    : pool.filter((e) => e.generic);
  const source = candidates.length ? candidates : pool;

  const picked: ShapeExample[] = [];
  const usedForms = new Set<string>();

  // まず異なる form を優先
  for (const form of FORM_ORDER) {
    if (picked.length >= want) break;
    const next = source.find((e) => e.form === form && !picked.some((p) => p.id === e.id));
    if (next) {
      picked.push(next);
      usedForms.add(next.form);
    }
  }

  for (const ex of source) {
    if (picked.length >= want) break;
    if (picked.some((p) => p.id === ex.id)) continue;
    picked.push(ex);
    usedForms.add(ex.form);
  }

  // form 種類が 3 未満なら、未使用 form を pool 全体から補充
  if (usedForms.size < 3) {
    for (const form of FORM_ORDER) {
      if (usedForms.size >= 3 && picked.length >= want) break;
      if (usedForms.has(form)) continue;
      const next = pool.find((e) => e.form === form && !picked.some((p) => p.id === e.id));
      if (!next) continue;
      if (picked.length >= want) {
        // 同じ form の末尾を差し替え
        const idx = [...picked].reverse().findIndex((p) => {
          const count = picked.filter((x) => x.form === p.form).length;
          return count > 1;
        });
        if (idx >= 0) {
          const realIdx = picked.length - 1 - idx;
          picked[realIdx] = next;
          usedForms.add(form);
        }
      } else {
        picked.push(next);
        usedForms.add(form);
      }
    }
  }

  return picked.slice(0, want);
}

/** 本番プールに dummy が混ざっていないこと（テスト・ビルド確認用） */
export function productionExamplesHaveNoDummy(): boolean {
  return selectableExamples(true).every((e) => !e.dummy);
}
