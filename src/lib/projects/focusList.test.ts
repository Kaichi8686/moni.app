import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeCoachingContext, parseCoachingContext } from "./coachingContext";
import { groupFocusList, type FocusItem } from "./focusList";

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
