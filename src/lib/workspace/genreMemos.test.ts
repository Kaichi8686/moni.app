import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  cloneWorkFileForMemo,
  fillMemoFilePhaseIds,
  getProjectMemoFiles,
  groupMemoFilesByRoadmap,
  mergeMissionFilesIntoMemo,
  PROJECT_MEMO_FILE_LIMIT,
  PROJECT_MEMO_KEY,
  storedWorkFileRefInUse,
  upsertProjectMemoFiles,
} from "@/lib/workspace/genreMemos";
import { parseIssueWorkFiles, serializeIssueWorkFiles } from "@/lib/workspace/issueWorkFiles";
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
    const existing = Array.from({ length: PROJECT_MEMO_FILE_LIMIT }, (_, index) =>
      docFile(`memo-${index}`, `doc-${index}`),
    );
    const result = mergeMissionFilesIntoMemo(existing, [docFile("new", "doc-new")]);
    assert.deepEqual(result, { ok: false, reason: "full" });
  });
});

describe("getProjectMemoFiles", () => {
  it("keeps files from earlier steps after the roadmap step changes", () => {
    const stepOne = docFile("memo-step-1", "doc-step-1", "ステップ1の資料");
    const stepTwo = docFile("memo-step-2", "doc-step-2", "ステップ2の資料");
    const files = getProjectMemoFiles({
      "phase-1": { workFiles: [stepOne], updatedAt: "2026-12-01T00:00:00.000Z" },
      "phase-2": { workFiles: [stepTwo], updatedAt: "2026-12-02T00:00:00.000Z" },
    });
    assert.deepEqual(
      files.map((file) => file.refId),
      ["doc-step-2", "doc-step-1"],
    );
  });

  it("reads the shared memo before older step memos and skips duplicates", () => {
    const shared = docFile("shared", "doc-1", "共通");
    const older = docFile("older", "doc-1", "古いステップ");
    const files = getProjectMemoFiles({
      [PROJECT_MEMO_KEY]: { workFiles: [shared], updatedAt: "2026-12-03T00:00:00.000Z" },
      "phase-1": { workFiles: [older], updatedAt: "2026-12-01T00:00:00.000Z" },
    });
    assert.equal(files.length, 1);
    assert.equal(files[0]?.id, "shared");
  });
});

describe("upsertProjectMemoFiles", () => {
  it("saves one shared memo and drops the old step keys", () => {
    const next = upsertProjectMemoFiles(
      { "phase-1": { workFiles: [docFile("old", "doc-old")], updatedAt: "2026-12-01T00:00:00.000Z" } },
      [docFile("kept", "doc-kept")],
    );
    assert.deepEqual(Object.keys(next), [PROJECT_MEMO_KEY]);
    assert.equal(next[PROJECT_MEMO_KEY]?.workFiles[0]?.refId, "doc-kept");
  });

  it("keeps the roadmap category on saved files", () => {
    const kept = { ...docFile("kept", "doc-kept"), phaseId: "phase-2" };
    const next = upsertProjectMemoFiles(undefined, [kept]);
    assert.equal(next[PROJECT_MEMO_KEY]?.workFiles[0]?.phaseId, "phase-2");
  });
});

describe("memo roadmap categories", () => {
  it("stamps the old step key onto files that have no category yet", () => {
    const files = getProjectMemoFiles({
      "phase-1": { workFiles: [docFile("memo-step-1", "doc-step-1")], updatedAt: "2026-12-01T00:00:00.000Z" },
    });
    assert.equal(files[0]?.phaseId, "phase-1");
  });

  it("fills a missing category from the mission that still holds the same file", () => {
    const memo = docFile("memo-1", "doc-1");
    const filled = fillMemoFilePhaseIds([memo], [
      { phaseId: "phase-idea", workFiles: [docFile("mission-1", "doc-1")] },
    ]);
    assert.equal(filled[0]?.phaseId, "phase-idea");
  });

  it("groups files in roadmap order and puts the rest in uncategorized", () => {
    const idea = { ...docFile("a", "doc-a"), phaseId: "phase-idea" };
    const later = { ...docFile("b", "doc-b"), phaseId: "phase-make" };
    const loose = docFile("c", "doc-c");
    const groups = groupMemoFilesByRoadmap([later, loose, idea], ["phase-idea", "phase-make"]);
    assert.deepEqual(
      groups.map((group) => [group.phaseId, group.files.map((file) => file.id)]),
      [
        ["phase-idea", ["a"]],
        ["phase-make", ["b"]],
        [null, ["c"]],
      ],
    );
  });

  it("keeps a category when a mission file is copied into the memo", () => {
    const result = mergeMissionFilesIntoMemo([], [docFile("mission", "doc-1")], "phase-idea");
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.files[0]?.phaseId, "phase-idea");
  });
});

describe("work file phaseId", () => {
  it("round-trips the roadmap category", () => {
    const parsed = parseIssueWorkFiles(
      serializeIssueWorkFiles([{ ...docFile("a", "doc-a"), phaseId: "phase-idea" }]),
    );
    assert.equal(parsed[0]?.phaseId, "phase-idea");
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
});
