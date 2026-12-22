import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hasMissionStartArrived, projectGoalDateKey } from "@/lib/workspace/missionHelpers";

describe("hasMissionStartArrived", () => {
  it("allows clearing when no start date is set", () => {
    assert.equal(hasMissionStartArrived(undefined, new Date("2026-12-21T03:00:00Z")), true);
    assert.equal(hasMissionStartArrived(null, new Date("2026-12-21T03:00:00Z")), true);
    assert.equal(hasMissionStartArrived("", new Date("2026-12-21T03:00:00Z")), true);
  });

  it("blocks clearing before the Tokyo start day", () => {
    const now = new Date("2026-12-21T14:59:00Z"); // 2026-12-21 23:59 JST
    assert.equal(hasMissionStartArrived("2026-12-22T00:00:00+09:00", now), false);
    assert.equal(hasMissionStartArrived("2026-12-21T15:00:00.000Z", now), false);
  });

  it("allows clearing on and after the Tokyo start day", () => {
    const startMorning = new Date("2026-12-21T15:00:00Z"); // 2026-12-22 00:00 JST
    assert.equal(hasMissionStartArrived("2026-12-22T00:00:00+09:00", startMorning), true);
    assert.equal(hasMissionStartArrived("2026-12-21T15:00:00.000Z", startMorning), true);
    assert.equal(hasMissionStartArrived("2026-12-22T00:00:00+09:00", new Date("2026-12-23T01:00:00Z")), true);
  });
});

describe("projectGoalDateKey", () => {
  const createdAt = "2026-12-01T03:04:05.678+00:00";

  it("treats the created_at fallback as no goal date", () => {
    assert.equal(projectGoalDateKey({ startDate: createdAt, targetDate: createdAt, createdAt }), null);
    assert.equal(projectGoalDateKey({ startDate: createdAt, targetDate: "", createdAt }), null);
    assert.equal(projectGoalDateKey(null), null);
  });

  it("returns the saved goal date, and ignores one before the start date", () => {
    const startDate = "2026-12-01T00:00:00+00:00";
    assert.equal(projectGoalDateKey({ startDate, targetDate: "2027-01-30T00:00:00+00:00", createdAt }), "2027-01-30");
    assert.equal(projectGoalDateKey({ startDate, targetDate: "2026-11-01T00:00:00+00:00", createdAt }), null);
  });
});
