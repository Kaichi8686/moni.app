import { WHY_CASES } from "@/lib/why/cases";
import { WHY_FACTS } from "@/lib/why/facts";
import {
  BENEFICIARY_OPTIONS,
  CASE_ROLE_OPTIONS,
  CAUSE_OPTIONS_BY_FACT,
  EMOTION_OPTIONS,
  FACING_OPTIONS,
  MOTIVE_QUESTIONS,
  UNREAL_WHY_OPTIONS,
} from "@/lib/why/questions";
import { WHY_WRITE_FIELDS, type WhyPersistedState } from "@/lib/why/types";

function mapOpts(ids: string[], options: Array<{ id: string; label: string }>): string {
  return ids
    .map((id) => options.find((o) => o.id === id)?.label ?? id)
    .join("、");
}

/** 回答履歴を、加工せず人の言葉で並べる（要約しない） */
export function readableAnswerHistory(
  state: WhyPersistedState,
): Array<{ label: string; text: string }> {
  const lines: Array<{ label: string; text: string }> = [];

  if (state.beneficiaries.optionIds.length || state.beneficiaries.otherText.trim()) {
    const people = mapOpts(state.beneficiaries.optionIds, BENEFICIARY_OPTIONS);
    const other = state.beneficiaries.otherText.trim();
    lines.push({
      label: "最初にあなたが選んだ人",
      text: [people, other].filter(Boolean).join(" / "),
    });
  }

  for (const fact of WHY_FACTS) {
    const emotion = state.answers[`emotion:${fact.id}`];
    if (emotion) {
      lines.push({
        label: `感情（${fact.source}）`,
        text: [
          mapOpts(emotion.selectedOptionIds, EMOTION_OPTIONS),
          emotion.freeText,
        ]
          .filter(Boolean)
          .join(" / "),
      });
    }
    const unreal = state.answers[`unreal:${fact.id}`];
    if (unreal) {
      lines.push({
        label: "実感が湧かない理由",
        text: [mapOpts(unreal.selectedOptionIds, UNREAL_WHY_OPTIONS), unreal.freeText]
          .filter(Boolean)
          .join(" / "),
      });
    }
    const cause = state.answers[`cause:${fact.id}`];
    if (cause) {
      lines.push({
        label: `原因（${fact.id}）`,
        text: [
          mapOpts(cause.selectedOptionIds, CAUSE_OPTIONS_BY_FACT[fact.id] ?? []),
          cause.freeText,
        ]
          .filter(Boolean)
          .join(" / "),
      });
    }
  }

  const facing = state.answers.facing;
  if (facing) {
    lines.push({
      label: "向き合いたい？",
      text: mapOpts(facing.selectedOptionIds, FACING_OPTIONS),
    });
  }

  const role = state.answers.case_role;
  if (role) {
    lines.push({
      label: "外から来る自分の立場",
      text: [mapOpts(role.selectedOptionIds, CASE_ROLE_OPTIONS), role.freeText]
        .filter(Boolean)
        .join(" / "),
    });
  }

  for (const q of MOTIVE_QUESTIONS) {
    const ans = state.answers[q.id];
    if (!ans) continue;
    lines.push({
      label: q.prompt,
      text: [mapOpts(ans.selectedOptionIds, q.options), ans.freeText].filter(Boolean).join(" / "),
    });
  }

  if (state.statement) {
    for (const field of WHY_WRITE_FIELDS) {
      const v = state.statement[field.id]?.trim();
      if (v) lines.push({ label: field.title, text: v });
    }
  }

  // cases are display-only; no answer line unless needed
  void WHY_CASES;

  return lines;
}
