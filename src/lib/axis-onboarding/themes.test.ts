import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { emptyAxisState } from "@/lib/axis-onboarding/storage";
import { axisRingBlurPx, scene12ContributionOverlap, scene23ChangeOverlap } from "@/lib/axis-onboarding/board";
import { FORGIVE_OPTIONS, SCENE1_OPTIONS } from "@/lib/axis-onboarding/boardData";
import {
  changeTags,
  contributionTags,
  midOverlapAfterStory2,
  overlappingWords,
} from "@/lib/axis-onboarding/themes";
import { aggregatePainCategories } from "@/lib/axis-onboarding/research";
import { pickFixedWhatCandidates, formsAreMixed } from "@/lib/axis-onboarding/whatFixed";
import { methodsForForm } from "@/lib/axis-onboarding/howFixed";

describe("axis onboarding mechanics", () => {
  it("counts contribution overlap across scene1 and scene2", () => {
    const state = emptyAxisState();
    state.board.scene1.wordIds = ["teach"];
    state.board.scene2.contributionId = "teach";
    const overlap = overlappingWords(contributionTags(state));
    assert.equal(overlap[0]?.wordId, "teach");
  });

  it("shows mid overlap after scene2 when action tags match", () => {
    const state = emptyAxisState();
    state.board.scene1.wordIds = ["make"];
    state.board.scene2.contributionId = "make";
    state.board.scene2.changeWordId = "smile";
    const mid = midOverlapAfterStory2(state);
    assert.equal(mid?.wordId, "make");
  });

  it("aggregates pain categories mechanically", () => {
    const ranked = aggregatePainCategories([
      { categories: ["no_time", "costly"] },
      { categories: ["no_time"] },
      { categories: ["anxious"] },
    ]);
    assert.equal(ranked[0]?.categoryId, "no_time");
    assert.equal(ranked[0]?.count, 2);
  });

  it("fixed what candidates mix at least 2 forms", () => {
    const c = pickFixedWhatCandidates();
    assert.ok(c.length >= 3);
    assert.ok(formsAreMixed(c));
  });

  it("how methods exist per form without dummy", () => {
    for (const form of ["app", "object", "place", "system"] as const) {
      assert.ok(methodsForForm(form).length >= 2);
      assert.ok(methodsForForm(form).every((m) => !m.dummy));
    }
  });

  it("change tags overlap scene2 change and scene3 paired change", () => {
    const state = emptyAxisState();
    state.board.scene2.changeWordId = "respect";
    state.board.scene3.forgiveOptionId = "fg_respect";
    state.board.scene3.changeWordId = "respect";
    const respect = changeTags(state).find((c) => c.wordId === "respect");
    assert.ok(respect);
    assert.ok((respect?.count ?? 0) >= 2);
  });

  it("keeps scene1 and forgive tag ids while labels change", () => {
    assert.deepEqual(
      SCENE1_OPTIONS.filter((o) => o.tag).map((o) => o.id),
      ["teach", "make", "connect", "arrange", "research", "listen", "convey", "draw"],
    );
    assert.equal(SCENE1_OPTIONS.find((o) => o.id === "teach")?.label, "つい、人に教えてしまう");
    assert.equal(
      FORGIVE_OPTIONS.find((o) => o.id === "fg_respect")?.changeWordId,
      "respect",
    );
    assert.equal(
      FORGIVE_OPTIONS.find((o) => o.id === "fg_respect")?.label,
      "人が軽く扱われているのを見ると、耐えられない",
    );
  });

  it("preview overlap uses tag match only and ring blur drops with answers", () => {
    const state = emptyAxisState();
    assert.equal(axisRingBlurPx(state), 5);
    state.beneficiaries.optionIds = ["children"];
    state.board.scene1.wordIds = ["teach"];
    state.board.scene2.whoOptionId = "children";
    state.board.scene2.contributionId = "teach";
    state.board.scene2.changeWordId = "respect";
    assert.equal(scene12ContributionOverlap(state), true);
    state.board.scene2.contributionId = "make";
    assert.equal(scene12ContributionOverlap(state), false);
    state.board.scene3.forgiveOptionId = "fg_respect";
    state.board.scene3.changeWordId = "respect";
    assert.equal(scene23ChangeOverlap(state), true);
    assert.equal(axisRingBlurPx(state), 0.5);
    state.theme.contributionWordId = "teach";
    state.theme.changeWordId = "respect";
    assert.equal(axisRingBlurPx(state), 0);
  });
});
