import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { docExcerpt } from "./documents";

describe("docExcerpt", () => {
  it("drops tags, entities and a heading that repeats the title", () => {
    assert.equal(docExcerpt("<h1>まとめ</h1><p>3人に&nbsp;聞いた &amp; 書いた</p>", "まとめ"), "3人に 聞いた & 書いた");
    assert.equal(docExcerpt("<p>これは<b>大事</b>です</p><p>次</p>", ""), "これは大事です 次");
    assert.equal(docExcerpt("<p>&amp;lt;</p>", ""), "&lt;");
  });

  it("is empty for a blank document and shortens long text", () => {
    assert.equal(docExcerpt("<p><br></p>", "無題のドキュメント"), "");
    assert.equal(docExcerpt("あ".repeat(100), "", 10), `${"あ".repeat(10)}…`);
  });
});
