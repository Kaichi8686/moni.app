import { SHAPE_FORM_LABEL } from "@/lib/shape/options";
import { strengthLabels } from "@/lib/shape/strengthsFromWhy";
import type { ShapePersistedState } from "@/lib/shape/types";
import type { WhyPersistedState } from "@/lib/why/types";
import { exampleById } from "@/lib/shape/examples";

/**
 * 本人が選んだラベルだけを固定テンプレに差し込む（AIなし）。
 * 種の下書きではなく、白い欄に入れるための一行。
 */
export function buildSeedLineFromSelections(
  why: WhyPersistedState,
  shape: ShapePersistedState,
): string {
  const who = why.statement?.who?.trim() || "大切な人";
  const strengths = strengthLabels(shape.strengths, why);
  const strengthText = strengths.length ? strengths.join("・") : "自分の得意";
  const form = shape.form ? SHAPE_FORM_LABEL[shape.form] : "何か";
  const liked = Object.values(shape.reactions)
    .filter((r) => r.reaction === "like")
    .map((r) => exampleById(r.exampleId)?.name)
    .filter(Boolean) as string[];

  const base = `${strengthText}を活かして、「${who}」のために、${form}をつくる`;
  if (!liked.length) return base;
  return `${base}。好きだったのは ${liked.join("・")}`;
}
