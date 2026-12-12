import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { emptyWhyState } from "@/lib/why/storage";
import { changeTagsFromState, contributionTagsFromState, overlappingWords } from "@/lib/why/themes";

describe("why themes counting", () => {
  it("counts contribution overlap across story1, story2, d_money (mechanical)", () => {
    const state = emptyWhyState();
    state.stories["1"] = {
      ...state.stories["1"],
      primaryOptionId: "act_teach",
      skipped: false,
    };
    state.stories["2"] = {
      ...state.stories["2"],
      primaryOptionId: "act_teach",
      skipped: false,
    };
    state.answers.d_money = {
      questionId: "d_money",
      selectedOptionIds: ["make"],
      updatedAt: new Date().toISOString(),
    };
    const counts = contributionTagsFromState(state);
    const teach = counts.find((c) => c.wordId === "teach");
    assert.ok(teach);
    assert.equal(teach.count, 2);
    assert.deepEqual(overlappingWords(counts).map((c) => c.wordId), ["teach"]);
  });

  it("counts change overlap across story2, story3, d_praise", () => {
    const state = emptyWhyState();
    state.stories["2"] = {
      ...state.stories["2"],
      secondaryOptionId: "out_ease",
      skipped: false,
    };
    state.stories["3"] = {
      ...state.stories["3"],
      secondaryOptionId: "want_ease",
      skipped: false,
    };
    state.answers.d_praise = {
      questionId: "d_praise",
      selectedOptionIds: ["helped"],
      updatedAt: new Date().toISOString(),
    };
    const counts = changeTagsFromState(state);
    const ease = counts.find((c) => c.wordId === "ease");
    assert.ok(ease);
    assert.equal(ease.count, 3);
  });

  it("returns empty overlap when tags never repeat (no failure)", () => {
    const state = emptyWhyState();
    state.stories["1"] = { ...state.stories["1"], primaryOptionId: "act_teach", skipped: false };
    state.stories["2"] = { ...state.stories["2"], primaryOptionId: "act_make", skipped: false };
    state.answers.d_money = {
      questionId: "d_money",
      selectedOptionIds: ["listen"],
      updatedAt: new Date().toISOString(),
    };
    assert.equal(overlappingWords(contributionTagsFromState(state)).length, 0);
    assert.ok(contributionTagsFromState(state).length >= 3);
  });
});
