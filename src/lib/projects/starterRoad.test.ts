import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeCoachingContext, parseCoachingContext } from "./coachingContext";
import { shouldShowStarterRoad, starterStates } from "./starterRoad";

const empty = { idea: "", goal: "", why: "", who: "", skipped: [], phaseCount: 0, issueCount: 0 };

test("作った直後は1マス目から", () => {
  assert.equal(shouldShowStarterRoad(empty), true);
  assert.deepEqual(starterStates(empty), { idea: "current", goal: "todo", who: "todo", step: "todo" });
});

test("飛ばしたマスの次が、いまのマスになる", () => {
  assert.deepEqual(starterStates({ ...empty, idea: "告知アプリ", skipped: ["goal"] }), {
    idea: "done",
    goal: "skipped",
    who: "current",
    step: "todo",
  });
});

test("飛ばしたあとで書いたら、終わったことにする", () => {
  assert.equal(starterStates({ ...empty, goal: "公開できている", skipped: ["goal"] }).goal, "done");
});

test("すでに動いているプロジェクトには出さない", () => {
  assert.equal(shouldShowStarterRoad({ ...empty, phaseCount: 1 }), false);
  assert.equal(shouldShowStarterRoad({ ...empty, issueCount: 1 }), false);
  assert.equal(shouldShowStarterRoad({ ...empty, goal: "a", why: "b" }), false);
  assert.equal(shouldShowStarterRoad({ ...empty, goal: "a" }), true);
});

test("選んだ人と飛ばしたマスは、保存しても残る", () => {
  const saved = mergeCoachingContext({ starterSkipped: ["idea"] }, { starterWho: "地域の人" });
  const parsed = parseCoachingContext(JSON.parse(JSON.stringify(saved)));
  assert.equal(parsed.starterWho, "地域の人");
  assert.deepEqual(parsed.starterSkipped, ["idea"]);
});
