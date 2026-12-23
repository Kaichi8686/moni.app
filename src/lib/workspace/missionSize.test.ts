import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  chainDueKeys,
  dueKeyForSize,
  isLongerThanMission,
  missionSizeFromLabels,
  withMissionSizeLabel,
} from "@/lib/workspace/missionSize";

const now = new Date(2026, 11, 28, 21, 0);

describe("mission size", () => {
  it("round-trips through labels without touching the others", () => {
    const labels = withMissionSizeLabel(["roadmap", "genre:think", "size:2"], 7);
    assert.deepEqual(labels, ["roadmap", "genre:think", "size:7"]);
    assert.equal(missionSizeFromLabels(labels), 7);
    assert.equal(missionSizeFromLabels(["size:40"]), null);
    assert.equal(missionSizeFromLabels([]), null);
  });

  it("stacks due dates in order, across the new year", () => {
    assert.deepEqual(chainDueKeys([2, 3, 7], [], now), ["2026-12-30", "2027-01-02", "2027-01-09"]);
    assert.equal(dueKeyForSize(2, now), "2026-12-30");
  });

  it("continues after the missions that are still open, but never from the past", () => {
    const open = new Date(2027, 0, 5, 12).toISOString();
    assert.deepEqual(chainDueKeys([2], [open, null], now), ["2027-01-07"]);
    assert.deepEqual(chainDueKeys([2], [new Date(2026, 10, 1).toISOString()], now), ["2026-12-30"]);
    assert.deepEqual(chainDueKeys([2], [new Date(2027, 2, 1).toISOString()], now), ["2026-12-30"]);
  });

  it("flags only what is longer than a week", () => {
    assert.equal(isLongerThanMission("2027-01-04", now), false);
    assert.equal(isLongerThanMission("2027-01-05", now), true);
    assert.equal(isLongerThanMission("", now), false);
  });
});
