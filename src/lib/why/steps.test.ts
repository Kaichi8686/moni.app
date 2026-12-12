import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { emptyWhyState, upsertAnswer } from "@/lib/why/storage";
import {
  findResumeStepId,
  hasIncompleteWhy,
  nextStepId,
  prevStepId,
  progressRatio,
  stepById,
} from "@/lib/why/steps";

describe("why steps v2", () => {
  it("starts at intro then walks q0 through words then write", () => {
    let state = emptyWhyState();
    assert.equal(state.currentStepId, "intro");
    assert.equal(nextStepId(state), "q0");

    state = { ...state, currentStepId: "q0" };
    assert.equal(nextStepId(state), "q1");

    state = { ...state, currentStepId: "q7_fact" };
    state = upsertAnswer(state, "q7_field", ["education"]);
    assert.equal(nextStepId(state), "q7_reason");

    state = { ...state, currentStepId: "q8" };
    assert.equal(nextStepId(state), "words");
    assert.equal(prevStepId(state), "q7_reason");

    state = { ...state, currentStepId: "words" };
    assert.equal(nextStepId(state), "write:who");
  });

  it("has intro/words/paused and no legacy cause steps", () => {
    assert.equal(stepById("cause:x"), undefined);
    assert.equal(stepById("cases"), undefined);
    assert.equal(stepById("session_break"), undefined);
    assert.ok(stepById("intro"));
    assert.ok(stepById("q0"));
    assert.ok(stepById("words"));
    assert.ok(stepById("paused"));
    assert.ok(stepById("q7_fact"));
  });

  it("progress increases along the flow", () => {
    const a = emptyWhyState();
    const b = { ...a, currentStepId: "q4" };
    const c = { ...a, currentStepId: "write:who" };
    assert.ok(progressRatio(b) > progressRatio(a));
    assert.ok(progressRatio(c) > progressRatio(b));
  });

  it("resumes from resumeStepId after pause", () => {
    const state = {
      ...emptyWhyState(),
      currentStepId: "paused",
      resumeStepId: "q3",
      phase: "paused" as const,
      beneficiaries: { optionIds: ["children"], otherText: "" },
    };
    assert.equal(findResumeStepId(state), "q3");
    assert.equal(nextStepId(state), "q3");
    assert.equal(hasIncompleteWhy(state), true);
  });

  it("treats fresh intro as not incomplete", () => {
    assert.equal(hasIncompleteWhy(emptyWhyState()), false);
  });
});
