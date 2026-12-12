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

function chip(ids: string[] | undefined, options: Array<{ id: string; label: string }>): string {
  if (!ids?.length) return "";
  return ids
    .map((id) => options.find((o) => o.id === id)?.label ?? id)
    .join("・");
}

/** フッター「これまでの選択」用。本人が選んだラベルをそのまま並べる */
export function selectionChipParts(state: WhyPersistedState): string[] {
  const parts: string[] = [];
  const q0 = chip(state.beneficiaries.optionIds, Q0_OPTIONS);
  if (q0) parts.push(q0);
  else if (state.beneficiaries.otherText.trim()) parts.push(state.beneficiaries.otherText.trim());

  const q1 = chip(state.answers.q1?.selectedOptionIds, Q1_OPTIONS);
  if (q1) parts.push(q1);

  const place = chip(state.answers.q2_place?.selectedOptionIds, Q2_PLACE_OPTIONS);
  const role = chip(state.answers.q2_role?.selectedOptionIds, Q2_ROLE_OPTIONS);
  if (place || role) parts.push([place, role].filter(Boolean).join("・"));

  const q3 = chip(state.answers.q3?.selectedOptionIds, Q3_OPTIONS);
  if (q3) parts.push(q3);

  const q4 = chip(state.answers.q4?.selectedOptionIds, Q4_OPTIONS);
  if (q4) parts.push(q4);

  const q5 = chip(state.answers.q5?.selectedOptionIds, Q5_OPTIONS);
  if (q5) parts.push(q5);

  const q6 = chip(state.answers.q6?.selectedOptionIds, Q6_OPTIONS);
  if (q6) parts.push(q6);

  const q7f = chip(state.answers.q7_field?.selectedOptionIds, Q7_FIELD_OPTIONS);
  if (q7f) parts.push(q7f);

  const q7r = chip(state.answers.q7_reason?.selectedOptionIds, Q7_REASON_OPTIONS);
  if (q7r) parts.push(q7r);

  return parts;
}

/** 「あなたが選んだ言葉」画面用（短い見出し + 選んだ言葉） */
export function selectedWordsRows(
  state: WhyPersistedState,
): Array<{ label: string; text: string }> {
  const rows: Array<{ label: string; text: string }> = [];
  const push = (label: string, text: string) => {
    if (text.trim()) rows.push({ label, text: text.trim() });
  };

  push("誰のために", beneficiariesLabel(state));

  const q1 = state.answers.q1;
  push(
    "最初の1年",
    [chip(q1?.selectedOptionIds, Q1_OPTIONS), q1?.freeText ?? ""].filter(Boolean).join(" / "),
  );

  const place = chip(state.answers.q2_place?.selectedOptionIds, Q2_PLACE_OPTIONS);
  const role = chip(state.answers.q2_role?.selectedOptionIds, Q2_ROLE_OPTIONS);
  push("生きたい場所と立場", [place, role].filter(Boolean).join(" / "));

  const q3 = state.answers.q3;
  push("うれしい一言", chip(q3?.selectedOptionIds, Q3_OPTIONS));

  const q4 = state.answers.q4;
  push(
    "子どもの頃",
    [chip(q4?.selectedOptionIds, Q4_OPTIONS), q4?.freeText ?? ""].filter(Boolean).join(" / "),
  );

  const q5 = state.answers.q5;
  push(
    "苦にならないこと",
    [chip(q5?.selectedOptionIds, Q5_OPTIONS), q5?.freeText ?? ""].filter(Boolean).join(" / "),
  );

  const q6 = state.answers.q6;
  push("やりたくないこと", chip(q6?.selectedOptionIds, Q6_OPTIONS));

  const q7f = state.answers.q7_field;
  push("変えたい分野", chip(q7f?.selectedOptionIds, Q7_FIELD_OPTIONS));

  const q7r = state.answers.q7_reason;
  push(
    "関わりたい理由",
    [chip(q7r?.selectedOptionIds, Q7_REASON_OPTIONS), q7r?.freeText ?? ""].filter(Boolean).join(" / "),
  );

  const q8 = state.answers.q8;
  push("最初の選択", chip(q8?.selectedOptionIds, Q8_OPTIONS));

  return rows;
}
