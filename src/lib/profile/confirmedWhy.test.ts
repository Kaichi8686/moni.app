import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pickConfirmedWhy } from "@/lib/profile/confirmedWhy";

describe("confirmed why", () => {
  it("prefers the confirmed root sentence", () => {
    assert.equal(
      pickConfirmedWhy("悩む中高生が、話せる場を持てるようにする", true, "教えることで、安心になってほしい"),
      "悩む中高生が、話せる場を持てるようにする",
    );
  });

  it("falls back to the older confirmed why", () => {
    assert.equal(pickConfirmedWhy("", true, "教えることで、安心になってほしい"), "教えることで、安心になってほしい");
  });

  it("returns nothing when neither sentence is confirmed", () => {
    assert.equal(pickConfirmedWhy("  ", false, "教えることで、安心になってほしい"), "");
  });
});
