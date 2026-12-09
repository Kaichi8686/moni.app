import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { emptyWhyState, upsertAnswer } from "@/lib/why/storage";
import { nextStepId, prevStepId, progressRatio, stepById } from "@/lib/why/steps";

describe("why steps v2", () => {
  it("walks q0 through q8 then write", () => {
    let state = emptyWhyState();
    assert.equal(state.currentStepId, "q0");
    assert.equal(nextStepId(state), "q1");

    state = { ...state, currentStepId: "q7_fact" };
    state = upsertAnswer(state, "q7_field", ["education"]);
    assert.equal(nextStepId(state), "q7_reason");

    state = { ...state, currentStepId: "q8" };
    assert.equal(nextStepId(state), "write:who");
    assert.equal(prevStepId(state), "q7_reason");
  });

  it("has no cause/cases/session_break steps", () => {
    assert.equal(stepById("cause:x"), undefined);
    assert.equal(stepById("cases"), undefined);
    assert.equal(stepById("session_break"), undefined);
    assert.ok(stepById("q0"));
    assert.ok(stepById("q7_fact"));
  });

  it("progress increases along the flow", () => {
    const a = emptyWhyState();
    const b = { ...a, currentStepId: "q4" };
    const c = { ...a, currentStepId: "write:who" };
    assert.ok(progressRatio(b) > progressRatio(a));
    assert.ok(progressRatio(c) > progressRatio(b));
  });
});
