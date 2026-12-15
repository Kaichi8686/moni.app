import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hasAnySimilarityTags, rankBySimilarity, scoreSimilarity, type SimilarityTags } from "@/lib/discover/recommendFriends";

const empty: SimilarityTags = { interestFields: [], socialIssues: [], skills: [], traits: [] };

describe("scoreSimilarity", () => {
  it("weights shared interests above social issues and skills", () => {
    const me = { ...empty, interestFields: ["音楽", "ゲーム"], socialIssues: ["食品ロス"], skills: ["プログラミング"] };
    const r = scoreSimilarity(me, { ...empty, interestFields: ["音楽"], socialIssues: ["食品ロス"], skills: ["プログラミング"] });
    assert.equal(r.score, 3 + 2 + 1);
    assert.equal(r.reasonKind, "interest");
    assert.deepEqual(r.reasonTags, ["音楽"]);
  });

  it("matches tags saved in English against Japanese presets", () => {
    const r = scoreSimilarity({ ...empty, interestFields: ["音楽"] }, { ...empty, interestFields: ["Music"] });
    assert.equal(r.score, 3);
  });

  it("scores zero with no overlap", () => {
    const r = scoreSimilarity({ ...empty, interestFields: ["音楽"] }, { ...empty, interestFields: ["ゲーム"] });
    assert.equal(r.score, 0);
    assert.equal(r.reasonKind, null);
  });
});

describe("rankBySimilarity", () => {
  it("puts similar people first and keeps newest order for ties", () => {
    const me = { ...empty, interestFields: ["音楽"] };
    const people = [
      { id: "new", tags: empty },
      { id: "match", tags: { ...empty, interestFields: ["音楽"] } },
      { id: "old", tags: empty },
    ];
    const ranked = rankBySimilarity(me, people, (p) => p.tags).map((x) => x.item.id);
    assert.deepEqual(ranked, ["match", "new", "old"]);
  });

  it("detects an empty profile", () => {
    assert.equal(hasAnySimilarityTags(empty), false);
    assert.equal(hasAnySimilarityTags({ ...empty, skills: ["x"] }), true);
  });
});
