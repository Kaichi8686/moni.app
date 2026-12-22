import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DOCUMENT_TEMPLATES,
  documentTemplateById,
  isBlankDocumentContent,
  isDefaultDocumentTitle,
  isUnusedLegacyTemplate,
  parseDocumentLayout,
  serializeDocumentLayout,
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

  it("treats an unused heading template as still blank", () => {
    assert.equal(
      isUnusedLegacyTemplate(
        "<h1>資料まとめ</h1><h2>この資料は何か</h2><p><br /></p><h2>大事なポイント</h2><p><br /></p><h2>背景・前提</h2><p><br /></p><h2>わかったこと</h2><p><br /></p><h2>残った疑問</h2><p><br /></p><h2>プロジェクトで使うところ</h2><p><br /></p>",
      ),
      true,
    );
  });
});

describe("document layouts", () => {
  it("covers idea write-up and material summary", () => {
    const ids = DOCUMENT_TEMPLATES.map((template) => template.id);
    assert.deepEqual(ids, ["idea", "materials", "meeting", "plan", "interview", "retro"]);
    assert.equal(documentTemplateById("idea")?.label, "アイデア書き起こし");
    assert.ok((documentTemplateById("materials")?.slots.length ?? 0) >= 4);
  });

  it("round-trips writing inside a blank layout", () => {
    const html = serializeDocumentLayout("idea", { idea: "放課後の予定", spark: "", problem: "決まらない", next: "" });
    const parsed = parseDocumentLayout(html);
    assert.equal(parsed?.id, "idea");
    assert.equal(parsed?.slots.idea, "放課後の予定");
    assert.equal(parsed?.slots.problem, "決まらない");
    assert.equal(isBlankDocumentContent(html), false);
    assert.equal(isBlankDocumentContent(serializeDocumentLayout("idea", {})), true);
  });

  it("recognizes untitled documents", () => {
    assert.equal(isDefaultDocumentTitle("無題のドキュメント"), true);
    assert.equal(isDefaultDocumentTitle("アイデア書き起こし"), false);
  });
});
