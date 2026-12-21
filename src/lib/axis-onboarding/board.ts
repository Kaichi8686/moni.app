import {
  CHANGE_OPTIONS,
  CONTRIBUTION_OPTIONS,
  FORGIVE_OPTIONS,
  WHO_OPTIONS,
} from "@/lib/axis-onboarding/boardData";
import type {
  AxisOnboardingState,
  WhyBoard,
  WhyDraft,
  WhyScene1,
  WhyScene2,
  WhyScene3,
  WhySlotId,
} from "@/lib/axis-onboarding/types";
import { wordLabel } from "@/lib/why/words";

export function emptyScene1(): WhyScene1 {
  return { wordIds: [], note: "", skipped: false, retryHintId: null };
}

export function emptyScene2(): WhyScene2 {
  return { whoOptionId: null, whoOther: "", contributionId: null, changeWordId: null };
}

export function emptyScene3(): WhyScene3 {
  return {
    forgiveOptionId: null,
    changeWordId: null,
    note: "",
    skipped: false,
    retryHintId: null,
  };
}

export function emptyDraft(): WhyDraft {
  return { contribution: "", impact: "", who: "", avoid: "", updatedAt: null };
}

export function emptyBoard(): WhyBoard {
  return {
    scene1: emptyScene1(),
    scene2: emptyScene2(),
    scene3: emptyScene3(),
    extraScene: null,
    extraUsed: false,
    draft: emptyDraft(),
    overlapPrompt: false,
  };
}

export function whoFilled(state: AxisOnboardingState): boolean {
  return state.beneficiaries.optionIds.length > 0;
}

export function scene1Filled(state: AxisOnboardingState): boolean {
  const s = state.board.scene1;
  return s.skipped || s.wordIds.length > 0;
}

export function scene2Filled(state: AxisOnboardingState): boolean {
  const s = state.board.scene2;
  return Boolean(s.whoOptionId && s.contributionId && s.changeWordId);
}

export function scene3Filled(state: AxisOnboardingState): boolean {
  const s = state.board.scene3;
  return s.skipped || Boolean(s.forgiveOptionId);
}

export function extraFilled(state: AxisOnboardingState): boolean {
  const s = state.board.extraScene;
  return Boolean(s && (s.skipped || s.wordIds.length > 0));
}

export function overlapFilled(state: AxisOnboardingState): boolean {
  return Boolean(state.theme.contributionWordId && state.theme.changeWordId);
}

export function draftBlanksReady(draft: WhyDraft): boolean {
  return draftFieldOk(draft.contribution) && draftFieldOk(draft.impact);
}

/** 極端に短い入力を機械的に弾く */
export function draftFieldOk(value: string): boolean {
  const t = value.trim();
  if (t.length < 2) return false;
  if (/^[.…・\-ー〜~]+$/.test(t)) return false;
  return true;
}

export function slotFilled(state: AxisOnboardingState, id: WhySlotId): boolean {
  if (id === "who") return whoFilled(state);
  if (id === "scene1") return scene1Filled(state);
  if (id === "scene2") return scene2Filled(state);
  if (id === "scene3") return scene3Filled(state);
  if (id === "overlap") return overlapFilled(state);
  return draftBlanksReady(state.board.draft);
}

export function scenesFilledCount(state: AxisOnboardingState): number {
  return [scene1Filled(state), scene2Filled(state), scene3Filled(state)].filter(Boolean).length;
}

/** 枠1〜4の回答数。重なった言葉が埋まると輪をくっきりさせる */
export function openingFilledCount(state: AxisOnboardingState): number {
  return [whoFilled(state), scene1Filled(state), scene2Filled(state), scene3Filled(state)].filter(
    Boolean,
  ).length;
}

export function axisRingBlurPx(state: AxisOnboardingState): number {
  if (overlapFilled(state)) return 0;
  const answered = openingFilledCount(state);
  return [5, 3.6, 2.4, 1.2, 0.5][answered] ?? 5;
}

/** 枠2と枠3の貢献語が一致するか。タグIDだけを見る */
export function scene12ContributionOverlap(state: AxisOnboardingState): boolean {
  if (state.board.scene1.skipped) return false;
  const id = state.board.scene2.contributionId;
  return Boolean(id && state.board.scene1.wordIds.includes(id));
}

/** 枠3と枠4の変化語が一致するか。タグIDだけを見る */
export function scene23ChangeOverlap(state: AxisOnboardingState): boolean {
  const a = state.board.scene2.changeWordId;
  const b = state.board.scene3.changeWordId;
  return Boolean(a && b && a === b);
}

export function overlapUnlocked(state: AxisOnboardingState): boolean {
  return whoFilled(state) && scene1Filled(state) && scene2Filled(state) && scene3Filled(state);
}

export function draftUnlocked(state: AxisOnboardingState): boolean {
  return scenesFilledCount(state) >= 2 && overlapFilled(state);
}

export function remainingMinutes(state: AxisOnboardingState): number {
  const slots: WhySlotId[] = ["who", "scene1", "scene2", "scene3", "overlap", "draft"];
  return slots.filter((id) => !slotFilled(state, id)).length;
}

export function whoLabels(state: AxisOnboardingState): string[] {
  const labels = state.beneficiaries.optionIds
    .map((id) => WHO_OPTIONS.find((o) => o.id === id)?.label)
    .filter((x): x is string => Boolean(x));
  if (state.beneficiaries.otherText.trim()) labels.push(state.beneficiaries.otherText.trim());
  return labels;
}

export function contributionLabelOf(id: string | null | undefined): string {
  if (!id) return "";
  return CONTRIBUTION_OPTIONS.find((o) => o.id === id)?.label ?? wordLabel("contribution", id);
}

export function changeLabelOf(id: string | null | undefined): string {
  if (!id) return "";
  return CHANGE_OPTIONS.find((o) => o.id === id)?.label ?? wordLabel("change", id);
}

export function forgiveLabelOf(id: string | null | undefined): string {
  if (!id) return "";
  return FORGIVE_OPTIONS.find((o) => o.id === id)?.label ?? "";
}

export function whoSlotPreview(state: AxisOnboardingState): string {
  return whoLabels(state).join("・");
}

export function scene1Preview(state: AxisOnboardingState): string {
  const s = state.board.scene1;
  if (s.skipped) return "思い出せない";
  return s.wordIds.map((id) => contributionLabelOf(id)).join("・");
}

export function scene2Preview(state: AxisOnboardingState): string {
  const s = state.board.scene2;
  if (!scene2Filled(state)) return "";
  const who =
    s.whoOptionId === "other"
      ? s.whoOther.trim() || "ほかの人"
      : WHO_OPTIONS.find((o) => o.id === s.whoOptionId)?.label ?? "";
  return `${who}に${contributionLabelOf(s.contributionId)}、${changeLabelOf(s.changeWordId)}`;
}

export function scene3Preview(state: AxisOnboardingState): string {
  const s = state.board.scene3;
  if (s.skipped) return "思い出せない";
  return forgiveLabelOf(s.forgiveOptionId);
}

export function overlapPreview(state: AxisOnboardingState): string {
  const a = contributionLabelOf(state.theme.contributionWordId);
  const b = changeLabelOf(state.theme.changeWordId);
  if (!a && !b) return "";
  return [a, b].filter(Boolean).join(" / ");
}

export function draftPreview(state: AxisOnboardingState): string {
  const d = state.board.draft;
  if (!d.contribution.trim() && !d.impact.trim()) return "";
  return `${d.contribution.trim() || "……"}ことで、${d.impact.trim() || "……"}になってほしい`;
}

export function slotPreview(state: AxisOnboardingState, id: WhySlotId): string {
  if (id === "who") return whoSlotPreview(state);
  if (id === "scene1") return scene1Preview(state);
  if (id === "scene2") return scene2Preview(state);
  if (id === "scene3") return scene3Preview(state);
  if (id === "overlap") return overlapPreview(state);
  return draftPreview(state);
}

export function ringWords(state: AxisOnboardingState): string[] {
  const words: string[] = [];
  words.push(...whoLabels(state).filter((w) => w !== "まだ分からない" && w !== "ほかにある"));
  words.push(...state.board.scene1.wordIds.map((id) => contributionLabelOf(id)));
  if (state.board.scene2.contributionId) {
    words.push(contributionLabelOf(state.board.scene2.contributionId));
  }
  if (state.board.scene2.changeWordId) {
    words.push(changeLabelOf(state.board.scene2.changeWordId));
  }
  if (state.board.scene3.changeWordId) {
    words.push(changeLabelOf(state.board.scene3.changeWordId));
  }
  if (state.board.extraScene) {
    words.push(...state.board.extraScene.wordIds.map((id) => contributionLabelOf(id)));
  }
  return words.filter(Boolean);
}

export function chosenWordsForDraft(state: AxisOnboardingState): {
  contribution: string;
  change: string;
  who: string;
  avoid: string;
  scene1: string;
  scene2: string;
  scene3: string;
  extra: string;
} {
  return {
    contribution: contributionLabelOf(state.theme.contributionWordId),
    change: changeLabelOf(state.theme.changeWordId),
    who: whoSlotPreview(state),
    avoid: scene3Preview(state),
    scene1: scene1Preview(state),
    scene2: scene2Preview(state),
    scene3: scene3Preview(state),
    extra: state.board.extraScene
      ? state.board.extraScene.wordIds.map((id) => contributionLabelOf(id)).join("・")
      : "",
  };
}

export function draftContainsChosenWords(state: AxisOnboardingState): boolean {
  const line = `${state.board.draft.contribution}${state.board.draft.impact}`;
  const c = contributionLabelOf(state.theme.contributionWordId);
  const ch = changeLabelOf(state.theme.changeWordId);
  const hits = [c, ch].filter((w) => w && line.includes(w));
  return hits.length > 0;
}

export function copyWhyText(state: AxisOnboardingState): string {
  const d = state.board.draft;
  const why = state.why;
  const contribution = why?.contribution || d.contribution;
  const impact = why?.impact || d.impact;
  if (!contribution.trim() && !impact.trim()) return "";
  return `${contribution.trim()}ことで、${impact.trim()}になってほしい`;
}
