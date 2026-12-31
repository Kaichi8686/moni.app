import assert from "node:assert/strict";
import { test } from "node:test";
import { missionTeamConversationId, missionTeamToAdd } from "./missionTeamId";

const ISSUE = "3f0c1a52-6a0e-4c1b-9d5e-0a1b2c3d4e5f";

test("同じミッションなら同じ会話ID、違えば別のIDになる", () => {
  const id = missionTeamConversationId(ISSUE);
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(missionTeamConversationId(ISSUE.toUpperCase()), id);
  assert.notEqual(missionTeamConversationId(ISSUE.replace("3f", "4f")), id);
});

test("はじめはやる人全員、あとからは足りない人だけを足す", () => {
  const base = { callerId: "a", peopleIds: ["a", "b", "c"], leftIds: [] };
  assert.deepEqual(missionTeamToAdd({ ...base, currentIds: [] }), ["a", "b", "c"]);
  assert.deepEqual(missionTeamToAdd({ ...base, currentIds: ["a", "b"] }), ["c"]);
});

test("抜けた人は、本人が押したときだけ戻る", () => {
  const base = { peopleIds: ["a", "b"], leftIds: ["b"] };
  assert.deepEqual(missionTeamToAdd({ ...base, callerId: "a", currentIds: ["a"] }), []);
  assert.deepEqual(missionTeamToAdd({ ...base, callerId: "b", currentIds: ["a"] }), ["b"]);
});
