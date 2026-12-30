import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { linkDisplay, normalizeExternalUrl } from "./issueWorkFiles";

describe("normalizeExternalUrl", () => {
  it("accepts web addresses with or without https", () => {
    assert.equal(normalizeExternalUrl(" example.com/a "), "https://example.com/a");
    assert.equal(normalizeExternalUrl("http://example.com"), "http://example.com/");
    assert.ok(normalizeExternalUrl("https://日本語.jp/"));
  });

  it("rejects text that is not a web address", () => {
    for (const raw of ["", "j", "https://j/", "あいう", "j.", "javascript:alert(1)", "a b.com"]) {
      assert.equal(normalizeExternalUrl(raw), null, raw);
    }
  });
});

describe("linkDisplay", () => {
  it("uses the name, or a readable address", () => {
    assert.deepEqual(linkDisplay({ url: "https://www.example.com/", title: "参考" }), { name: "参考", site: "example.com" });
    assert.equal(linkDisplay({ url: "https://ja.example.org/wiki/%E6%9C%AC" }).name, "ja.example.org/wiki/本");
    assert.equal(linkDisplay({ url: "壊れたURL" }).name, "壊れたURL");
  });
});
