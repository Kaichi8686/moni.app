import {
  D_MONEY_OPTIONS,
  D_PRAISE_OPTIONS,
  Q0_OPTIONS,
  WHY_PROMPTS,
} from "@/lib/why/questions";
import {
  STORIES,
  STORY_ACTION_OPTIONS,
  STORY_FEELING_OPTIONS,
  STORY_FORGIVE_OPTIONS,
  STORY_OUTCOME_OPTIONS,
  STORY_WANT_OPTIONS,
} from "@/lib/why/stories";
import { formatAxisLine } from "@/lib/why/steps";
import type { StoryId, WhyPersistedState, WhyStatementField } from "@/lib/why/types";
import { AXIS_WRITE_FIELDS } from "@/lib/why/types";
import { wordLabel } from "@/lib/why/words";

function labelOf(options: { id: string; label: string }[], id: string | null | undefined) {
  if (!id) return null;
  return options.find((o) => o.id === id)?.label ?? null;
}

export function beneficiariesLabel(state: WhyPersistedState): string {
  const labels = state.beneficiaries.optionIds
    .map((id) => Q0_OPTIONS.find((o) => o.id === id)?.label)
    .filter(Boolean) as string[];
  if (state.beneficiaries.otherText.trim()) labels.push(state.beneficiaries.otherText.trim());
  return labels.join("・") || "まだ分からない";
}

export function selectionChipParts(state: WhyPersistedState): string[] {
  const parts: string[] = [];
  if (state.beneficiaries.optionIds.length) {
    parts.push(beneficiariesLabel(state));
  }
  for (const story of STORIES) {
    const s = state.stories[story.id];
    if (!s) continue;
    if (s.skipped) {
      parts.push(`${story.title}: スキップ`);
      continue;
    }
    const primaryOpts = story.kind === "regret" ? STORY_FORGIVE_OPTIONS : STORY_ACTION_OPTIONS;
    const secondaryOpts = story.kind === "regret" ? STORY_WANT_OPTIONS : STORY_OUTCOME_OPTIONS;
    const bits = [
      labelOf(primaryOpts, s.primaryOptionId),
      labelOf(secondaryOpts, s.secondaryOptionId),
    ].filter(Boolean);
    if (bits.length) parts.push(bits.join("→"));
  }
  const money = state.answers.d_money?.selectedOptionIds?.[0];
  if (money) {
    const lab = D_MONEY_OPTIONS.find((o) => o.id === money)?.label;
    if (lab) parts.push(lab);
  }
  const praise = state.answers.d_praise?.selectedOptionIds?.[0];
  if (praise) {
    const lab = D_PRAISE_OPTIONS.find((o) => o.id === praise)?.label;
    if (lab) parts.push(lab);
  }
  if (state.theme.contributionWordId) {
    parts.push(wordLabel("contribution", state.theme.contributionWordId));
  }
  if (state.theme.changeWordId) {
    parts.push(wordLabel("change", state.theme.changeWordId));
  }
  return parts;
}

/** 軸画面の参照用: 加工せずそのまま */
export function axisReferenceRows(state: WhyPersistedState): Array<{ label: string; value: string }> {
  const rows: Array<{ label: string; value: string }> = [
    { label: "誰のため", value: beneficiariesLabel(state) },
  ];

  if (state.theme.contributionWordId) {
    rows.push({
      label: "選んだ貢献の言葉",
      value: wordLabel("contribution", state.theme.contributionWordId),
    });
  }
  if (state.theme.changeWordId) {
    rows.push({
      label: "選んだ変化の言葉",
      value: wordLabel("change", state.theme.changeWordId),
    });
  }

  for (const story of STORIES) {
    const s = state.stories[story.id as StoryId];
    if (!s || s.skipped) {
      rows.push({ label: story.title, value: s?.skipped ? "思い出せずスキップ" : "未回答" });
      continue;
    }
    const primaryOpts = story.kind === "regret" ? STORY_FORGIVE_OPTIONS : STORY_ACTION_OPTIONS;
    const secondaryOpts = story.kind === "regret" ? STORY_WANT_OPTIONS : STORY_OUTCOME_OPTIONS;
    const lines = [
      labelOf(primaryOpts, s.primaryOptionId),
      s.note.trim() || null,
      labelOf(secondaryOpts, s.secondaryOptionId),
      labelOf(STORY_FEELING_OPTIONS, s.feelingOptionId),
    ].filter(Boolean);
    rows.push({ label: story.title, value: lines.join(" / ") || "未回答" });
  }

  const forgive = state.stories["3"];
  if (forgive?.primaryOptionId && !forgive.skipped) {
    const lab = labelOf(STORY_FORGIVE_OPTIONS, forgive.primaryOptionId);
    if (lab) rows.push({ label: "許せなかったこと", value: lab });
  }

  return rows;
}

export function selectedWordsRows(state: WhyPersistedState): Array<{ title: string; words: string[] }> {
  return axisReferenceRows(state).map((r) => ({ title: r.label, words: [r.value] }));
}

export function historyDisplayRows(
  state: WhyPersistedState,
): Array<{ field: string; before: string; after: string; at: string }> {
  const s = state.statement;
  if (!s?.history.length) return [];
  const titles: Record<string, string> = {
    contribution: "貢献",
    impact: "変化",
    who: "誰のために",
    avoid: "やらないこと",
  };
  return s.history.map((h) => ({
    field: titles[h.field] ?? h.field,
    before: h.before,
    after: h.after,
    at: h.changedAt,
  }));
}

export function confirmedAxisText(state: WhyPersistedState): string {
  if (!state.statement) return "";
  return formatAxisLine(state.statement.contribution, state.statement.impact);
}

export function historyForWriteField(
  field: WhyStatementField,
  state: WhyPersistedState,
): Array<{ label: string; text: string }> {
  if (field === "who") {
    return [{ label: WHY_PROMPTS.q0, text: beneficiariesLabel(state) }];
  }
  if (field === "avoid") {
    const lab = labelOf(STORY_FORGIVE_OPTIONS, state.stories["3"]?.primaryOptionId);
    return lab ? [{ label: "許せなかったこと", text: lab }] : [];
  }
  if (field === "contribution" && state.theme.contributionWordId) {
    return [
      {
        label: "選んだ貢献の言葉",
        text: wordLabel("contribution", state.theme.contributionWordId),
      },
    ];
  }
  if (field === "impact" && state.theme.changeWordId) {
    return [
      {
        label: "選んだ変化の言葉",
        text: wordLabel("change", state.theme.changeWordId),
      },
    ];
  }
  return [];
}

/** 回答履歴を、加工せず人の言葉で並べる（要約しない） */
export function readableAnswerHistory(
  state: WhyPersistedState,
  opts?: { prioritizeField?: WhyStatementField },
): Array<{ label: string; text: string }> {
  const prioritized = opts?.prioritizeField
    ? historyForWriteField(opts.prioritizeField, state)
    : [];
  const rest = axisReferenceRows(state)
    .filter((r) => r.value && r.value !== "未回答")
    .map((r) => ({ label: r.label, text: r.value }))
    .filter((r) => !prioritized.some((p) => p.label === r.label && p.text === r.text));

  if (state.statement) {
    for (const field of AXIS_WRITE_FIELDS) {
      const v = state.statement[field.id]?.trim();
      if (v) rest.push({ label: field.title, text: v });
    }
  }
  return [...prioritized, ...rest];
}
