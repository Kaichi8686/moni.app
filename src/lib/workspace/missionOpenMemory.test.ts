import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sortByLastOpened, withMissionOpened } from "@/lib/workspace/missionOpenMemory";

describe("missionOpenMemory", () => {
  it("puts the most recently opened first and keeps the rest in order", () => {
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    let times = withMissionOpened({}, "b", 1);
    times = withMissionOpened(times, "d", 2);
    assert.deepEqual(sortByLastOpened(items, times).map((item) => item.id), ["d", "b", "a", "c"]);
    times = withMissionOpened(times, "b", 3);
    assert.deepEqual(sortByLastOpened(items, times).map((item) => item.id), ["b", "d", "a", "c"]);
  });

  it("forgets the oldest ones", () => {
    let times = {};
    for (let index = 0; index < 70; index += 1) times = withMissionOpened(times, `m${index}`, index + 1);
    assert.equal(Object.keys(times).length, 60);
    assert.equal("m0" in times, false);
    assert.equal("m69" in times, true);
  });
});
