import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  dueLabel,
  hasMissionStartArrived,
  isMissionDoing,
  projectGoalDateKey,
  otherOwnerId,
  sortDoingMissions,
  sortTodoMissions,
} from "@/lib/workspace/missionHelpers";
import { mapIssueRow, type IssueRowDb } from "@/lib/workspace/mapRows";

describe("dueLabel", () => {
  const label = (days: number) => {
    const due = new Date();
    due.setDate(due.getDate() + days);
    return dueLabel(due.toISOString(), (ja) => ja);
  };

  it("always counts the days left", () => {
    assert.deepEqual(label(1), { text: "あと1日", urgent: true });
    assert.deepEqual(label(2), { text: "あと2日", urgent: false });
    assert.deepEqual(label(30), { text: "あと30日", urgent: false });
  });

  it("keeps today and overdue apart", () => {
    assert.deepEqual(label(0), { text: "今日まで", urgent: true });
    assert.deepEqual(label(-3), { text: "3日すぎてる", urgent: true });
    assert.equal(dueLabel(null, (ja) => ja), null);
  });
});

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

describe("doing several missions at once", () => {
  const row = (id: string, status: string, extra: Partial<IssueRowDb> = {}) =>
    mapIssueRow({
      id,
      title: id,
      status,
      priority: "medium",
      assignee_id: null,
      project_id: "p",
      phase_id: "s",
      due_date: null,
      created_at: `2026-12-0${id.length}T00:00:00Z`,
      updated_at: "2026-12-01T00:00:00Z",
      description: null,
      labels: [],
      ...extra,
    } as IssueRowDb);

  it("has no due date until a sized mission is started", () => {
    const due = { due_date: "2026-12-25T00:00:00+09:00", labels: ["size:2"] };
    assert.equal(row("a", "todo", due).dueDate, undefined);
    assert.equal(row("a", "in_progress", due).dueDate, due.due_date);
    assert.equal(row("a", "todo", { ...due, labels: [] }).dueDate, due.due_date);
  });

  it("counts only started, unsubmitted missions as doing", () => {
    assert.equal(isMissionDoing(row("a", "in_progress")), true);
    assert.equal(isMissionDoing(row("a", "todo")), false);
    assert.equal(isMissionDoing(row("a", "done")), false);
  });

  it("separates missions that only other members own", () => {
    const members = new Set(["u", "v"]);
    assert.equal(otherOwnerId(row("a", "todo", { assignee_id: "v" }), "u", members), "v");
    assert.equal(otherOwnerId(row("a", "todo", { assignee_ids: ["v", "u"] }), "u", members), null);
    assert.equal(otherOwnerId(row("a", "todo"), "u", members), null);
    assert.equal(otherOwnerId(row("a", "todo", { assignee_id: "left" }), "u", members), null);
  });

  it("puts mine first while doing, and keeps undated ones in the order they were added", () => {
    const early = "2026-12-20T00:00:00+09:00";
    const doing = [row("other", "in_progress", { due_date: early }), row("me", "in_progress", { assignee_id: "u" })];
    assert.deepEqual(sortDoingMissions(doing, "u").map((issue) => issue.id), ["me", "other"]);
    const todo = [row("zzz", "todo"), row("yy", "todo"), row("dated", "todo", { due_date: early })];
    assert.deepEqual(sortTodoMissions(todo).map((issue) => issue.id), ["dated", "yy", "zzz"]);
  });
});
