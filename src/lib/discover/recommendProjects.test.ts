import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { SimilarityTags } from "@/lib/discover/recommendFriends";
import { scoreProjectMatch, searchTermsForTag, textHasTerm } from "@/lib/discover/recommendProjects";

const empty: SimilarityTags = { interestFields: [], socialIssues: [], skills: [], traits: [] };

describe("searchTermsForTag", () => {
  it("expands presets into both languages and sub-terms", () => {
    const terms = searchTermsForTag("AI・機械学習", []);
    assert.ok(terms.includes("AI") && terms.includes("機械学習"));
  });
});

describe("textHasTerm", () => {
  it("matches ASCII terms on word boundaries only", () => {
    assert.equal(textHasTerm("We use AI for tutoring", "AI"), true);
    assert.equal(textHasTerm("maintain the garden", "AI"), false);
  });
  it("matches Japanese terms as substrings", () => {
    assert.equal(textHasTerm("食品ロスを減らすアプリ", "食品ロス"), true);
  });
});

describe("scoreProjectMatch", () => {
  it("scores a wanted skill above a related interest", () => {
    const me = { ...empty, skills: ["デザイン"], interestFields: ["音楽"] };
    const r = scoreProjectMatch(me, { wanted: "デザインできる人", topic: "音楽フェスを作る" });
    assert.equal(r.score, 3 + 2);
    assert.equal(r.reasonKind, "skill");
    assert.deepEqual(r.reasonTags, ["デザイン"]);
  });
  it("finds interests by sub-term", () => {
    const r = scoreProjectMatch({ ...empty, interestFields: ["食・料理"] }, { wanted: "", topic: "地元の料理を広める" });
    assert.equal(r.reasonKind, "interest");
  });
  it("ignores skills mentioned only in the topic", () => {
    const r = scoreProjectMatch({ ...empty, skills: ["デザイン"] }, { wanted: "", topic: "デザインの勉強会" });
    assert.equal(r.score, 0);
  });
});
