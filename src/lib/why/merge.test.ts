import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mergeWhyStates } from "@/lib/why/merge";
import { emptyWhyState } from "@/lib/why/storage";
import { confirmedAxisText } from "@/lib/why/labels";

function confirmedState(contribution: string, impact: string, confirmedAt: string, version = 1) {
  const state = emptyWhyState();
  state.statement = {
    contribution,
    impact,
    who: "家族",
    avoid: "",
    confirmedAt,
    version,
    history: [],
    rereadAt: null,
    rereadResponse: null,
  };
  state.phase = "complete";
  state.completedAt = confirmedAt;
  state.currentStepId = "done";
  return state;
}

describe("mergeWhyStates", () => {
  it("keeps a confirmed remote why when the other device is unfinished", () => {
    const remote = confirmedState("支える", "安心できる", "2026-12-01T00:00:00.000Z");
    const local = emptyWhyState();
    local.beneficiaries = { optionIds: ["family"], otherText: "" };
    const merged = mergeWhyStates(local, remote);
    assert.equal(confirmedAxisText(merged), confirmedAxisText(remote));
    assert.equal(merged.statement?.confirmedAt, remote.statement?.confirmedAt);
  });

  it("keeps a confirmed local why when remote is empty", () => {
    const local = confirmedState("支える", "安心できる", "2026-12-01T00:00:00.000Z");
    const merged = mergeWhyStates(local, emptyWhyState());
    assert.equal(merged.statement?.confirmedAt, local.statement?.confirmedAt);
  });

  it("keeps the later confirmed sentence when both devices confirmed", () => {
    const earlier = confirmedState("支える", "安心できる", "2026-12-01T00:00:00.000Z", 1);
    const later = confirmedState("寄り添う", "話せる", "2026-12-10T00:00:00.000Z", 2);
    const merged = mergeWhyStates(earlier, later);
    assert.equal(merged.statement?.contribution, "寄り添う");
  });
});
