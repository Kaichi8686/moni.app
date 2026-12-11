import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { NEAR_HORIZON_STEP_LIMIT, partitionNearHorizon } from "@/lib/roadmap/nearHorizon";

function phase(id: string, order: number, sideOf?: string) {
  return {
    id,
    title: id,
    status: "planned" as const,
    order,
    sideOf,
  };
}

describe("partitionNearHorizon", () => {
  it("uses first two main phases as near steps when waypoint ids are empty", () => {
    const phases = [phase("a", 0), phase("b", 1), phase("c", 2), phase("d", 3)];
    const result = partitionNearHorizon(phases, undefined);
    assert.deepEqual(
      result.nearSteps.map((p) => p.id),
      ["a", "b"],
    );
    assert.deepEqual(
      result.waypoints.map((p) => p.id),
      ["c", "d"],
    );
    assert.deepEqual(result.overflowSteps, []);
    assert.equal(NEAR_HORIZON_STEP_LIMIT, 2);
  });

  it("respects explicit waypoint ids and caps near steps at 2", () => {
    const phases = [phase("a", 0), phase("b", 1), phase("c", 2), phase("d", 3), phase("e", 4)];
    const result = partitionNearHorizon(phases, ["d", "e"]);
    assert.deepEqual(
      result.nearSteps.map((p) => p.id),
      ["a", "b"],
    );
    assert.deepEqual(
      result.overflowSteps.map((p) => p.id),
      ["c"],
    );
    assert.deepEqual(
      result.waypoints.map((p) => p.id),
      ["d", "e"],
    );
  });

  it("ignores side branches", () => {
    const phases = [phase("a", 0), phase("side", 1, "a"), phase("b", 2)];
    const result = partitionNearHorizon(phases, undefined);
    assert.deepEqual(
      result.nearSteps.map((p) => p.id),
      ["a", "b"],
    );
    assert.deepEqual(result.waypoints, []);
  });
});
