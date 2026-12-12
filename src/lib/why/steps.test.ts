import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { emptyWhyState } from "@/lib/why/storage";
import {
  formatAxisLine,
  hasIncompleteWhy,
  nextStepId,
  prevStepId,
  progressRatio,
  WHY_PROGRESS_STEPS,
} from "@/lib/why/steps";

describe("why axis steps", () => {
  it("orders session1 as intro → who → 3 stories → D → themes → axis", () => {
    const ids = WHY_PROGRESS_STEPS.map((s) => s.id);
    assert.deepEqual(ids, [
      "intro",
      "q0",
      "story:1",
      "story:2",
      "story:3",
      "d_money",
      "d_praise",
      "themes",
      "axis",
    ]);
  });

  it("advances and goes back along the progress chain", () => {
    const state = emptyWhyState();
    state.currentStepId = "q0";
    assert.equal(nextStepId(state), "story:1");
    state.currentStepId = "themes";
    assert.equal(prevStepId(state), "d_praise");
    assert.ok(progressRatio(state) > 0.5);
  });

  it("formats axis line without English template", () => {
    assert.equal(formatAxisLine("教える", "前に進む"), "教えることで、前に進むになってほしい");
  });

  it("detects incomplete when a story is started", () => {
    const state = emptyWhyState();
    assert.equal(hasIncompleteWhy(state), false);
    state.stories["1"].primaryOptionId = "act_teach";
    assert.equal(hasIncompleteWhy(state), true);
  });
});
