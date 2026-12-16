import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { SimilarityTags } from "@/lib/discover/recommendFriends";
import {
  ilikeOrFilter,
  mergeById,
  profilesOverlapOrFilter,
  projectTagOrFilters,
  sanitizeFilterTerm,
} from "@/lib/discover/serverMatch";

const empty: SimilarityTags = { interestFields: [], socialIssues: [], skills: [], traits: [] };

describe("sanitizeFilterTerm", () => {
  it("strips characters that break PostgREST or() and LIKE", () => {
    assert.equal(sanitizeFilterTerm('a,b(c)"d%_e'), "a b c d e");
    assert.equal(sanitizeFilterTerm(" ,() "), null);
  });
});

describe("ilikeOrFilter", () => {
  it("builds one condition per field and term", () => {
    assert.equal(ilikeOrFilter(["name", "description"], ["音楽"]), "name.ilike.%音楽%,description.ilike.%音楽%");
  });
  it("returns null with nothing to search", () => {
    assert.equal(ilikeOrFilter(["name"], ["", " "]), null);
  });
});

describe("profilesOverlapOrFilter", () => {
  it("matches each array slot in both languages", () => {
    const f = profilesOverlapOrFilter({ ...empty, interestFields: ["音楽"] });
    assert.ok(f?.includes("interest_fields->>0.eq.音楽"));
    assert.ok(f?.includes("interest_fields->>2.eq.Music"));
  });
  it("skips skills and returns null without interests or issues", () => {
    assert.equal(profilesOverlapOrFilter({ ...empty, skills: ["デザイン"] }), null);
  });
});

describe("projectTagOrFilters", () => {
  it("makes one filter per tag, skills on wanted columns", () => {
    const filters = projectTagOrFilters(
      { ...empty, interestFields: ["音楽"], skills: ["デザイン"] },
      { wanted: ["recruitment_target"], topic: ["name"] },
    );
    assert.equal(filters.length, 2);
    assert.ok(filters[0].startsWith("name.ilike."));
    assert.ok(filters[1].startsWith("recruitment_target.ilike."));
  });
});

describe("mergeById", () => {
  it("keeps the first copy", () => {
    const out = mergeById([{ id: "a", v: 1 }], [{ id: "a", v: 2 }, { id: "b", v: 3 }]);
    assert.deepEqual(out, [{ id: "a", v: 1 }, { id: "b", v: 3 }]);
  });
});
