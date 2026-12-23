import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  dueKeyForSize,
  isLongerThanMission,
  missionSizeFromLabels,
  missionDueInLabel,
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

  it("counts the due date from the day it starts, across the new year", () => {
    assert.equal(dueKeyForSize(2, now), "2026-12-30");
    assert.equal(dueKeyForSize(7, now), "2027-01-04");
  });

  it("says when it is due, not how big it is", () => {
    const ja = (text: string) => text;
    assert.deepEqual(([2, 3, 7] as const).map((size) => missionDueInLabel(size, ja)), ["2日後", "3日後", "1週間後"]);
  });

  it("flags only what is longer than a week", () => {
    assert.equal(isLongerThanMission("2027-01-04", now), false);
    assert.equal(isLongerThanMission("2027-01-05", now), true);
    assert.equal(isLongerThanMission("", now), false);
  });
});
