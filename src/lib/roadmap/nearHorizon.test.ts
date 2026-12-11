import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  NEAR_HORIZON_STEP_LIMIT,
  firstOpenWaypoint,
  nearHorizonSlotsLeft,
  partitionNearHorizon,
} from "@/lib/roadmap/nearHorizon";

function phase(id: string, order: number, status: string = "planned", sideOf?: string) {
  return {
    id,
    title: id,
    status,
    order,
    sideOf,
  };
}

describe("partitionNearHorizon", () => {
  it("prefers open phases for the near window when waypoint ids are empty", () => {
    const phases = [
      phase("a", 0, "completed"),
      phase("b", 1, "completed"),
      phase("c", 2, "planned"),
      phase("d", 3, "planned"),
      phase("e", 4, "planned"),
    ];
    const result = partitionNearHorizon(phases, undefined);
    assert.deepEqual(
      result.nearSteps.map((p) => p.id),
      ["c", "d"],
    );
    assert.deepEqual(
      result.waypoints.map((p) => p.id),
      ["e"],
    );
    assert.deepEqual(
      result.overflowSteps.map((p) => p.id),
      ["e"],
    );
    assert.equal(NEAR_HORIZON_STEP_LIMIT, 2);
  });

  it("fills near window with recent completed when fewer than 2 are open", () => {
    const phases = [phase("a", 0, "completed"), phase("b", 1, "completed"), phase("c", 2, "in_progress")];
    const result = partitionNearHorizon(phases, undefined);
    assert.deepEqual(
      result.nearSteps.map((p) => p.id),
      ["b", "c"],
    );
    assert.deepEqual(result.waypoints, []);
  });

  it("respects explicit waypoint ids and caps open near steps at 2", () => {
    const phases = [
      phase("a", 0),
      phase("b", 1),
      phase("c", 2),
      phase("d", 3),
      phase("e", 4),
    ];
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
    const phases = [phase("a", 0), phase("side", 1, "planned", "a"), phase("b", 2)];
    const result = partitionNearHorizon(phases, undefined);
    assert.deepEqual(
      result.nearSteps.map((p) => p.id),
      ["a", "b"],
    );
    assert.deepEqual(result.waypoints, []);
  });

  it("reports open slots and first open waypoint", () => {
    const phases = [phase("a", 0, "completed"), phase("b", 1, "in_progress"), phase("w", 2, "planned")];
    assert.equal(nearHorizonSlotsLeft(phases, ["w"]), 1);
    const { waypoints } = partitionNearHorizon(phases, ["w"]);
    assert.equal(firstOpenWaypoint(waypoints)?.id, "w");
  });
});
