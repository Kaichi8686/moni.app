import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mergeAxisStates } from "@/lib/axis-onboarding/merge";
import {
  archiveAndResetWhy,
  confirmRoot,
  emptyAxisState,
  finishRoot,
  statementLine,
} from "@/lib/axis-onboarding/storage";
import { REBUILD_MS } from "@/lib/axis-onboarding/whyLock";

const SENTENCE = "家族のそばで、誰かの一日を支える";
const OTHER = "地元の人の困りごとに、先に手を出す";

function confirmedState(text: string, confirmedAt: string, cleared: boolean) {
  let state = emptyAxisState();
  state = confirmRoot(state, { text, nickname: "みどり" });
  state = {
    ...state,
    why: state.why ? { ...state.why, confirmedAt } : state.why,
  };
  if (cleared) state = finishRoot(state, "家族");
  return state;
}

describe("mergeAxisStates", () => {
  it("keeps a confirmed remote why when the other device is unfinished", () => {
    const remote = confirmedState(SENTENCE, "2026-12-01T00:00:00.000Z", true);
    const local = emptyAxisState();
    local.overviewSeen = true;
    local.root = { ...local.root, future: "支える人", updatedAt: "2026-12-20T00:00:00.000Z" };
    const merged = mergeAxisStates(local, remote);
    assert.equal(statementLine(merged.why), SENTENCE);
    assert.equal(merged.why?.status, "confirmed");
    assert.equal(merged.masu[1].status, "cleared");
  });

  it("keeps a confirmed local why when remote is empty", () => {
    const local = confirmedState(SENTENCE, "2026-12-01T00:00:00.000Z", true);
    const merged = mergeAxisStates(local, emptyAxisState());
    assert.equal(statementLine(merged.why), SENTENCE);
    assert.equal(merged.phase, "complete");
  });

  it("keeps a rebuild that archived the previous sentence", () => {
    const remote = confirmedState(SENTENCE, "2026-11-01T00:00:00.000Z", true);
    const local = archiveAndResetWhy(remote);
    const merged = mergeAxisStates(local, remote);
    assert.equal(merged.why, null);
    assert.equal(merged.whyArchive.length, 1);
    assert.equal(merged.whyArchive[0]?.text, SENTENCE);
  });

  it("prefers the earlier confirmed sentence when both devices confirmed different text too soon", () => {
    const earlier = confirmedState(SENTENCE, "2026-12-01T00:00:00.000Z", true);
    const later = confirmedState(OTHER, "2026-12-10T00:00:00.000Z", true);
    const merged = mergeAxisStates(later, earlier);
    assert.equal(statementLine(merged.why), SENTENCE);
  });

  it("accepts a later confirmed sentence after the rebuild window", () => {
    const earlierAt = "2026-10-01T00:00:00.000Z";
    const laterAt = new Date(new Date(earlierAt).getTime() + REBUILD_MS).toISOString();
    const earlier = confirmedState(SENTENCE, earlierAt, true);
    const later = confirmedState(OTHER, laterAt, true);
    const merged = mergeAxisStates(earlier, later);
    assert.equal(statementLine(merged.why), OTHER);
  });

  it("marks the root cleared when either device finished it", () => {
    const unfinished = confirmedState(SENTENCE, "2026-12-01T00:00:00.000Z", false);
    const finished = confirmedState(SENTENCE, "2026-12-01T00:00:00.000Z", true);
    const merged = mergeAxisStates(unfinished, finished);
    assert.equal(merged.masu[1].status, "cleared");
    assert.equal(merged.phase, "complete");
  });
});
