import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  cloneWorkFileForMemo,
  getSharedMemoFiles,
  mergeMissionFilesIntoMemo,
  parseGenreMemos,
  SHARED_MEMO_KEY,
  STEP_MEMO_FILE_LIMIT,
  storedWorkFileRefInUse,
  upsertSharedMemoFiles,
} from "@/lib/workspace/genreMemos";
import { createEmptyBoard } from "@/lib/workspace/issueWorkspaceBoard";
import type { IssueWorkFile } from "@/lib/workspace/issueWorkFiles";

function docFile(id: string, refId: string, title = "資料"): IssueWorkFile {
  return {
    id,
    kind: "doc",
    title,
    refId,
    updatedAt: "2026-12-01T00:00:00.000Z",
    required: true,
    completedAt: "2026-12-02T00:00:00.000Z",
  };
}

function canvasFile(id: string, refId: string, text: string): IssueWorkFile {
  return {
    id,
    kind: "canvas",
    title: "作業スペース",
    refId,
    updatedAt: "2026-12-01T00:00:00.000Z",
    canvasBoard: {
      ...createEmptyBoard(),
      items: [
        {
          id: "sheet-1",
          kind: "sheet",
          x: 0,
          y: 0,
          w: 100,
          h: 80,
          color: "yellow",
          text,
          z: 1,
          fontSize: 14,
          textColor: "#1A1A1A",
          align: "center",
          valign: "middle",
        },
      ],
    },
  };
}

describe("cloneWorkFileForMemo", () => {
  it("keeps the stored document and drops mission-only flags", () => {
    const source = docFile("mission-file", "doc-1");
    const cloned = cloneWorkFileForMemo(source);
    assert.notEqual(cloned.id, source.id);
    assert.equal(cloned.refId, "doc-1");
    assert.equal(cloned.kind, "doc");
    assert.equal(cloned.title, "資料");
    assert.equal(cloned.required, undefined);
    assert.equal(cloned.completedAt, undefined);
  });
});

describe("mergeMissionFilesIntoMemo", () => {
  it("adds mission files that the memo does not have yet", () => {
    const result = mergeMissionFilesIntoMemo([], [docFile("a", "doc-1")]);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.added, 1);
    assert.equal(result.updated, 0);
    assert.equal(result.files.length, 1);
    assert.equal(result.files[0]?.refId, "doc-1");
    assert.notEqual(result.files[0]?.id, "a");
  });

  it("refreshes a canvas already saved in the memo", () => {
    const saved = cloneWorkFileForMemo(canvasFile("mission-canvas", "canvas-1", "前の内容"));
    const result = mergeMissionFilesIntoMemo([saved], [canvasFile("mission-canvas", "canvas-1", "新しい内容")]);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.added, 0);
    assert.equal(result.updated, 1);
    assert.equal(result.files[0]?.id, saved.id);
    const sheet = result.files[0]?.canvasBoard?.items[0];
    assert.equal(sheet && "text" in sheet ? sheet.text : "", "新しい内容");
  });

  it("stops when the memo is already full", () => {
    const existing = Array.from({ length: STEP_MEMO_FILE_LIMIT }, (_, index) =>
      docFile(`memo-${index}`, `doc-${index}`),
    );
    const result = mergeMissionFilesIntoMemo(existing, [docFile("new", "doc-new")]);
    assert.deepEqual(result, { ok: false, reason: "full" });
  });
});

describe("parseGenreMemos", () => {
  it("keeps more than 40 files after step memos are merged", () => {
    const workFiles = Array.from({ length: 45 }, (_, index) => docFile(`memo-${index}`, `doc-${index}`));
    const parsed = parseGenreMemos({
      shared: { workFiles, updatedAt: "2026-12-01T00:00:00.000Z" },
    });
    assert.equal(parsed.shared?.workFiles.length, 45);
  });
});

describe("getSharedMemoFiles", () => {
  it("shows a document saved on one step when another step opens the memo", () => {
    const stepOne = docFile("step1-file", "doc-1", "STEP1の資料");
    const files = getSharedMemoFiles({
      step1: { workFiles: [stepOne], updatedAt: "2026-12-01T00:00:00.000Z" },
      step2: { workFiles: [], updatedAt: "2026-12-02T00:00:00.000Z" },
    });
    assert.equal(files.length, 1);
    assert.equal(files[0]?.refId, "doc-1");
    assert.equal(files[0]?.title, "STEP1の資料");
  });

  it("keeps one copy when the same document was saved in two steps", () => {
    const older = docFile("old", "doc-1", "前の題名");
    const newer = { ...docFile("new", "doc-1", "新しい題名"), updatedAt: "2026-12-03T00:00:00.000Z" };
    const files = getSharedMemoFiles({
      step1: { workFiles: [older], updatedAt: older.updatedAt },
      step2: { workFiles: [newer], updatedAt: newer.updatedAt },
    });
    assert.equal(files.length, 1);
    assert.equal(files[0]?.id, "new");
    assert.equal(files[0]?.title, "新しい題名");
  });

  it("includes files saved under the old genre key", () => {
    const files = getSharedMemoFiles({
      "step1::think": { workFiles: [docFile("legacy", "doc-legacy", "旧メモ")], updatedAt: "2026-12-01T00:00:00.000Z" },
    });
    assert.equal(files[0]?.refId, "doc-legacy");
  });
});

describe("upsertSharedMemoFiles", () => {
  it("writes the merged list to the shared key and drops per-step keys", () => {
    const next = upsertSharedMemoFiles([docFile("a", "doc-1"), docFile("b", "doc-2")]);
    assert.deepEqual(Object.keys(next), [SHARED_MEMO_KEY]);
    assert.equal(next[SHARED_MEMO_KEY]?.workFiles.length, 2);
    assert.equal(getSharedMemoFiles(next).length, 2);
  });

  it("clears the memo when the last file is removed", () => {
    const next = upsertSharedMemoFiles([]);
    assert.deepEqual(next, {});
  });
});

describe("storedWorkFileRefInUse", () => {
  it("keeps a document that the memo still points at", () => {
    const missionFile = docFile("mission-file", "doc-1");
    const memoFile = cloneWorkFileForMemo(missionFile);
    assert.equal(
      storedWorkFileRefInUse(missionFile, {
        issues: [{ id: "issue-1", workFiles: [missionFile] }],
        memos: { step: { workFiles: [memoFile], updatedAt: "2026-12-01T00:00:00.000Z" } },
        exceptIssueId: "issue-1",
      }),
      true,
    );
  });

  it("allows deleting a document that nothing else uses", () => {
    const missionFile = docFile("mission-file", "doc-1");
    assert.equal(
      storedWorkFileRefInUse(missionFile, {
        issues: [{ id: "issue-1", workFiles: [missionFile] }],
        memos: {},
        exceptIssueId: "issue-1",
      }),
      false,
    );
  });

  it("lets the shared memo drop a document that only old step memos still list", () => {
    const memoFile = docFile("memo-file", "doc-1");
    assert.equal(
      storedWorkFileRefInUse(memoFile, {
        issues: [],
        memos: {
          step1: { workFiles: [memoFile], updatedAt: "2026-12-01T00:00:00.000Z" },
          step2: { workFiles: [{ ...memoFile, id: "other-step" }], updatedAt: "2026-12-02T00:00:00.000Z" },
        },
        exceptMemos: true,
      }),
      false,
    );
  });

  it("keeps a document that a mission still uses after it leaves the memo", () => {
    const missionFile = docFile("mission-file", "doc-1");
    const memoFile = cloneWorkFileForMemo(missionFile);
    assert.equal(
      storedWorkFileRefInUse(memoFile, {
        issues: [{ id: "issue-1", workFiles: [missionFile] }],
        memos: { shared: { workFiles: [memoFile], updatedAt: "2026-12-01T00:00:00.000Z" } },
        exceptMemos: true,
      }),
      true,
    );
  });
});
