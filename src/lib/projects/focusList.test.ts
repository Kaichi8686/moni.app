import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeCoachingContext, parseCoachingContext } from "./coachingContext";
import { groupFocusList, pickReminder, type FocusItem } from "./focusList";

const item = (id: string, bucket: FocusItem["bucket"], placedAt: string, doneAt?: string): FocusItem => ({
  id,
  text: id,
  bucket,
  createdAt: "2027-01-01",
  placedAt,
  ...(doneAt ? { doneAt } : {}),
});

test("3つに分け、移したものは一番下、終わったものは新しい順", () => {
  const list = [
    item("moved", "now", "2027-01-05"),
    item("first", "now", "2027-01-02"),
    item("later", "next", "2027-01-02"),
    item("problem", "issue", "2027-01-02"),
    item("d1", "now", "2027-01-01", "2027-01-03"),
    item("d2", "issue", "2027-01-01", "2027-01-04"),
  ];
  const groups = groupFocusList(Object.fromEntries(list.map((one) => [one.id, one])));
  const ids = (items: FocusItem[]) => items.map((one) => one.id);
  assert.deepEqual(ids(groups.now), ["first", "moved"]);
  assert.deepEqual(ids(groups.next), ["later"]);
  assert.deepEqual(ids(groups.issue), ["problem"]);
  assert.deepEqual(ids(groups.done), ["d2", "d1"]);
});

test("保存は1件ずつ。ほかの人が足したものや、ほかの設定を消さない", () => {
  const mine = item("mine", "now", "2027-01-01");
  const theirs = item("theirs", "issue", "2027-01-01");
  const stored = parseCoachingContext({ dreamStatement: "ゴール", focusList: { theirs } });
  const added = mergeCoachingContext(stored, { focusList: { mine } });
  assert.deepEqual(Object.keys(added.focusList ?? {}).sort(), ["mine", "theirs"]);
  assert.equal(added.dreamStatement, "ゴール");
  const removed = mergeCoachingContext(added, { focusList: { mine: null } });
  assert.deepEqual(parseCoachingContext(JSON.parse(JSON.stringify(removed))).focusList, { theirs });
});

test("1週間触っていないものを1つだけ思い出させ、答えたら次の日まで出さない", () => {
  const now = Date.parse("2027-01-20T12:00:00Z");
  const pick = (...list: FocusItem[]) => pickReminder(Object.fromEntries(list.map((one) => [one.id, one])), now)?.id;
  const old = item("old", "issue", "2027-01-02T00:00:00Z");
  const older = item("older", "next", "2027-01-01T00:00:00Z");
  assert.equal(pick(old, older), "older");
  assert.equal(pick(item("new", "next", "2027-01-15T00:00:00Z")), undefined);
  assert.equal(pick(item("doing", "now", "2027-01-01T00:00:00Z")), undefined);
  assert.equal(pick(item("done", "issue", "2027-01-01T00:00:00Z", "2027-01-02T00:00:00Z")), undefined);
  assert.equal(pick(old, { ...older, seenAt: "2027-01-20T09:00:00Z" }), undefined);
  assert.equal(pick(old, { ...older, seenAt: "2027-01-18T09:00:00Z" }), "old");
});
