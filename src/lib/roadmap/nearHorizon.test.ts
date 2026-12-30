import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  backfillWaypointReached,
  firstOpenWaypoint,
  partitionNearHorizon,
  reachedStepsForWaypoint,
} from "@/lib/roadmap/nearHorizon";

function phase(id: string, order: number, status: string = "planned", sideOf?: string) {
  return { id, title: id, status, order, sideOf };
}

const ids = (list: { id: string }[]) => list.map((p) => p.id);

describe("partitionNearHorizon", () => {
  it("allows more than 2 steps and no waypoints when none are set", () => {
    const phases = [phase("a", 0, "completed"), phase("b", 1), phase("c", 2), phase("d", 3)];
    const result = partitionNearHorizon(phases, undefined);
    assert.deepEqual(ids(result.nearSteps), ["a", "b", "c", "d"]);
    assert.deepEqual(result.waypoints, []);
    assert.equal(result.activeSegment, 0);
    assert.deepEqual(result.overflowSteps, []);
  });

  it("puts every step before the first open waypoint", () => {
    const phases = [phase("a", 0, "completed"), phase("b", 1), phase("c", 2), phase("w1", 3), phase("w2", 4)];
    const result = partitionNearHorizon(phases, ["w1", "w2"]);
    assert.deepEqual(ids(result.waypoints), ["w1", "w2"]);
    assert.equal(result.activeSegment, 0);
    assert.deepEqual(result.segments.map(ids), [["a", "b", "c"], [], []]);
  });

  it("moves new steps between waypoint 1 and 2 after waypoint 1 is reached", () => {
    const phases = [
      phase("a", 0, "completed"),
      phase("b", 1, "completed"),
      phase("w1", 2, "completed"),
      phase("w2", 3),
      phase("c", 4, "completed"),
      phase("d", 5),
      phase("e", 6),
    ];
    const result = partitionNearHorizon(phases, ["w1", "w2"], { w1: ["a", "b"] });
    assert.equal(result.activeSegment, 1);
    assert.deepEqual(result.segments.map(ids), [["a", "b"], ["c", "d", "e"], []]);
    assert.deepEqual(ids(result.nearSteps), ["c", "d", "e"]);
  });

  it("keeps unfinished leftovers in the current section", () => {
    const phases = [phase("a", 0, "completed"), phase("b", 1), phase("w1", 2, "completed"), phase("w2", 3)];
    const result = partitionNearHorizon(phases, ["w1", "w2"], { w1: ["a"] });
    assert.deepEqual(result.segments.map(ids), [["a"], ["b"], []]);
  });

  it("places old finished steps before an unrecorded reached waypoint", () => {
    const phases = [phase("a", 0, "completed"), phase("w1", 1, "completed"), phase("w2", 2), phase("b", 3)];
    const result = partitionNearHorizon(phases, ["w1", "w2"]);
    assert.deepEqual(result.segments.map(ids), [["a"], ["b"], []]);
    assert.deepEqual(backfillWaypointReached(phases, ["w1", "w2"], undefined), { w1: ["a"] });
    assert.equal(backfillWaypointReached(phases, ["w1", "w2"], { w1: ["a"] }), null);
  });

  it("records finished steps of the current section when a waypoint is reached", () => {
    const phases = [phase("a", 0, "completed"), phase("b", 1), phase("w1", 2), phase("w2", 3)];
    assert.deepEqual(reachedStepsForWaypoint(phases, ["w1", "w2"], undefined, "w1"), { w1: ["a"] });
  });

  it("returns the first open waypoint", () => {
    const wps = [phase("w1", 0, "completed"), phase("w2", 1)];
    assert.equal(firstOpenWaypoint(wps)?.id, "w2");
  });
});

describe("steps planned for a later section", () => {
  const planned = { w1: ["b"] };

  it("keeps them after their waypoint until it is reached, then makes them current", () => {
    const phases = [phase("a", 0), phase("b", 1), phase("w1", 2), phase("w2", 3)];
    assert.deepEqual(partitionNearHorizon(phases, ["w1", "w2"], undefined, planned).segments.map(ids), [["a"], ["b"], []]);
    const arrived = [phase("a", 0, "completed"), phase("b", 1), phase("w1", 2, "completed"), phase("w2", 3)];
    const result = partitionNearHorizon(arrived, ["w1", "w2"], { w1: ["a"] }, planned);
    assert.deepEqual(result.segments.map(ids), [["a"], ["b"], []]);
    assert.deepEqual(ids(result.nearSteps), ["b"]);
  });

  it("falls back to the current section when the waypoint is deleted or already passed", () => {
    const phases = [phase("a", 0), phase("b", 1), phase("w2", 3)];
    assert.deepEqual(partitionNearHorizon(phases, ["w2"], undefined, planned).segments.map(ids), [["a", "b"], []]);
    const passed = [phase("b", 1), phase("w1", 2, "completed"), phase("w2", 3, "completed")];
    assert.deepEqual(partitionNearHorizon(passed, ["w1", "w2"], { w1: [], w2: [] }, planned).segments.map(ids), [[], [], ["b"]]);
  });

  it("records only the current section when a waypoint is reached", () => {
    const phases = [phase("a", 0, "completed"), phase("b", 1, "completed"), phase("w1", 2), phase("w2", 3)];
    assert.deepEqual(reachedStepsForWaypoint(phases, ["w1", "w2"], undefined, "w1", planned), { w1: ["a"] });
  });
});
