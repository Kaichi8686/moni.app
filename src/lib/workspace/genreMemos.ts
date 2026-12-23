import {
  createWorkFileId,
  parseIssueWorkFiles,
  serializeIssueWorkFiles,
  type IssueWorkFile,
} from "@/lib/workspace/issueWorkFiles";

export type GenreMemoEntry = {
  workFiles: IssueWorkFile[];
  updatedAt: string;
};

/** 共有メモへ新しく足せる上限。既存ファイルは読み込みで落とさない */
export const STEP_MEMO_FILE_LIMIT = 200;

/** 旧ステップメモをまとめたあとも既存ファイルを読み切る上限 */
export const SHARED_MEMO_PARSE_LIMIT = 2000;

/** 全ステップで共有するメモの保存キー */
export const SHARED_MEMO_KEY = "shared";

export function parseGenreMemos(raw: unknown): Record<string, GenreMemoEntry> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, GenreMemoEntry> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!key.trim()) continue;
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const o = value as Record<string, unknown>;
    const workFiles = parseIssueWorkFiles(o.workFiles, SHARED_MEMO_PARSE_LIMIT);
    const updatedAt =
      typeof o.updatedAt === "string" && o.updatedAt.trim()
        ? o.updatedAt
        : new Date().toISOString();
    out[key] = { workFiles, updatedAt };
    if (Object.keys(out).length >= 80) break;
  }
  return out;
}

export function serializeGenreMemos(
  memos: Record<string, GenreMemoEntry>,
): Record<string, GenreMemoEntry> {
  const out: Record<string, GenreMemoEntry> = {};
  for (const [key, entry] of Object.entries(memos)) {
    out[key] = {
      workFiles: serializeIssueWorkFiles(entry.workFiles ?? []),
      updatedAt: entry.updatedAt || new Date().toISOString(),
    };
  }
  return out;
}

function memoFileRef(file: Pick<IssueWorkFile, "kind" | "refId">): string {
  return `${file.kind}:${file.refId}`;
}

function newerMemoFile(current: IssueWorkFile, candidate: IssueWorkFile): IssueWorkFile {
  return (candidate.updatedAt || "") > (current.updatedAt || "") ? candidate : current;
}

/** どのステップのメモからでも、保存済みのファイルをまとめて返す */
export function getSharedMemoFiles(memos: Record<string, GenreMemoEntry> | undefined): IssueWorkFile[] {
  if (!memos) return [];
  const byRef = new Map<string, IssueWorkFile>();
  const order: string[] = [];
  const keys = Object.keys(memos).sort((left, right) => {
    if (left === SHARED_MEMO_KEY) return -1;
    if (right === SHARED_MEMO_KEY) return 1;
    return 0;
  });

  for (const key of keys) {
    for (const file of memos[key]?.workFiles ?? []) {
      const ref = memoFileRef(file);
      const existing = byRef.get(ref);
      if (!existing) {
        byRef.set(ref, file);
        order.push(ref);
        continue;
      }
      byRef.set(ref, newerMemoFile(existing, file));
    }
  }

  return order.flatMap((ref) => {
    const file = byRef.get(ref);
    return file ? [file] : [];
  });
}

/** 共有メモへ書き、旧ステップ単位のキーは残さない */
export function upsertSharedMemoFiles(workFiles: IssueWorkFile[]): Record<string, GenreMemoEntry> {
  const serialized = serializeIssueWorkFiles(workFiles);
  if (serialized.length === 0) return {};
  return {
    [SHARED_MEMO_KEY]: {
      workFiles: serialized,
      updatedAt: new Date().toISOString(),
    },
  };
}

function cloneCanvasBoard(board: IssueWorkFile["canvasBoard"]): IssueWorkFile["canvasBoard"] {
  if (!board) return undefined;
  return structuredClone(board);
}

/** ミッションのファイルをメモ用に複製する。ドキュメント／ボードは同じ実体を指す */
export function cloneWorkFileForMemo(file: IssueWorkFile): IssueWorkFile {
  return {
    id: createWorkFileId(),
    kind: file.kind,
    title: file.title,
    refId: file.refId,
    updatedAt: new Date().toISOString(),
    canvasBoard: cloneCanvasBoard(file.canvasBoard),
    url: file.url,
    items: file.items?.map((item) => ({ ...item })),
  };
}

function refreshMemoFileFromMission(memoFile: IssueWorkFile, source: IssueWorkFile): IssueWorkFile {
  return {
    ...memoFile,
    title: source.title,
    updatedAt: new Date().toISOString(),
    canvasBoard: cloneCanvasBoard(source.canvasBoard) ?? memoFile.canvasBoard,
    url: source.url ?? memoFile.url,
    items: source.items ? source.items.map((item) => ({ ...item })) : memoFile.items,
    required: undefined,
    completedAt: undefined,
  };
}

/**
 * ミッションのファイルを共有メモへ入れる。
 * 同じ kind + refId があれば中身を更新し、無ければ追加する。
 */
export function mergeMissionFilesIntoMemo(
  existing: IssueWorkFile[],
  incoming: IssueWorkFile[],
): { ok: true; files: IssueWorkFile[]; added: number; updated: number } | { ok: false; reason: "full" } {
  const next: IssueWorkFile[] = existing.map((file) => ({
    ...file,
    items: file.items?.map((item) => ({ ...item })),
  }));
  let added = 0;
  let updated = 0;
  for (const source of incoming) {
    const index = next.findIndex((file) => file.kind === source.kind && file.refId === source.refId);
    if (index >= 0) {
      next[index] = refreshMemoFileFromMission(next[index], source);
      updated += 1;
      continue;
    }
    if (next.length >= STEP_MEMO_FILE_LIMIT) return { ok: false, reason: "full" };
    next.push(cloneWorkFileForMemo(source));
    added += 1;
  }
  return { ok: true, files: next, added, updated };
}

/** ドキュメントやボードが、削除対象以外のミッション／メモからまだ参照されているか */
export function storedWorkFileRefInUse(
  file: Pick<IssueWorkFile, "kind" | "refId" | "id">,
  input: {
    issues: Array<{ id: string; workFiles?: IssueWorkFile[] }>;
    memos: Record<string, GenreMemoEntry> | undefined;
    exceptIssueId?: string;
    exceptMemoKey?: string;
    /** 共有メモから外すとき、旧ステップキーに残った同じファイルは参照とみなさない */
    exceptMemos?: boolean;
  },
): boolean {
  const sameRef = (candidate: IssueWorkFile) => candidate.kind === file.kind && candidate.refId === file.refId;

  for (const issue of input.issues) {
    for (const candidate of issue.workFiles ?? []) {
      if (input.exceptIssueId && issue.id === input.exceptIssueId && candidate.id === file.id) continue;
      if (sameRef(candidate)) return true;
    }
  }
  if (input.exceptMemos) return false;
  for (const [key, entry] of Object.entries(input.memos ?? {})) {
    for (const candidate of entry.workFiles ?? []) {
      if (input.exceptMemoKey && key === input.exceptMemoKey && candidate.id === file.id) continue;
      if (sameRef(candidate)) return true;
    }
  }
  return false;
}
