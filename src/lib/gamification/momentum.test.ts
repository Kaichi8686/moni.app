import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  bestStreak,
  computePersonalRecord,
  computeProjectMomentum,
  previousMonth,
  topOfMonth,
  type MomentumEvent,
} from "@/lib/gamification/momentum";
import { isSkinUnlocked } from "@/lib/project-office/skins";

const NOW = new Date("2026-12-30T12:00:00+09:00");
const ev = (day: string, userId = "a", kind = "issue_done", projectId = "p"): MomentumEvent => ({
  projectId,
  userId,
  kind,
  createdAt: new Date(`${day}T10:00:00+09:00`).toISOString(),
});

describe("computeProjectMomentum", () => {
  it("keeps yesterday's streak alive until today ends", () => {
    const m = computeProjectMomentum([ev("2026-12-28"), ev("2026-12-29", "b")], ["a", "b"], NOW);
    assert.equal(m.streak, 2);
    assert.equal(m.doneToday, false);
    assert.equal(m.memberStreaks.b, 1);
    assert.equal(m.memberStreaks.a, 0);
  });
  it("breaks after a missed day but remembers the best", () => {
    const m = computeProjectMomentum(["2026-12-20", "2026-12-21", "2026-12-22"].map((d) => ev(d)), ["a"], NOW);
    assert.equal(m.streak, 0);
    assert.equal(m.best, 3);
  });
  it("uses Japan days and ignores joins and comments", () => {
    const lateUtc = { ...ev("2026-12-30"), createdAt: "2026-12-29T15:30:00Z" };
    const m = computeProjectMomentum([lateUtc, ev("2026-12-29", "b", "member")], ["a", "b"], NOW);
    assert.deepEqual([...m.activeToday], ["a"]);
    assert.equal(m.streak, 1);
    assert.deepEqual(m.week.map((d) => d.done), [false, false, false, false, false, false, true]);
  });
  it("counts streaks across month ends", () => {
    assert.equal(bestStreak(new Set(["2026-11-30", "2026-12-01", "2026-12-02"])), 3);
    assert.equal(previousMonth("2026-01"), "2025-12");
  });
});

describe("employee of the month", () => {
  const events = [ev("2026-11-02"), ev("2026-11-03"), ev("2026-11-04", "b", "phase")];
  it("weighs a roadmap step above missions, shares ties, skips solo projects and ex-members", () => {
    assert.deepEqual(topOfMonth(events, "2026-11", ["a", "b"]), ["b"]);
    assert.deepEqual(topOfMonth([ev("2026-11-02"), ev("2026-11-02", "b")], "2026-11", ["a", "b"]).sort(), ["a", "b"]);
    assert.deepEqual(topOfMonth(events, "2026-11", ["a"]), []);
    assert.deepEqual(topOfMonth(events, "2026-11", ["a", "c"]), ["a"]);
    assert.deepEqual(topOfMonth([], "2026-11", ["a", "b"]), []);
  });
  it("awards only finished months", () => {
    const all = [...events, ev("2026-12-01", "b")];
    assert.deepEqual(computePersonalRecord(all, "b", { p: ["a", "b"] }, NOW), { best: 1, awards: 1 });
    assert.deepEqual(computePersonalRecord(all, "a", { p: ["a", "b"] }, NOW), { best: 2, awards: 0 });
  });
});

describe("isSkinUnlocked", () => {
  it("gates by streak and by award", () => {
    assert.equal(isSkinUnlocked("tee_coral", { best: 0, awards: 0 }), true);
    assert.equal(isSkinUnlocked("hoodie_flame", { best: 2, awards: 0 }), false);
    assert.equal(isSkinUnlocked("hoodie_flame", { best: 3, awards: 0 }), true);
    assert.equal(isSkinUnlocked("shirt_award", { best: 99, awards: 0 }), false);
    assert.equal(isSkinUnlocked("shirt_award", { best: 0, awards: 1 }), true);
  });
});
