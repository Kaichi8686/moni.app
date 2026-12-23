import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { emptyAxisState, archiveAndResetWhy, axisLineOf, confirmRoot, confirmWhy, finishRoot, hasIncompleteAxis, isAxisReady, saveWhyDraft, settleRootOnly, tryUpdateConfirmedWhy } from "@/lib/axis-onboarding/storage";
import { draftBlanksReady, draftFieldOk } from "@/lib/axis-onboarding/board";
import { canRebuildWhy, rejectConfirmedWhyMutation, whyHash } from "@/lib/axis-onboarding/whyLock";

describe("why lock", () => {
  it("rejects confirmed why text mutation", () => {
    let state = emptyAxisState();
    state = confirmWhy(state, {
      contribution: "教える",
      impact: "前に進む",
      who: "子ども",
      avoid: "",
    });
    const gate = rejectConfirmedWhyMutation(state, { contribution: "作る", impact: "前に進む" });
    assert.equal(gate.ok, false);
    const updated = tryUpdateConfirmedWhy(state, {
      contribution: "作る",
      impact: "笑顔になる",
      who: "",
      avoid: "",
    });
    assert.equal(updated.rejected, true);
    assert.equal(updated.state.why?.contribution, "教える");
  });

  it("allows unlimited draft rewrites before confirm", () => {
    let state = emptyAxisState();
    state = saveWhyDraft(state, { contribution: "教える", impact: "楽になる", who: "", avoid: "" });
    state = saveWhyDraft(state, { contribution: "聴く", impact: "つながる", who: "", avoid: "" });
    assert.equal(state.board.draft.contribution, "聴く");
    assert.equal(state.why?.status, "draft");
  });

  it("blocks rebuild before 30 days", () => {
    let state = emptyAxisState();
    state = confirmWhy(state, {
      contribution: "教える",
      impact: "前に進む",
      who: "",
      avoid: "",
    });
    assert.equal(canRebuildWhy(state), false);
    const later = canRebuildWhy(state, Date.now() + 31 * 24 * 60 * 60 * 1000);
    assert.equal(later, true);
  });

  it("archives previous why on rebuild", () => {
    let state = emptyAxisState();
    state = confirmWhy(state, {
      contribution: "教える",
      impact: "前に進む",
      who: "家族",
      avoid: "軽く扱う",
    });
    state = archiveAndResetWhy(state);
    assert.equal(state.why, null);
    assert.equal(state.whyArchive.length, 1);
    assert.match(state.whyArchive[0]?.text ?? "", /教える/);
  });

  it("rejects extremely short draft fields", () => {
    assert.equal(draftFieldOk("あ"), false);
    assert.equal(draftFieldOk("教える"), true);
    assert.equal(draftBlanksReady({ contribution: "教える", impact: "進む", who: "", avoid: "", updatedAt: null }), true);
  });

  it("hashes why text stably", () => {
    assert.equal(whyHash("教える", "進む"), whyHash("教える", "進む"));
    assert.notEqual(whyHash("教える", "進む"), whyHash("作る", "進む"));
  });

  it("locks a confirmed root sentence and archives that sentence", () => {
    let state = emptyAxisState();
    state = confirmRoot(state, { text: "家族のそばで、誰かの一日を支える", nickname: "みどり" });
    assert.equal(axisLineOf(state), "家族のそばで、誰かの一日を支える");
    const again = confirmRoot(state, { text: "別の一文を書いてしまう", nickname: "みどり" });
    assert.equal(again.why?.text, "家族のそばで、誰かの一日を支える");
    state = archiveAndResetWhy(state);
    assert.equal(state.why, null);
    assert.equal(state.whyArchive[0]?.text, "家族のそばで、誰かの一日を支える");
    assert.equal(state.root.future, "");
    assert.equal(state.masu[1].stepId, "future");
    assert.equal(state.phase, "in_progress");
  });

  it("finishes the axis when the root sentence is sealed", () => {
    let state = emptyAxisState();
    state = confirmRoot(state, { text: "家族のそばで、誰かの一日を支える", nickname: "みどり" });
    assert.equal(hasIncompleteAxis(settleRootOnly(state)), true);
    state = finishRoot(state, "家族");
    assert.equal(state.phase, "complete");
    assert.equal(state.currentMasu, 1);
    assert.equal(state.masu[1].status, "cleared");
    assert.equal(state.masu[2].status, "locked");
    assert.equal(hasIncompleteAxis(state), false);
  });

  it("keeps a confirmed root on the sealed screen instead of later steps", () => {
    let state = emptyAxisState();
    state = confirmRoot(state, { text: "家族のそばで、誰かの一日を支える", nickname: "みどり" });
    state = {
      ...state,
      currentMasu: 2,
      masu: {
        ...state.masu,
        1: { ...state.masu[1], status: "cleared", stepId: "sealed" },
        2: { ...state.masu[2], status: "in_progress", stepId: "target" },
      },
    };
    const settled = settleRootOnly(state);
    assert.equal(settled.currentMasu, 1);
    assert.equal(settled.masu[1].stepId, "sealed");
    assert.equal(settled.phase, "complete");
    assert.equal(hasIncompleteAxis(settled), false);
  });

  it("treats a sealed root sentence as the decided axis", () => {
    let state = emptyAxisState();
    assert.equal(isAxisReady(state), false);
    state = confirmRoot(state, { text: "家族のそばで、誰かの一日を支える", nickname: "みどり" });
    assert.equal(isAxisReady(state), false);
    state = finishRoot(state, "家族");
    assert.equal(isAxisReady(state), true);
  });
});
