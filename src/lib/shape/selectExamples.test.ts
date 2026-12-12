import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { SHAPE_EXAMPLES } from "@/lib/shape/examples";
import {
  productionExamplesHaveNoDummy,
  selectExamples,
  selectableExamples,
} from "@/lib/shape/selectExamples";

describe("shape selectExamples", () => {
  it("excludes dummy in production pool", () => {
    assert.equal(productionExamplesHaveNoDummy(), true);
    assert.ok(selectableExamples(true).every((e) => !e.dummy));
  });

  it("keeps a production pool of at least 3 real examples", () => {
    assert.ok(selectableExamples(true).length >= 3);
    assert.equal(selectableExamples(false).length, SHAPE_EXAMPLES.length);
  });

  it("picks 3–4 examples with mixed forms for education+children", () => {
    const picked = selectExamples({
      audienceIds: ["children"],
      domainIds: ["education"],
      production: false,
    });
    assert.ok(picked.length >= 3 && picked.length <= 4);
    const forms = new Set(picked.map((p) => p.form));
    assert.ok(forms.size >= 3, `expected ≥3 forms, got ${[...forms]}`);
    assert.ok(picked.some((p) => p.id === "khan-academy"));
  });

  it("falls back to generic when no tag match", () => {
    const picked = selectExamples({
      audienceIds: ["unsure"],
      domainIds: ["skip"],
      production: false,
    });
    assert.ok(picked.length >= 3);
    assert.ok(picked.every((p) => p.generic));
  });
});
