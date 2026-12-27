import assert from "node:assert/strict";
import { test } from "node:test";
import { promptsAfterStep } from "./stepPrompts";

const base = { hasWhy: false, hasWaypoint: false, hasOpenWaypoint: false, completedSteps: 0, askedAtCompleted: 0 };

test("まだ1つも終えていなければ何も聞かない", () => {
  assert.deepEqual(promptsAfterStep(base), []);
});

test("最初のステップを終えたら Why だけを聞く", () => {
  assert.deepEqual(promptsAfterStep({ ...base, completedSteps: 1 }), ["why"]);
});

test("2つ終えて中間地点がなければ、中間地点を聞く", () => {
  assert.deepEqual(promptsAfterStep({ ...base, hasWhy: true, completedSteps: 2 }), ["waypoint"]);
});

test("Why をあとにした人には、次に Why から聞く", () => {
  assert.deepEqual(promptsAfterStep({ ...base, completedSteps: 2 }), ["why", "waypoint"]);
});

test("中間地点をあとにしたら、2つ進むまで聞かない", () => {
  const later = { ...base, hasWhy: true, askedAtCompleted: 2 };
  assert.deepEqual(promptsAfterStep({ ...later, completedSteps: 3 }), []);
  assert.deepEqual(promptsAfterStep({ ...later, completedSteps: 4 }), ["waypoint"]);
});

test("中間地点があれば、向かっているかを聞く。全部着いていれば聞かない", () => {
  const set = { ...base, hasWhy: true, hasWaypoint: true, completedSteps: 2 };
  assert.deepEqual(promptsAfterStep({ ...set, hasOpenWaypoint: true }), ["waypointCheck"]);
  assert.deepEqual(promptsAfterStep(set), []);
});
