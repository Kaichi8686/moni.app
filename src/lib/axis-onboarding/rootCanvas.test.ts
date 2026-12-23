import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { clipChars, emptyRoot, normalizeRoot, rootMark, sentenceReady } from "@/lib/axis-onboarding/rootCanvas";
import { ROOT_QUESTIONS } from "@/lib/axis-onboarding/rootQuestions";

describe("root questions", () => {
  it("keeps the four prompts and three fixed examples", () => {
    assert.equal(ROOT_QUESTIONS.length, 4);
    assert.equal(ROOT_QUESTIONS[0]?.prompt, "10年後、どんな自分になっていたい?");
    assert.equal(ROOT_QUESTIONS[3]?.prompt, "なぜ、あなたがそれをやりたい?");
    assert.deepEqual(ROOT_QUESTIONS[1]?.examples, ["悩んでいる中高生", "忙しく働く人", "地元のお年寄り"]);
  });

  it("requires eight characters and the product-name check", () => {
    const root = emptyRoot();
    root.draftText = "短い";
    root.checks = { noProduct: true };
    assert.equal(sentenceReady(root), false);
    root.draftText = "家族のそばで教える";
    root.checks = { noProduct: false };
    assert.equal(sentenceReady(root), false);
    root.checks = { noProduct: true };
    assert.equal(sentenceReady(root), true);
  });

  it("drops old canvas fields and keeps answers", () => {
    const restored = normalizeRoot({
      future: "  好きな仕事で、毎日が楽しい自分  ",
      who: "悩んでいる中高生",
      draftText: "家族のそばで、誰かの一日を支える",
      checks: { noProduct: true },
      nickname: "みどり",
      items: [{ id: "a" }],
      keptIds: ["a"],
      yearsAhead: 30,
    } as never);
    assert.equal(restored.future, "好きな仕事で、毎日が楽しい自分");
    assert.equal(restored.who, "悩んでいる中高生");
    assert.equal(restored.draftText, "家族のそばで、誰かの一日を支える");
    assert.equal(restored.checks.noProduct, true);
    assert.equal("items" in restored, false);
    assert.equal(rootMark(restored), clipChars("好きな仕事で、毎日が楽しい自分", 10));
  });

  it("keeps a nickname longer than the old 12-character cap", () => {
    const restored = normalizeRoot({
      nickname: "Unlock Every Chance For Kids",
    });
    assert.equal(restored.nickname, "Unlock Every Chance For Kids");
  });
});
