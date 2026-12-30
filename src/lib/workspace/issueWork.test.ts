import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { packWorkDescription, readIssueWork, stripWorkMarker, withDescriptionText } from "./issueWork";

const base = {
  genre: "run" as const,
  workspaceText: "",
  workspaceBoard: null,
  workFiles: [
    { id: "f1", kind: "link" as const, title: "リンクを送る", refId: "r1", updatedAt: "2026-12-30T00:00:00.000Z", url: "https://example.com/" },
  ],
  attachments: [],
  submittedAt: null,
  pinnedAt: null,
};

describe("description with packed work", () => {
  it("never shows the packed data", () => {
    assert.equal(stripWorkMarker(packWorkDescription(base)), "");
    assert.equal(stripWorkMarker(packWorkDescription({ ...base, workspaceText: "5人に聞く" })), "5人に聞く");
    assert.equal(stripWorkMarker("ふつうの説明"), "ふつうの説明");
  });

  it("keeps the files when the visible text is edited", () => {
    for (const workspaceText of ["", "前の文"]) {
      const edited = withDescriptionText(packWorkDescription({ ...base, workspaceText }), " 新しい文 ");
      assert.equal(stripWorkMarker(edited), "新しい文");
      assert.equal(readIssueWork({ description: edited }).workFiles[0]?.id, "f1");
    }
    assert.equal(withDescriptionText("前の文", "新しい文"), "新しい文");
    assert.equal(withDescriptionText(undefined, ""), "");
  });
});
