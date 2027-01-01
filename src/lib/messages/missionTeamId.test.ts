import assert from "node:assert/strict";
import { test } from "node:test";
import { missionTeamConversationId, missionTeamMembers } from "./missionTeamId";

const ISSUE = "3f0c1a52-6a0e-4c1b-9d5e-0a1b2c3d4e5f";

test("同じミッションなら同じ会話ID、違えば別のIDになる", () => {
  const id = missionTeamConversationId(ISSUE);
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(missionTeamConversationId(ISSUE.toUpperCase()), id);
  assert.notEqual(missionTeamConversationId(ISSUE.replace("3f", "4f")), id);
});

test("選んだ人と自分だけを入れる", () => {
  assert.deepEqual(missionTeamMembers("a", ["a", "b", "c"], ["c"]), ["a", "c"]);
  assert.deepEqual(missionTeamMembers("a", ["a", "b", "c"], undefined), ["a", "b", "c"]);
});

test("やる人ではない人は、選ばれていても入れない", () => {
  assert.deepEqual(missionTeamMembers("a", ["a", "b"], ["b", "x", 1]), ["a", "b"]);
});
