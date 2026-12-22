import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DOCUMENT_TEMPLATES,
  documentTemplateById,
  isBlankDocumentContent,
  isDefaultDocumentTitle,
} from "@/lib/projects/documentTemplates";

describe("isBlankDocumentContent", () => {
  it("treats empty editor markup as blank", () => {
    assert.equal(isBlankDocumentContent(""), true);
    assert.equal(isBlankDocumentContent("<p><br /></p>"), true);
    assert.equal(isBlankDocumentContent("<p><br></p><p>&nbsp;</p>"), true);
  });

  it("keeps written text and images", () => {
    assert.equal(isBlankDocumentContent("<p>メモ</p>"), false);
    assert.equal(isBlankDocumentContent('<p><img src="https://example.com/a.png" alt="" /></p>'), false);
  });
});

describe("document templates", () => {
  it("covers idea write-up and material summary", () => {
    const ids = DOCUMENT_TEMPLATES.map((template) => template.id);
    assert.deepEqual(ids, ["idea", "materials", "meeting", "plan", "interview", "retro"]);
    assert.equal(documentTemplateById("idea")?.label, "アイデア書き起こし");
    assert.equal(documentTemplateById("materials")?.label, "資料まとめ");
  });

  it("uses only tags the document editor already saves", () => {
    const allowed = /<\/?(h1|h2|p|br)\s*\/?>/g;
    for (const template of DOCUMENT_TEMPLATES) {
      const leftover = template.html.replace(allowed, "");
      assert.equal(leftover.includes("<"), false, template.id);
      assert.equal(isBlankDocumentContent(template.html), false, template.id);
      assert.ok(template.outline.length > 0, template.id);
    }
  });

  it("recognizes untitled documents", () => {
    assert.equal(isDefaultDocumentTitle("無題のドキュメント"), true);
    assert.equal(isDefaultDocumentTitle("アイデア書き起こし"), false);
  });
});
