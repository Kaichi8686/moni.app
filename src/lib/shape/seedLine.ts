import { SHAPE_FORM_LABEL } from "@/lib/shape/options";
import { strengthLabels } from "@/lib/shape/strengthsFromWhy";
import type { ShapePersistedState } from "@/lib/shape/types";
import type { WhyPersistedState } from "@/lib/why/types";
import { exampleById } from "@/lib/shape/examples";
import { formatAxisLine } from "@/lib/why/steps";
import { HOW_STYLE_OPTIONS } from "@/lib/shape/howOptions";

/**
 * 本人が選んだラベルだけを固定テンプレに差し込む（AIなし）。
 */
export function buildSeedLineFromSelections(
  why: WhyPersistedState,
  shape: ShapePersistedState,
): string {
  const who = why.statement?.who?.trim() || "大切な人";
  const strengths = strengthLabels(shape.how?.strengths ?? shape.strengths, why);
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

export function seedReferenceLines(
  why: WhyPersistedState,
  shape: ShapePersistedState,
): Array<{ label: string; value: string }> {
  const axis = why.statement
    ? formatAxisLine(why.statement.contribution, why.statement.impact)
    : "";
  const strengths = strengthLabels(shape.how?.strengths ?? shape.strengths, why).join("・");
  const styles = (shape.how?.styles ?? [])
    .map((id) => HOW_STYLE_OPTIONS.find((o) => o.id === id)?.label ?? id)
    .join("・");
  const likes = Object.values(shape.reactions)
    .filter((r) => r.reaction === "like")
    .map((r) => exampleById(r.exampleId)?.name ?? r.exampleId)
    .join("・");
  return [
    { label: "軸の一文", value: axis || "—" },
    { label: "得意なこと", value: strengths || "—" },
    { label: "流儀", value: styles || "—" },
    { label: "好きな事例", value: likes || "—" },
    {
      label: "形",
      value: shape.form ? SHAPE_FORM_LABEL[shape.form] : "—",
    },
  ];
}
