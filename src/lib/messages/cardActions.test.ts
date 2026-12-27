import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { applyCardAction, isScheduledMessage } from "@/lib/messages/cardActions";

const ctx = { userId: "u2", userName: "佐藤", senderId: "u1", isDirect: true };

describe("予定送信の完了", () => {
  it("受け取った人も完了にでき、もう一度押すと戻る", () => {
    const done = applyCardAction("text", { scheduled: true }, { type: "schedule_toggle" }, { ...ctx, isScheduled: true });
    assert.ok(done.ok);
    assert.equal(done.metadata.done, true);
    assert.equal(done.metadata.done_by_name, "佐藤");
    const undone = applyCardAction("text", done.metadata, { type: "schedule_toggle" }, { ...ctx, isScheduled: true });
    assert.ok(undone.ok);
    assert.equal(undone.metadata.done, false);
    assert.equal(undone.metadata.done_by_name, undefined);
  });
  it("ふつうのメッセージや、ほかのカードには使えない", () => {
    assert.equal(applyCardAction("text", {}, { type: "schedule_toggle" }, ctx).ok, false);
    assert.equal(applyCardAction("task_card", {}, { type: "schedule_toggle" }, { ...ctx, isScheduled: true }).ok, false);
  });
  it("前の版で予約したものも予定と分かる", () => {
    assert.equal(isScheduledMessage({}, "2026-01-01T00:00:00Z"), true);
    assert.equal(isScheduledMessage({}, undefined), false);
  });
});
