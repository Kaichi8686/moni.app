import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSeedLineFromSelections } from "@/lib/shape/seedLine";
import { emptyShapeState } from "@/lib/shape/storage";
import { emptyWhyState } from "@/lib/why/storage";

describe("buildSeedLineFromSelections", () => {
  it("assembles only from the user's labels (no AI)", () => {
    const why = emptyWhyState();
    why.statement = {
      contribution: "教える",
      impact: "前に進む",
      who: "近所の子ども",
      avoid: "",
      confirmedAt: new Date().toISOString(),
      version: 1,
      history: [],
      rereadAt: null,
      rereadResponse: null,
    };
    const shape = emptyShapeState(["khan-academy"]);
    shape.how.strengths = ["make"];
    shape.strengths = ["make"];
    shape.form = "app";
    shape.reactions = {
      "khan-academy": {
        exampleId: "khan-academy",
        reaction: "like",
        reasons: [],
        reactedAt: new Date().toISOString(),
      },
    };
    const line = buildSeedLineFromSelections(why, shape);
    assert.match(line, /作る/);
    assert.match(line, /近所の子ども/);
    assert.match(line, /アプリ/);
    assert.match(line, /Khan Academy/);
  });
});
