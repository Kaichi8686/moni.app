import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { emptyAxisState } from "@/lib/axis-onboarding/storage";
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
  it("counts contribution overlap across story1 and story2 only", () => {
    const state = emptyAxisState();
    state.stories["1"].primaryOptionId = "act_teach";
    state.stories["2"].primaryOptionId = "act_teach";
    const overlap = overlappingWords(contributionTags(state));
    assert.equal(overlap[0]?.wordId, "teach");
  });

  it("shows mid overlap after story2 when action tags match", () => {
    const state = emptyAxisState();
    state.stories["1"].primaryOptionId = "act_make";
    state.stories["1"].secondaryOptionId = "out_ease";
    state.stories["2"].primaryOptionId = "act_make";
    state.stories["2"].secondaryOptionId = "out_smile";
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

  it("change tags use story2 outcome and story3 want", () => {
    const state = emptyAxisState();
    state.stories["2"].secondaryOptionId = "out_ease";
    state.stories["3"].secondaryOptionId = "want_ease";
    const ease = changeTags(state).find((c) => c.wordId === "ease");
    assert.ok(ease);
    assert.ok(ease.count >= 2);
  });
});
