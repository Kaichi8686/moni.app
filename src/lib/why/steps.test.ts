import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { emptyWhyState, upsertAnswer } from "@/lib/why/storage";
import { isStepActive, nextStepId, stepById } from "@/lib/why/steps";
import { WHY_FACTS } from "@/lib/why/facts";

describe("why steps", () => {
  it("skips fact_unreal unless emotion is unreal", () => {
    const factId = WHY_FACTS[0]!.id;
    const unrealStep = stepById(`fact_unreal:${factId}`)!;
    let state = emptyWhyState();
    state = { ...state, currentStepId: `fact:${factId}` };
    state = upsertAnswer(state, `emotion:${factId}`, ["sadness"]);
    assert.equal(isStepActive(unrealStep, state), false);

    state = upsertAnswer(state, `emotion:${factId}`, ["unreal"]);
    assert.equal(isStepActive(unrealStep, state), true);
    assert.equal(nextStepId(state), `fact_unreal:${factId}`);
  });
});
