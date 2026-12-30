import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { moveItem, phaseOrderChanges } from "@/lib/roadmap/reorderRoad";

describe("moveItem", () => {
  it("moves forward and backward, and ignores positions outside the list", () => {
    assert.deepEqual(moveItem(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
    assert.deepEqual(moveItem(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
    assert.deepEqual(moveItem(["a", "b"], 0, 5), ["a", "b"]);
  });
});

describe("phaseOrderChanges", () => {
  it("swaps only the given steps and leaves waypoints between them in place", () => {
    const phases = [
      { id: "a", order: 0 },
      { id: "w1", order: 3 },
      { id: "b", order: 5 },
    ];
    assert.deepEqual(phaseOrderChanges(phases, ["b", "a"]), [
      { id: "b", order: 0 },
      { id: "a", order: 5 },
    ]);
  });

  it("returns nothing when the order is unchanged", () => {
    assert.deepEqual(phaseOrderChanges([{ id: "a", order: 1 }, { id: "b", order: 2 }], ["a", "b"]), []);
  });

  it("renumbers when orders collide", () => {
    const phases = [
      { id: "a", order: 0 },
      { id: "b", order: 0 },
      { id: "c", order: 1 },
    ];
    assert.deepEqual(phaseOrderChanges(phases, ["b", "a", "c"]), [
      { id: "a", order: 1 },
      { id: "c", order: 2 },
    ]);
  });
});
