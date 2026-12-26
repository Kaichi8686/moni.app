import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  canOpenSubgoals,
  findSimilarChallenge,
  groupsReady,
  normalizeChallengeText,
} from "@/lib/projects/goalJourneyRules";

describe("goal journey rules", () => {
  it("opens subgoals only after two endorsements", () => {
    assert.equal(canOpenSubgoals(1), false);
    assert.equal(canOpenSubgoals(2), true);
  });

  it("requires every endorsed member in a non-empty group", () => {
    const result = groupsReady({
      subgoalIds: ["a", "b"],
      endorsedIds: ["u1", "u2", "u3"],
      memberships: [
        { subgoalId: "a", userId: "u1" },
        { subgoalId: "b", userId: "u2" },
      ],
    });
    assert.equal(result.ready, false);
    assert.deepEqual(result.unassignedIds, ["u3"]);
    assert.deepEqual(result.emptySubgoalIds, []);
  });

  it("treats overlapping challenge text as similar", () => {
    assert.equal(normalizeChallengeText(" 続かない。 "), "続かない");
    const hit = findSimilarChallenge("なんか続かない", [
      { id: "1", title: "練習が続かない" },
    ]);
    assert.equal(hit, null);
    const same = findSimilarChallenge("続かない", [{ id: "1", title: "練習が続かない" }]);
    assert.equal(same?.id, "1");
  });
});
