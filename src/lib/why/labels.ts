import {
  Q0_OPTIONS,
  Q1_OPTIONS,
  Q2_PLACE_OPTIONS,
  Q2_ROLE_OPTIONS,
  Q3_OPTIONS,
  Q4_OPTIONS,
  Q5_OPTIONS,
  Q6_OPTIONS,
  Q7_FIELD_OPTIONS,
  Q7_REASON_OPTIONS,
  Q8_OPTIONS,
  WHY_PROMPTS,
} from "@/lib/why/questions";
import {
  WHY_WRITE_FIELDS,
  type WhyPersistedState,
  type WhyStatementField,
} from "@/lib/why/types";

function mapOpts(ids: string[], options: Array<{ id: string; label: string }>): string {
  return ids
    .map((id) => options.find((o) => o.id === id)?.label ?? id)
    .join("、");
}

function line(
  label: string,
  ids: string[] | undefined,
  options: Array<{ id: string; label: string }>,
  freeText?: string,
): { label: string; text: string } | null {
  if (!ids?.length && !freeText?.trim()) return null;
  return {
    label,
    text: [ids?.length ? mapOpts(ids, options) : "", freeText?.trim()]
      .filter(Boolean)
      .join(" / "),
  };
}

/** Why入力画面で、項目ごとに上位表示する参照回答 */
export function historyForWriteField(
  field: WhyStatementField,
  state: WhyPersistedState,
): Array<{ label: string; text: string }> {
  const out: Array<{ label: string; text: string }> = [];

  if (field === "who") {
    const q0 = line(WHY_PROMPTS.q0, state.beneficiaries.optionIds, Q0_OPTIONS, state.beneficiaries.otherText);
    if (q0) out.push(q0);
    const q8 = state.answers.q8;
    if (q8) {
      const l = line(WHY_PROMPTS.q8_suffix.replace("でした。", "").trim() || "今も同じですか？", q8.selectedOptionIds, Q8_OPTIONS, q8.freeText);
      if (l) out.push({ label: "問い8（最初の選択の確認）", text: l.text });
    }
    // 変わった場合の再選択は beneficiaries が更新済み
  }

  if (field === "change") {
    const fieldAns = state.answers.q7_field;
    const reasonAns = state.answers.q7_reason;
    const a = line(WHY_PROMPTS.q7_field, fieldAns?.selectedOptionIds, Q7_FIELD_OPTIONS, fieldAns?.freeText);
    if (a) out.push(a);
    const b = line(WHY_PROMPTS.q7_reason, reasonAns?.selectedOptionIds, Q7_REASON_OPTIONS, reasonAns?.freeText);
    if (b) out.push(b);
  }

  if (field === "reason") {
    const q4 = state.answers.q4;
    const q5 = state.answers.q5;
    const a = line(WHY_PROMPTS.q4, q4?.selectedOptionIds, Q4_OPTIONS, q4?.freeText);
    if (a) out.push(a);
    const b = line(WHY_PROMPTS.q5, q5?.selectedOptionIds, Q5_OPTIONS, q5?.freeText);
    if (b) out.push(b);
  }

  if (field === "success") {
    const q3 = state.answers.q3;
    const a = line(WHY_PROMPTS.q3, q3?.selectedOptionIds, Q3_OPTIONS, q3?.freeText);
    if (a) out.push(a);
  }

  if (field === "boundaries") {
    const q6 = state.answers.q6;
    const a = line(WHY_PROMPTS.q6, q6?.selectedOptionIds, Q6_OPTIONS, q6?.freeText);
    if (a) out.push(a);
  }

  return out;
}

/** 回答履歴を、加工せず人の言葉で並べる（要約しない） */
export function readableAnswerHistory(
  state: WhyPersistedState,
  opts?: { prioritizeField?: WhyStatementField },
): Array<{ label: string; text: string }> {
  const prioritized = opts?.prioritizeField
    ? historyForWriteField(opts.prioritizeField, state)
    : [];

  const rest: Array<{ label: string; text: string }> = [];

  const push = (
    label: string,
    ids: string[] | undefined,
    options: Array<{ id: string; label: string }>,
    freeText?: string,
  ) => {
    const l = line(label, ids, options, freeText);
    if (!l) return;
    if (prioritized.some((p) => p.label === l.label && p.text === l.text)) return;
    rest.push(l);
  };

  push(WHY_PROMPTS.q0, state.beneficiaries.optionIds, Q0_OPTIONS, state.beneficiaries.otherText);

  const q1 = state.answers.q1;
  push(WHY_PROMPTS.q1, q1?.selectedOptionIds, Q1_OPTIONS, q1?.freeText);

  const place = state.answers.q2_place;
  const role = state.answers.q2_role;
  push("生まれ直す場所", place?.selectedOptionIds, Q2_PLACE_OPTIONS, place?.freeText);
  push("生まれ直す立場", role?.selectedOptionIds, Q2_ROLE_OPTIONS, role?.freeText);

  const q3 = state.answers.q3;
  push(WHY_PROMPTS.q3, q3?.selectedOptionIds, Q3_OPTIONS, q3?.freeText);

  const q4 = state.answers.q4;
  push(WHY_PROMPTS.q4, q4?.selectedOptionIds, Q4_OPTIONS, q4?.freeText);

  const q5 = state.answers.q5;
  push(WHY_PROMPTS.q5, q5?.selectedOptionIds, Q5_OPTIONS, q5?.freeText);

  const q6 = state.answers.q6;
  push(WHY_PROMPTS.q6, q6?.selectedOptionIds, Q6_OPTIONS, q6?.freeText);

  const q7f = state.answers.q7_field;
  const q7r = state.answers.q7_reason;
  push(WHY_PROMPTS.q7_field, q7f?.selectedOptionIds, Q7_FIELD_OPTIONS, q7f?.freeText);
  push(WHY_PROMPTS.q7_reason, q7r?.selectedOptionIds, Q7_REASON_OPTIONS, q7r?.freeText);

  const q8 = state.answers.q8;
  push("最初の選択の確認", q8?.selectedOptionIds, Q8_OPTIONS, q8?.freeText);

  if (state.statement) {
    for (const field of WHY_WRITE_FIELDS) {
      const v = state.statement[field.id]?.trim();
      if (v) rest.push({ label: field.title, text: v });
    }
  }

  return [...prioritized, ...rest];
}

export function beneficiariesLabel(state: WhyPersistedState): string {
  const people = mapOpts(state.beneficiaries.optionIds, Q0_OPTIONS);
  const other = state.beneficiaries.otherText.trim();
  return [people, other].filter(Boolean).join(" / ") || "まだ分からない";
}
