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

/** 課題タブのメモに置けるファイル数。ステップをまたいで1つのメモにまとめる */
export const PROJECT_MEMO_FILE_LIMIT = 200;
/** @deprecated 以前のステップ単位メモの上限。互換のため残す */
export const STEP_MEMO_FILE_LIMIT = PROJECT_MEMO_FILE_LIMIT;

/** ステップが変わっても残る、課題タブ共通メモのキー */
export const PROJECT_MEMO_KEY = "project";

/** coaching_context.genreMemos のキー（ステップ単位） */
export function stepMemoKey(phaseId: string | null | undefined): string {
  return phaseId ?? "none";
}

/** @deprecated 旧ジャンル単位キー。読み取り互換用 */
export function genreMemoKey(phaseId: string | null | undefined, genre: string): string {
  return `${phaseId ?? "none"}::${genre}`;
}

export function parseGenreMemos(raw: unknown): Record<string, GenreMemoEntry> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, GenreMemoEntry> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!key.trim()) continue;
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const o = value as Record<string, unknown>;
    const workFiles = parseIssueWorkFiles(o.workFiles, PROJECT_MEMO_FILE_LIMIT);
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

export function getStepMemoFiles(
  memos: Record<string, GenreMemoEntry> | undefined,
  phaseId: string | null | undefined,
): IssueWorkFile[] {
  if (!memos) return [];
  return memos[stepMemoKey(phaseId)]?.workFiles ?? [];
}

function memoFileKey(file: IssueWorkFile): string {
  return `${file.kind}:${file.refId}`;
}

/**
 * 課題タブのメモ。共通キーを先に読み、以前のステップ単位メモも同じ一覧へまとめる。
 * 同じドキュメントは1件だけ残す。
 */
export function getProjectMemoFiles(
  memos: Record<string, GenreMemoEntry> | undefined,
): IssueWorkFile[] {
  if (!memos) return [];
  const out: IssueWorkFile[] = [];
  const seen = new Set<string>();
  const pushFiles = (files: IssueWorkFile[] | undefined) => {
    for (const file of files ?? []) {
      const key = memoFileKey(file);
      if (seen.has(key) || seen.has(file.id)) continue;
      seen.add(key);
      seen.add(file.id);
      out.push(file);
    }
  };

  pushFiles(memos[PROJECT_MEMO_KEY]?.workFiles);
  const legacy = Object.entries(memos)
    .filter(([key]) => key !== PROJECT_MEMO_KEY)
    .sort((a, b) => (b[1].updatedAt ?? "").localeCompare(a[1].updatedAt ?? ""));
  for (const [, entry] of legacy) pushFiles(entry.workFiles);
  return out;
}

export function upsertStepMemoFiles(
  memos: Record<string, GenreMemoEntry> | undefined,
  phaseId: string | null | undefined,
  workFiles: IssueWorkFile[],
): Record<string, GenreMemoEntry> {
  const next = { ...(memos ?? {}) };
  const key = stepMemoKey(phaseId);
  const serialized = serializeIssueWorkFiles(workFiles);
  if (serialized.length === 0) {
    delete next[key];
    return next;
  }
  next[key] = {
    workFiles: serialized,
    updatedAt: new Date().toISOString(),
  };
  return next;
}

/** 共通メモへ保存し、ステップ単位の古いキーは残さない */
export function upsertProjectMemoFiles(
  _memos: Record<string, GenreMemoEntry> | undefined,
  workFiles: IssueWorkFile[],
): Record<string, GenreMemoEntry> {
  const serialized = serializeIssueWorkFiles(workFiles);
  if (serialized.length === 0) return {};
  return {
    [PROJECT_MEMO_KEY]: {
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
 * ミッションのファイルをステップのメモへ入れる。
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
    if (next.length >= PROJECT_MEMO_FILE_LIMIT) return { ok: false, reason: "full" };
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
    exceptMemoFileId?: string;
  },
): boolean {
  const sameRef = (candidate: IssueWorkFile) => candidate.kind === file.kind && candidate.refId === file.refId;

  for (const issue of input.issues) {
    for (const candidate of issue.workFiles ?? []) {
      if (input.exceptIssueId && issue.id === input.exceptIssueId && candidate.id === file.id) continue;
      if (sameRef(candidate)) return true;
    }
  }
  for (const [key, entry] of Object.entries(input.memos ?? {})) {
    for (const candidate of entry.workFiles ?? []) {
      if (input.exceptMemoFileId && candidate.id === input.exceptMemoFileId) continue;
      if (input.exceptMemoKey && key === input.exceptMemoKey && candidate.id === file.id) continue;
      if (sameRef(candidate)) return true;
    }
  }
  return false;
}
