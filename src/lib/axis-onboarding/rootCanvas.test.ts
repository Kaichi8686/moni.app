import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  discardUnkept,
  emptyRoot,
  glowAmount,
  keepSelection,
  normalizeRoot,
  sentenceReady,
} from "@/lib/axis-onboarding/rootCanvas";
import { ROOT_FRAGMENTS } from "@/lib/axis-onboarding/rootFragments";

describe("root canvas", () => {
  it("keeps fragment labels fixed", () => {
    assert.equal(ROOT_FRAGMENTS.length, 20);
    assert.equal(ROOT_FRAGMENTS[0]?.label, "海辺の町");
    assert.equal(ROOT_FRAGMENTS.at(-1)?.label, "伝える");
  });

  it("glows with placed count and caps at 1", () => {
    assert.equal(glowAmount(0), 0);
    assert.equal(glowAmount(5), 5 / 9);
    assert.equal(glowAmount(9), 1);
    assert.equal(glowAmount(12), 1);
  });

  it("toggles keep and ignores a fourth word", () => {
    let kept: string[] = [];
    kept = keepSelection(kept, "a");
    kept = keepSelection(kept, "b");
    kept = keepSelection(kept, "c");
    kept = keepSelection(kept, "d");
    assert.deepEqual(kept, ["a", "b", "c"]);
    kept = keepSelection(kept, "b");
    assert.deepEqual(kept, ["a", "c"]);
  });

  it("drops words that were not kept", () => {
    const root = emptyRoot();
    root.items = [
      { id: "a", text: "家族", isCustom: false, x: 0.2, y: 0.3 },
      { id: "b", text: "旅", isCustom: false, x: 0.4, y: 0.5 },
      { id: "c", text: "教える", isCustom: false, x: 0.6, y: 0.2 },
      { id: "d", text: "拍手", isCustom: false, x: 0.3, y: 0.7 },
    ];
    root.keptIds = ["a", "c", "b"];
    const next = discardUnkept(root);
    assert.deepEqual(
      next.items.map((item) => item.id),
      ["a", "b", "c"],
    );
    assert.equal(next.items.some((item) => item.id === "d"), false);
  });

  it("requires eight characters and both checks", () => {
    const root = emptyRoot();
    root.draftText = "短い";
    root.checks = { face: true, noProduct: true };
    assert.equal(sentenceReady(root), false);
    root.draftText = "家族のそばで教える";
    root.checks = { face: true, noProduct: false };
    assert.equal(sentenceReady(root), false);
    root.checks = { face: true, noProduct: true };
    assert.equal(sentenceReady(root), true);
  });

  it("restores placed words and draft from saved data", () => {
    const restored = normalizeRoot({
      yearsAhead: 30,
      items: [{ id: "a", text: "家族", isCustom: false, x: 1.4, y: -0.2 }],
      keptIds: ["a", "missing"],
      draftText: "家族のそばで、誰かの一日を支える",
      checks: { face: true, noProduct: true },
      nickname: "みどり",
      updatedAt: "2026-12-22T00:00:00.000Z",
    });
    assert.equal(restored.yearsAhead, 30);
    assert.equal(restored.items[0]?.x, 1);
    assert.equal(restored.items[0]?.y, 0);
    assert.deepEqual(restored.keptIds, ["a"]);
    assert.equal(restored.draftText, "家族のそばで、誰かの一日を支える");
  });
});
