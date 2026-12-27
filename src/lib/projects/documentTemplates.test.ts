import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DOCUMENT_TEMPLATES,
  documentHtmlFromStored,
  documentTemplateById,
  isBlankDocumentContent,
  isDefaultDocumentTitle,
  isUnusedDocumentTemplate,
  isUnusedLegacyTemplate,
  layoutToDocumentHtml,
  parseDocumentLayout,
  serializeDocumentLayout,
  serializeDocumentTemplate,
  templatePreviewLines,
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

describe("document templates", () => {
  it("covers the writing templates used to start a document", () => {
    const ids = DOCUMENT_TEMPLATES.map((template) => template.id);
    assert.deepEqual(ids, ["idea", "materials", "meeting", "plan", "interview", "retro"]);
    assert.equal(documentTemplateById("meeting")?.label, "会議メモ");
    assert.ok(templatePreviewLines(documentTemplateById("meeting")!).includes("決まったこと"));
  });

  it("writes templates as headings and empty lines", () => {
    const html = serializeDocumentTemplate(documentTemplateById("meeting")!);
    assert.match(html, /<h1>会議メモ<\/h1>/);
    assert.match(html, /<h2>決まったこと<\/h2>/);
    assert.match(html, /data-doc-hint="だれが・いつまでに・何をする"/);
    assert.equal(html.includes("data-doc-format"), false);
    assert.equal(isUnusedDocumentTemplate(html), true);
    assert.equal(isBlankDocumentContent(html), true);
    assert.equal(isBlankDocumentContent(`${html}<p>土曜に集まる</p>`), false);
  });

  it("turns a saved box layout into a document people can keep writing in", () => {
    const stored = serializeDocumentLayout("idea", { idea: "放課後の予定", spark: "", problem: "決まらない", next: "" });
    const parsed = parseDocumentLayout(stored);
    assert.equal(parsed?.slots.idea, "放課後の予定");
    const html = documentHtmlFromStored(stored);
    assert.match(html, /<h2>アイデア<\/h2>/);
    assert.match(html, /放課後の予定/);
    assert.match(html, /決まらない/);
    assert.equal(html.includes("data-doc-slot"), false);
    assert.equal(layoutToDocumentHtml(parsed!).includes("きっかけ"), true);
  });

  it("recognizes untitled documents", () => {
    assert.equal(isDefaultDocumentTitle("無題のドキュメント"), true);
    assert.equal(isDefaultDocumentTitle("アイデア"), false);
  });
});
