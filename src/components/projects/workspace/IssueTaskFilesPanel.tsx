"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useFullscreenCoverStyles } from "@/hooks/useFullscreenCoverStyle";
import { useImmersiveWorkEditorLock } from "@/hooks/useImmersiveWorkEditorLock";

function subscribeNever() {
  return () => {};
}

import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  MoreVertical,
  Pin,
  Plus,
  StickyNote,
  X,
} from "lucide-react";
import {
  ProjectGoogleDocsShell,
  type ProjectGoogleDocsShellHandle,
} from "@/components/projects/ProjectGoogleDocsShell";
import { IssuePhotoViewer } from "@/components/projects/workspace/IssuePhotoViewer";
import { appendImageToBoard, IssueWorkspaceCanvas } from "@/components/projects/workspace/IssueWorkspaceCanvas";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionDueSheet } from "@/components/projects/workspace/missions/MissionDueSheet";
import { MissionFaces } from "@/components/projects/workspace/missions/MissionFaces";
import { MissionGenreTile } from "@/components/projects/workspace/missions/MissionGenreTile";
import { MissionSubmitConfirmDialog } from "@/components/projects/workspace/missions/MissionSubmitConfirmDialog";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { wordCountFromDocContent } from "@/lib/projects/documents";
import { uploadProjectImage } from "@/lib/projects/uploadProjectImage";
import { deleteProjectBoard } from "@/lib/projects/whiteboard/boardApi";
import { supabase } from "@/lib/supabase";
import { assigneeNames, issueAssigneeIds } from "@/lib/workspace/issueAssignees";
import { daysUntilDue, isoToDateInput, isIssueSubmitted, type IssueWork } from "@/lib/workspace/issueWork";
import { groupMemoFilesByRoadmap } from "@/lib/workspace/genreMemos";
import { stripWorkflowFromDescription } from "@/lib/workspace/issueWorkflow";
import { dueLabel } from "@/lib/workspace/missionHelpers";
import type { GenreDisplayMeta } from "@/lib/workspace/taskGenres";
import {
  appendFileItem,
  createWorkFileId,
  defaultTitle,
  fileItems,
  isCollectSlot,
  markWorkFileComplete,
  newCanvasWorkFile,
  newLinkSlotFile,
  newPhotoSlotFile,
  normalizeExternalUrl,
  removeFileItem,
  removeWorkFile,
  renameWorkFile,
  requiredFilesReady,
  resolveDraftLinkCreation,
  setWorkFilePhase,
  setWorkFilePinned,
  sortWorkFilesByUpdated,
  upsertWorkFile,
  type IssueWorkFile,
  type IssueWorkFileItem,
  type IssueWorkFileKind,
} from "@/lib/workspace/issueWorkFiles";
import {
  clearIssueWorkOpen,
  readIssueWorkOpen,
  writeIssueWorkOpen,
} from "@/lib/workspace/issueWorkOpenMemory";
import { createEmptyBoard, type IssueWorkspaceBoard } from "@/lib/workspace/issueWorkspaceBoard";
import type { Issue, Member } from "@/lib/workspace/types";

type Props = {
  issue: Issue;
  members: Member[];
  stepLabel: string;
  genreLabel: string;
  /** ミッション名の横に出すジャンルのアイコン */
  genre?: GenreDisplayMeta;
  uid: string | null;
  canEdit: boolean;
  onBack: () => void;
  onSaveWork: (patch: Partial<IssueWork>) => Promise<void>;
  /** 期限（YYYY-MM-DD）。空なら期限なし */
  onSaveDueDate?: (dueKey: string) => Promise<void>;
  onDelete?: () => Promise<void>;
  registerBackHandler: (handler: (() => boolean) | null) => void;
  /** memo: 課題メタ（期限・提出など）なしのジャンルメモ */
  variant?: "issue" | "memo";
  /** ミッションのファイルを、課題タブのメモへ残す */
  onSaveFilesToMemo?: (files: IssueWorkFile[]) => Promise<void>;
  /** false のとき、ドキュメント／ボード本体は消さない（メモ側が同じ実体を使っている） */
  shouldDeleteStoredFile?: (file: IssueWorkFile) => boolean;
  /** メモをロードマップごとに分けるときのステップ一覧 */
  memoPhases?: Array<{ id: string; title: string }>;
};

function DocIcon() {
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E8F0FE] text-[#4285F4]">
      <FileText className="h-5 w-5" aria-hidden />
    </span>
  );
}

function BoardIcon() {
  return (
    <svg width="36" height="36" viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <rect x="3" y="4" width="18" height="16" rx="2" fill="#EDE9FE" stroke="#7C3AED" strokeWidth="1.4" />
      <path
        d="M7 15c1.2-2.2 2.2-3.2 3.4-3.2 1.4 0 1.6 2 3 2 1.1 0 2-1.2 3.2-3.2"
        fill="none"
        stroke="#7C3AED"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CanvasIcon() {
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFF3E0] text-[#E65100]">
      <StickyNote className="h-5 w-5" aria-hidden />
    </span>
  );
}

function PhotoIcon({ url }: { url?: string }) {
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- user-uploaded preview
      <img src={url} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />
    );
  }
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E8F5E9] text-[#2E7D32]">
      <ImageIcon className="h-5 w-5" aria-hidden />
    </span>
  );
}

function LinkIcon() {
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E3F2FD] text-[#1565C0]">
      <Link2 className="h-5 w-5" aria-hidden />
    </span>
  );
}

function formatUpdated(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(locale === "en" ? "en-US" : "ja-JP", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** 「1/5」のような短い日付 */
function shortDate(iso?: string | null): string {
  const [, month, day] = isoToDateInput(iso).split("-");
  return month && day ? `${Number(month)}/${Number(day)}` : "";
}

function FileIcon({ kind, url }: { kind: IssueWorkFileKind; url?: string }) {
  if (kind === "doc") return <DocIcon />;
  if (kind === "board") return <BoardIcon />;
  if (kind === "photo") return <PhotoIcon url={url} />;
  if (kind === "link") return <LinkIcon />;
  return <CanvasIcon />;
}

function kindLabel(kind: IssueWorkFileKind, tx: (ja: string, en: string) => string) {
  if (kind === "doc") return tx("ドキュメント", "Document");
  if (kind === "board") return tx("ホワイトボード", "Whiteboard");
  if (kind === "photo") return tx("写真依頼", "Photo request");
  if (kind === "link") return tx("リンク依頼", "Link request");
  return tx("作業スペース", "Workspace");
}

/** 追加できるファイル。＋メニューと、ファイルが無いときの選択肢で使う */
const ADD_KINDS: IssueWorkFileKind[] = ["doc", "canvas", "photo", "link"];

function addKindHint(kind: IssueWorkFileKind, tx: (ja: string, en: string) => string) {
  if (kind === "doc") return tx("文章でまとめる", "Write it up");
  if (kind === "photo") return tx("写真を集める", "Collect photos");
  if (kind === "link") return tx("URLを集める", "Collect links");
  return tx("自由に書き出す", "Sketch freely");
}

const DOC_EDITOR_CLASS = "moni-doc-editor";

/** レイアウト全面を覆う（bottom:0 禁止＝VV追従でジャンルが透けない） */
function DocEditorViewport({ children }: { children: ReactNode }) {
  const { shell, shadow } = useFullscreenCoverStyles();
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed left-0 right-0 top-0 z-[239] bg-white"
        style={shadow}
      />
      <div
        className="fixed left-0 right-0 top-0 z-[240] flex flex-col overscroll-none bg-white"
        style={shell}
      >
        {children}
      </div>
    </>
  );
}

function CanvasEditorViewport({ children }: { children: ReactNode }) {
  const { shell, shadow } = useFullscreenCoverStyles();
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed left-0 right-0 top-0 z-[239] bg-white"
        style={shadow}
      />
      <div
        className="moni-board-no-native-select fixed left-0 right-0 top-0 z-[240] select-none overflow-hidden overscroll-none bg-white"
        style={{
          ...shell,
          WebkitUserSelect: "none",
          WebkitTouchCallout: "none",
          userSelect: "none",
        }}
      >
        {children}
      </div>
    </>
  );
}

export function IssueTaskFilesPanel({
  issue,
  members,
  stepLabel,
  genreLabel,
  genre,
  uid,
  canEdit,
  onBack,
  onSaveWork,
  onSaveDueDate,
  onDelete,
  registerBackHandler,
  variant = "issue",
  onSaveFilesToMemo,
  shouldDeleteStoredFile,
  memoPhases,
}: Props) {
  const { tx, locale } = useI18n();
  const isMemo = variant === "memo";
  const [files, setFiles] = useState<IssueWorkFile[]>(() => sortWorkFilesByUpdated(issue.workFiles ?? []));
  const [fabOpen, setFabOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [savingToMemo, setSavingToMemo] = useState(false);
  const [keepFilesInMemo, setKeepFilesInMemo] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [issueMenuOpen, setIssueMenuOpen] = useState(false);
  const [dueEditOpen, setDueEditOpen] = useState(false);
  const [confirmDeleteIssue, setConfirmDeleteIssue] = useState(false);
  const [deletingIssue, setDeletingIssue] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [openFileId, setOpenFileId] = useState<string | null>(() => {
    const remembered = readIssueWorkOpen(issue.projectId, issue.id);
    if (!remembered) return null;
    const exists = (issue.workFiles ?? []).some((file) => file.id === remembered.fileId);
    return exists ? remembered.fileId : null;
  });
  const portalReady = useSyncExternalStore(subscribeNever, () => true, () => false);
  const [docTitle, setDocTitle] = useState("");
  const [docContent, setDocContent] = useState("");
  const [docSaving, setDocSaving] = useState(false);
  const [canvasSaving, setCanvasSaving] = useState(false);
  const [canvasDraft, setCanvasDraft] = useState<IssueWorkspaceBoard>(() => createEmptyBoard());
  const [uploading, setUploading] = useState(false);
  const [linkDraftOpen, setLinkDraftOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [namePrompt, setNamePrompt] = useState<IssueWorkFileKind | null>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [phasePickerId, setPhasePickerId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftSlotItems, setDraftSlotItems] = useState<IssueWorkFileItem[]>([]);
  const [draftLinkUrl, setDraftLinkUrl] = useState("");
  const [draftLinkTitle, setDraftLinkTitle] = useState("");
  const [uploadingDraft, setUploadingDraft] = useState(false);
  const [photoViewerItemId, setPhotoViewerItemId] = useState<string | null>(null);
  const [linkItemMenuId, setLinkItemMenuId] = useState<string | null>(null);
  const [confirmDeleteLinkItemId, setConfirmDeleteLinkItemId] = useState<string | null>(null);
  const [deletingLinkItem, setDeletingLinkItem] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const slotPhotoInputRef = useRef<HTMLInputElement>(null);
  const draftPhotoRef = useRef<HTMLInputElement>(null);
  const canvasSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editorShellRef = useRef<ProjectGoogleDocsShellHandle>(null);
  const submitted = isMemo ? false : isIssueSubmitted(issue);
  const openFile = files.find((file) => file.id === openFileId) ?? null;
  const canSubmit = !isMemo && canEdit && !submitted && !submitting && requiredFilesReady(files);

  async function submitWork() {
    setConfirmSubmit(false);
    if (!canSubmit) return;
    setSubmitting(true);
    setError("");
    try {
      await onSaveWork({ submittedAt: new Date().toISOString(), workFiles: files });
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("提出できませんでした", "Couldn’t submit"));
    } finally {
      setSubmitting(false);
    }
  }

  const names = useMemo(() => {
    const map: Record<string, string> = {};
    for (const member of members) map[member.id] = member.name;
    return map;
  }, [members]);

  const memoPhaseTitle = useMemo(() => {
    const map: Record<string, string> = {};
    for (const phase of memoPhases ?? []) map[phase.id] = phase.title;
    return map;
  }, [memoPhases]);

  const memoGroups = useMemo(() => {
    if (!isMemo || !memoPhases || memoPhases.length === 0) return null;
    return groupMemoFilesByRoadmap(
      files,
      memoPhases.map((phase) => phase.id),
    );
  }, [files, isMemo, memoPhases]);

  const memoListEntries = useMemo(() => {
    if (!memoGroups) return files.map((file) => ({ kind: "file" as const, file }));
    const entries: Array<
      { kind: "header"; phaseId: string | null } | { kind: "file"; file: IssueWorkFile }
    > = [];
    for (const group of memoGroups) {
      entries.push({ kind: "header", phaseId: group.phaseId });
      for (const file of group.files) entries.push({ kind: "file", file });
    }
    return entries;
  }, [files, memoGroups]);

  useEffect(() => {
    setFiles(sortWorkFilesByUpdated(issue.workFiles ?? []));
  }, [issue.id, issue.workFiles]);

  // 課題を切り替えたとき、覚えていた作業ファイルを復元
  useEffect(() => {
    setDocTitle("");
    setDocContent("");
    setError("");
    setDueEditOpen(false);
    setConfirmSubmit(false);
    const remembered = readIssueWorkOpen(issue.projectId, issue.id);
    if (!remembered) {
      setOpenFileId(null);
      return;
    }
    const exists = (issue.workFiles ?? []).some((file) => file.id === remembered.fileId);
    setOpenFileId(exists ? remembered.fileId : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restore once per issue
  }, [issue.id, issue.projectId]);

  useEffect(() => {
    if (!openFileId) {
      clearIssueWorkOpen(issue.projectId, issue.id);
      return;
    }
    writeIssueWorkOpen(issue.projectId, issue.id, openFileId);
  }, [issue.id, issue.projectId, openFileId]);

  // 開いているファイルが消えたら閉じる
  useEffect(() => {
    if (!openFileId) return;
    if (files.some((file) => file.id === openFileId)) return;
    setOpenFileId(null);
  }, [files, openFileId]);

  // 復帰時: ドキュメント本文／キャンバスを読み込む
  useEffect(() => {
    if (!openFileId) return;
    const file = files.find((item) => item.id === openFileId);
    if (!file) return;
    if (file.kind === "canvas") {
      setCanvasDraft(file.canvasBoard ?? createEmptyBoard());
      return;
    }
    if (file.kind !== "doc") return;
    let cancelled = false;
    void (async () => {
      if (!supabase) return;
      const { data, error: err } = await supabase
        .from("project_documents")
        .select("id,title,content,updated_at")
        .eq("id", file.refId)
        .maybeSingle();
      if (cancelled) return;
      if (err || !data) {
        setError(err?.message ?? tx("ドキュメントが見つかりません", "Document not found"));
        return;
      }
      setDocTitle(typeof data.title === "string" ? data.title : file.title);
      setDocContent(typeof data.content === "string" ? data.content : "");
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hydrate once when restoring open file
  }, [openFileId, files, tx]);

  useEffect(() => {
    return () => {
      if (canvasSaveTimer.current) clearTimeout(canvasSaveTimer.current);
    };
  }, []);

  const persistFiles = useCallback(
    async (nextFiles: IssueWorkFile[], workspaceBoard?: IssueWorkspaceBoard | null) => {
      const sorted = sortWorkFilesByUpdated(nextFiles);
      setFiles(sorted);
      const primaryCanvas = sorted.find((file) => file.kind === "canvas");
      await onSaveWork({
        workFiles: sorted,
        workspaceBoard:
          workspaceBoard !== undefined
            ? workspaceBoard
            : primaryCanvas?.canvasBoard ?? issue.workspaceBoard ?? null,
      });
    },
    [issue.workspaceBoard, onSaveWork],
  );

  const closeEditor = useCallback(() => {
    setOpenFileId(null);
    setDocTitle("");
    setDocContent("");
    setFabOpen(false);
    setMenuId(null);
    setRenameId(null);
    setPhasePickerId(null);
    setLinkDraftOpen(false);
    setPhotoViewerItemId(null);
    setLinkItemMenuId(null);
    setConfirmDeleteLinkItemId(null);
    if (canvasSaveTimer.current) {
      clearTimeout(canvasSaveTimer.current);
      canvasSaveTimer.current = null;
    }
  }, []);

  // ⋯ メニュー外タップで閉じる（全画面 button だと画面全体が反応して見える）
  useEffect(() => {
    if (!linkItemMenuId) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-link-item-menu]")) return;
      event.preventDefault();
      event.stopPropagation();
      setLinkItemMenuId(null);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [linkItemMenuId]);

  const closeDocEditor = useCallback(() => {
    // ドキュメントタブと同様、シェル側の完了チェック経由で戻る
    closeEditor();
  }, [closeEditor]);

  const canvasDraftRef = useRef(canvasDraft);
  canvasDraftRef.current = canvasDraft;
  const filesRef = useRef(files);
  filesRef.current = files;

  const leaveMemoCanvas = useCallback(() => {
    if (canvasSaveTimer.current) {
      clearTimeout(canvasSaveTimer.current);
      canvasSaveTimer.current = null;
    }
    const current = filesRef.current.find((file) => file.id === openFileId);
    const saved = current?.kind === "canvas" ? (current.canvasBoard ?? createEmptyBoard()) : createEmptyBoard();
    const dirty = JSON.stringify(canvasDraftRef.current) !== JSON.stringify(saved);
    if (dirty) {
      const ok = window.confirm(
        tx("保存していない変更があります。保存せずに戻りますか？", "You have unsaved changes. Leave without saving?"),
      );
      if (!ok) return;
    }
    closeEditor();
  }, [closeEditor, openFileId, tx]);

  useEffect(() => {
    if (!openFile) {
      registerBackHandler(null);
      return;
    }
    registerBackHandler(() => {
      if (photoViewerItemId) {
        setPhotoViewerItemId(null);
        return true;
      }
      if (openFile.kind === "doc") {
        if (isMemo) {
          editorShellRef.current?.leaveWithoutSave();
          return true;
        }
        void editorShellRef.current?.flushAndSave().finally(() => closeDocEditor());
        return true;
      }
      if (openFile.kind === "canvas" && isMemo) {
        leaveMemoCanvas();
        return true;
      }
      closeEditor();
      return true;
    });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      registerBackHandler(null);
      document.body.style.overflow = previousOverflow;
    };
  }, [closeDocEditor, closeEditor, isMemo, leaveMemoCanvas, openFile, photoViewerItemId, registerBackHandler]);

  // 課題内ドキュメント編集中もメインタブと同じくヘッダー等を隠す
  useEffect(() => {
    if (!openFile || openFile.kind !== "doc") return;
    const root = document.documentElement;
    root.classList.add(DOC_EDITOR_CLASS);
    return () => root.classList.remove(DOC_EDITOR_CLASS);
  }, [openFile]);

  // 作業ボード／ドキュメント編集中は下のジャンル一覧を隠す（iOS キーボード隙間対策）
  useImmersiveWorkEditorLock(Boolean(openFile && (openFile.kind === "doc" || openFile.kind === "canvas")));

  async function openExisting(file: IssueWorkFile) {
    setError("");
    setMenuId(null);
    if (file.kind === "doc") {
      if (!supabase) {
        setError(tx("ドキュメントを開けません", "Can’t open the document"));
        return;
      }
      const { data, error: err } = await supabase
        .from("project_documents")
        .select("id,title,content,updated_at")
        .eq("id", file.refId)
        .maybeSingle();
      if (err || !data) {
        setError(err?.message ?? tx("ドキュメントが見つかりません", "Document not found"));
        return;
      }
      setDocTitle(typeof data.title === "string" ? data.title : file.title);
      setDocContent(typeof data.content === "string" ? data.content : "");
      setOpenFileId(file.id);
      return;
    }
    if (file.kind === "canvas") {
      setCanvasDraft(file.canvasBoard ?? createEmptyBoard());
      setOpenFileId(file.id);
      return;
    }
    if (isCollectSlot(file)) {
      setOpenFileId(file.id);
      return;
    }
    setOpenFileId(file.id);
  }

  function clearDraftSlotExtras() {
    setDraftSlotItems([]);
    setDraftLinkUrl("");
    setDraftLinkTitle("");
    setUploadingDraft(false);
    if (draftPhotoRef.current) draftPhotoRef.current.value = "";
  }

  function stampMemoPhase(file: IssueWorkFile): IssueWorkFile {
    if (!isMemo || file.phaseId || !issue.phaseId) return file;
    return { ...file, phaseId: issue.phaseId };
  }

  function openNamePrompt(kind: IssueWorkFileKind) {
    setFabOpen(false);
    setRenameId(null);
    setNamePrompt(kind);
    setDraftName(defaultTitle(kind));
    clearDraftSlotExtras();
    setError("");
  }

  function openRename(file: IssueWorkFile) {
    setFabOpen(false);
    setMenuId(null);
    setNamePrompt(null);
    setPhasePickerId(null);
    setRenameId(file.id);
    setDraftName(file.title || defaultTitle(file.kind));
    setError("");
  }

  async function addDraftPhotos(list: FileList | null) {
    if (!list || !canEdit || !uid || !supabase) return;
    setUploadingDraft(true);
    setError("");
    try {
      const added: IssueWorkFileItem[] = [];
      for (const file of Array.from(list)) {
        const uploaded = await uploadProjectImage(supabase, uid, "issue-photo", issue.id, file);
        added.push({
          id: createWorkFileId(),
          url: uploaded.publicUrl,
          title: file.name.replace(/\.[^.]+$/, "") || undefined,
          addedBy: uid,
          addedAt: new Date().toISOString(),
        });
      }
      setDraftSlotItems((prev) => [...prev, ...added]);
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("写真を追加できませんでした", "Couldn’t add the photo"));
    } finally {
      setUploadingDraft(false);
      if (draftPhotoRef.current) draftPhotoRef.current.value = "";
    }
  }

  function addDraftLink() {
    const url = normalizeExternalUrl(draftLinkUrl);
    if (!url) {
      setError(tx("正しいURLを入力してください", "Enter a valid URL"));
      return;
    }
    setError("");
    setDraftSlotItems((prev) => [
      ...prev,
      {
        id: createWorkFileId(),
        url,
        title: draftLinkTitle.trim() || undefined,
        addedBy: uid ?? undefined,
        addedAt: new Date().toISOString(),
      },
    ]);
    setDraftLinkUrl("");
    setDraftLinkTitle("");
  }

  async function createNamedFile() {
    if (!canEdit || !uid || !namePrompt) return;
    const name = draftName.trim() || defaultTitle(namePrompt);
    setCreating(true);
    setError("");
    try {
      let next: IssueWorkFile;
      if (namePrompt === "doc") {
        if (!supabase) throw new Error(tx("ドキュメントを作成できません", "Can’t create a document"));
        const { data, error: err } = await supabase
          .from("project_documents")
          .insert({
            project_id: issue.projectId,
            title: name,
            content: "",
            updated_by: uid,
          })
          .select("id,title,content,updated_at")
          .single();
        if (err || !data) throw new Error(err?.message ?? tx("ドキュメントの作成に失敗しました", "Couldn’t create document"));
        next = stampMemoPhase({
          id: createWorkFileId(),
          kind: "doc",
          title: data.title || name,
          refId: data.id,
          updatedAt: data.updated_at || new Date().toISOString(),
        });
        await persistFiles(upsertWorkFile(files, next));
        setDocTitle(next.title);
        setDocContent("");
        setOpenFileId(next.id);
      } else if (namePrompt === "canvas") {
        next = stampMemoPhase(newCanvasWorkFile(name));
        await persistFiles(upsertWorkFile(files, next), next.canvasBoard ?? createEmptyBoard());
        setCanvasDraft(next.canvasBoard ?? createEmptyBoard());
        setOpenFileId(next.id);
      } else if (namePrompt === "photo") {
        next = newPhotoSlotFile(name);
        for (const item of draftSlotItems) next = appendFileItem(next, item);
        next = stampMemoPhase(next);
        await persistFiles(upsertWorkFile(files, next));
        setOpenFileId(next.id);
      } else {
        const resolved = resolveDraftLinkCreation({
          fileName: name,
          draftItems: draftSlotItems,
          pendingUrl: draftLinkUrl,
          pendingTitle: draftLinkTitle,
          addedBy: uid,
        });
        if ("error" in resolved) {
          setError(tx("正しいURLを入力してください", "Enter a valid URL"));
          setCreating(false);
          return;
        }
        next = newLinkSlotFile(resolved.title);
        for (const item of resolved.items) next = appendFileItem(next, item);
        next = stampMemoPhase(next);
        await persistFiles(upsertWorkFile(files, next));
        setOpenFileId(next.id);
      }
      setNamePrompt(null);
      setDraftName("");
      clearDraftSlotExtras();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("作成に失敗しました", "Couldn’t create"));
    } finally {
      setCreating(false);
    }
  }

  async function saveRename() {
    if (!canEdit || !renameId) return;
    const file = files.find((item) => item.id === renameId);
    if (!file) {
      setRenameId(null);
      return;
    }
    const name = draftName.trim() || defaultTitle(file.kind);
    setCreating(true);
    setError("");
    try {
      if (file.kind === "doc" && supabase) {
        const { error: err } = await supabase.from("project_documents").update({ title: name }).eq("id", file.refId);
        if (err) throw new Error(err.message);
      }
      if (canvasSaveTimer.current) {
        clearTimeout(canvasSaveTimer.current);
        canvasSaveTimer.current = null;
      }
      const renamed = renameWorkFile(file, name);
      const canvasOpen = file.kind === "canvas" && openFileId === file.id;
      // メモの作業スペースは、名前だけ先に残し、描いた内容は保存ボタンまで書かない
      const next =
        canvasOpen && !isMemo ? { ...renamed, canvasBoard: canvasDraft } : renamed;
      await persistFiles(
        upsertWorkFile(files, next),
        canvasOpen && !isMemo ? canvasDraft : undefined,
      );
      if (openFileId === file.id && file.kind === "doc") setDocTitle(name);
      setRenameId(null);
      setDraftName("");
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("名前を変えられませんでした", "Couldn’t rename"));
    } finally {
      setCreating(false);
    }
  }

  async function moveFileToPhase(file: IssueWorkFile, phaseId: string | null) {
    if (!canEdit || !isMemo) return;
    setPhasePickerId(null);
    setMenuId(null);
    setError("");
    try {
      await persistFiles(upsertWorkFile(files, setWorkFilePhase(file, phaseId)));
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("分けられませんでした", "Couldn’t move the file"));
    }
  }

  async function addPhotosToOpenSlot(list: FileList | null) {
    if (!list || !canEdit || !uid || !supabase || !openFile || openFile.kind !== "photo") return;
    setUploading(true);
    setError("");
    try {
      let next = openFile;
      for (const file of Array.from(list)) {
        const uploaded = await uploadProjectImage(supabase, uid, "issue-photo", issue.id, file);
        next = appendFileItem(next, {
          url: uploaded.publicUrl,
          title: file.name.replace(/\.[^.]+$/, "") || undefined,
          addedBy: uid,
        });
      }
      await persistFiles(upsertWorkFile(files, next));
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("写真を追加できませんでした", "Couldn’t add the photo"));
    } finally {
      setUploading(false);
      if (slotPhotoInputRef.current) slotPhotoInputRef.current.value = "";
    }
  }

  async function deletePhotoItem(itemId: string) {
    if (!canEdit || !openFile || openFile.kind !== "photo") return;
    const next = removeFileItem(openFile, itemId);
    await persistFiles(upsertWorkFile(files, next));
    if (fileItems(next).length === 0) setPhotoViewerItemId(null);
  }

  async function deleteLinkItem(itemId: string) {
    if (!canEdit || submitted || !openFile || openFile.kind !== "link" || deletingLinkItem) return;
    setDeletingLinkItem(true);
    setError("");
    try {
      const next = removeFileItem(openFile, itemId);
      await persistFiles(upsertWorkFile(files, next));
      setConfirmDeleteLinkItemId(null);
      setLinkItemMenuId(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("リンクを削除できませんでした", "Couldn’t delete the link"));
    } finally {
      setDeletingLinkItem(false);
    }
  }

  async function addLinkToOpenSlot() {
    if (!canEdit || !openFile || openFile.kind !== "link") return;
    const url = normalizeExternalUrl(linkUrl);
    if (!url) {
      setError(tx("正しいURLを入力してください", "Enter a valid URL"));
      return;
    }
    setCreating(true);
    setError("");
    try {
      const next = appendFileItem(openFile, {
        url,
        title: linkTitle.trim() || undefined,
        addedBy: uid ?? undefined,
      });
      await persistFiles(upsertWorkFile(files, next));
      setLinkDraftOpen(false);
      setLinkUrl("");
      setLinkTitle("");
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("リンクを追加できませんでした", "Couldn’t add the link"));
    } finally {
      setCreating(false);
    }
  }

  async function markFileComplete(file: IssueWorkFile) {
    if (!canEdit || submitted || !file.required || file.completedAt) return;
    const next = markWorkFileComplete(file, true);
    await persistFiles(upsertWorkFile(files, next));
  }

  async function undoFileComplete(file: IssueWorkFile) {
    if (!canEdit || submitted || !file.required || !file.completedAt) return;
    const next = markWorkFileComplete(file, false);
    await persistFiles(upsertWorkFile(files, next));
  }

  async function deleteFile(file: IssueWorkFile) {
    if (!canEdit) return;
    setMenuId(null);
    setError("");
    try {
      const dropStored = shouldDeleteStoredFile ? shouldDeleteStoredFile(file) : true;
      if (dropStored && file.kind === "doc" && supabase) {
        await supabase.from("project_documents").delete().eq("id", file.refId);
      }
      if (dropStored && file.kind === "board") {
        await deleteProjectBoard(file.refId);
      }
      const next = removeWorkFile(files, file.id);
      await persistFiles(next);
      if (openFileId === file.id) closeEditor();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("削除に失敗しました", "Couldn’t delete"));
    }
  }

  async function saveFilesToMemo(nextFiles: IssueWorkFile[]) {
    if (!canEdit || !onSaveFilesToMemo || nextFiles.length === 0 || savingToMemo) return;
    setMenuId(null);
    setIssueMenuOpen(false);
    setSavingToMemo(true);
    setError("");
    setNotice("");
    try {
      await onSaveFilesToMemo(nextFiles);
      setNotice(tx("メモに保存しました", "Saved to the memo"));
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("メモに保存できませんでした", "Couldn’t save to the memo"));
    } finally {
      setSavingToMemo(false);
    }
  }

  async function saveDocument(payload?: { title: string; content: string }) {
    if (!supabase || !uid || !openFile || openFile.kind !== "doc" || !canEdit) return;
    setDocSaving(true);
    setError("");
    try {
      const title = (payload?.title ?? docTitle).trim() || defaultTitle("doc");
      const content = payload?.content ?? docContent;
      const now = new Date().toISOString();
      const { error: err } = await supabase
        .from("project_documents")
        .update({ title, content, updated_by: uid, updated_at: now })
        .eq("id", openFile.refId);
      if (err) throw new Error(err.message);
      setDocTitle(title);
      setDocContent(content);
      await persistFiles(upsertWorkFile(files, { ...openFile, title, updatedAt: now }));
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("保存に失敗しました", "Couldn’t save"));
      throw e;
    } finally {
      setDocSaving(false);
    }
  }

  function persistCanvas(board: IssueWorkspaceBoard) {
    if (!openFile || openFile.kind !== "canvas") return;
    setCanvasDraft(board);
    if (isMemo) return;
    if (canvasSaveTimer.current) clearTimeout(canvasSaveTimer.current);
    canvasSaveTimer.current = setTimeout(() => {
      const next: IssueWorkFile = {
        ...openFile,
        canvasBoard: board,
        updatedAt: new Date().toISOString(),
      };
      void persistFiles(upsertWorkFile(files, next), board);
    }, 400);
  }

  async function saveMemoCanvas() {
    if (!isMemo || !canEdit || !openFile || openFile.kind !== "canvas" || canvasSaving) return;
    if (canvasSaveTimer.current) {
      clearTimeout(canvasSaveTimer.current);
      canvasSaveTimer.current = null;
    }
    setCanvasSaving(true);
    setError("");
    try {
      const next: IssueWorkFile = {
        ...openFile,
        canvasBoard: canvasDraft,
        updatedAt: new Date().toISOString(),
      };
      await persistFiles(upsertWorkFile(files, next), canvasDraft);
      setNotice(tx("メモに保存しました", "Saved to the memo"));
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("保存に失敗しました", "Couldn’t save"));
    } finally {
      setCanvasSaving(false);
    }
  }

  async function addPhotos(list: FileList | null) {
    if (!list || !uid || !openFile || openFile.kind !== "canvas") return;
    setUploading(true);
    setError("");
    try {
      if (!supabase) throw new Error(tx("画像を保存できません", "Can’t save the photo"));
      let nextBoard = canvasDraft;
      for (const file of Array.from(list)) {
        const result = await uploadProjectImage(supabase, uid, "issue-photo", issue.id, file);
        nextBoard = await appendImageToBoard(nextBoard, result.publicUrl);
      }
      if (canvasSaveTimer.current) clearTimeout(canvasSaveTimer.current);
      setCanvasDraft(nextBoard);
      if (isMemo) return;
      const next: IssueWorkFile = {
        ...openFile,
        canvasBoard: nextBoard,
        updatedAt: new Date().toISOString(),
      };
      await persistFiles(upsertWorkFile(files, next), nextBoard);
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("画像を追加できませんでした", "Couldn’t add the photo"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const dueDays = daysUntilDue(issue.dueDate);
  const dueText =
    dueDays == null
      ? tx("期限なし", "No deadline")
      : dueDays > 0
        ? tx(`期限まであと${dueDays}日（${isoToDateInput(issue.dueDate)}）`, `${dueDays} days left (${isoToDateInput(issue.dueDate)})`)
        : dueDays === 0
          ? tx(`期限は今日（${isoToDateInput(issue.dueDate)}）`, `Due today (${isoToDateInput(issue.dueDate)})`)
          : tx(`期限を${Math.abs(dueDays)}日過ぎています（${isoToDateInput(issue.dueDate)}）`, `${Math.abs(dueDays)} days overdue (${isoToDateInput(issue.dueDate)})`);

  const due = dueLabel(issue.dueDate, tx);
  const dueShort = due?.text ?? tx("期限なし", "No due date");
  const people = issueAssigneeIds(issue).flatMap((id) => members.find((member) => member.id === id) ?? []);
  const description = isMemo ? "" : stripWorkflowFromDescription(issue.description);
  /** 「12/28〜1/1」。始める日が無ければ期限の日付だけ */
  const beginDate = shortDate(issue.beginAt);
  const dateRange = `${beginDate ? `${beginDate}〜` : ""}${shortDate(issue.dueDate)}`;
  const dueChipClass = `inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13.5px] font-bold tabular-nums ${
    due?.urgent ? "bg-[#FCE8E6] text-[#c5221f]" : due ? "bg-[#FFF3E0] text-[#9A5200]" : "bg-[#f1f3f4] text-[#5f6368]"
  }`;
  const requiredFiles = files.filter((file) => file.required);
  const requiredLeft = requiredFiles.filter((file) => !file.completedAt).length;
  /** ファイルが無いミッションでは、＋の代わりに選択肢をそのまま並べる */
  const showAddTiles = !isMemo && canEdit && !submitted && files.length === 0;

  const assignee = assigneeNames(issue, names).join("、") || tx("担当未設定", "No assignee");

  const linkDraftPortal =
    linkDraftOpen && portalReady
      ? createPortal(
          <div className="fixed inset-0 z-[270] flex items-end justify-center bg-black/40 p-4 sm:items-center">
            <button
              type="button"
              className="absolute inset-0"
              aria-label={tx("閉じる", "Close")}
              onClick={() => {
                setLinkDraftOpen(false);
                setError("");
              }}
            />
            <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-4 shadow-xl">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-zinc-900">{tx("リンクを入れる", "Add link")}</h2>
                <button
                  type="button"
                  className="rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100"
                  aria-label={tx("閉じる", "Close")}
                  onClick={() => {
                    setLinkDraftOpen(false);
                    setError("");
                  }}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <label className="block text-[13px] font-semibold text-zinc-700">
                {tx("URL", "URL")}
                <input
                  type="text"
                  inputMode="url"
                  autoCapitalize="off"
                  autoCorrect="off"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://"
                  className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[15px] text-zinc-900 outline-none focus:border-[#1a73e8]"
                  autoFocus
                />
              </label>
              <label className="mt-3 block text-[13px] font-semibold text-zinc-700">
                {tx("タイトル（任意）", "Title (optional)")}
                <input
                  type="text"
                  value={linkTitle}
                  onChange={(e) => setLinkTitle(e.target.value)}
                  placeholder={tx("表示名", "Display name")}
                  className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[15px] text-zinc-900 outline-none focus:border-[#1a73e8]"
                />
              </label>
              {error ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
                  onClick={() => {
                    setLinkDraftOpen(false);
                    setError("");
                  }}
                >
                  {tx("キャンセル", "Cancel")}
                </button>
                <button
                  type="button"
                  disabled={creating || !linkUrl.trim()}
                  onClick={() => void addLinkToOpenSlot()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1a73e8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1765cc] disabled:opacity-50"
                >
                  <ExternalLink className="h-4 w-4" aria-hidden />
                  {tx("追加", "Add")}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  if (openFile && portalReady) {
    if (openFile.kind === "doc") {
      return createPortal(
        <DocEditorViewport>
          {error ? (
            <p className="shrink-0 border-b border-rose-100 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>
          ) : null}
          <div className="min-h-0 flex-1">
            <ProjectGoogleDocsShell
              ref={editorShellRef}
              activeDocId={openFile.refId}
              documents={[{ id: openFile.refId, content: docContent }]}
              docTitle={docTitle}
              onDocTitleChange={setDocTitle}
              onDocContentChange={setDocContent}
              onSave={(payload) => saveDocument(payload)}
              saving={docSaving}
              autoSave={canEdit && !isMemo}
              editable={canEdit}
              explicitSave={isMemo}
              wordCount={wordCountFromDocContent(docContent)}
              updatedByLabel={assignee}
              hideSidebar
              fullscreen
              appearance="paper"
              onBack={closeDocEditor}
              onUploadImage={
                canEdit && uid
                  ? async (file) => {
                      if (!supabase) throw new Error("upload unavailable");
                      const uploaded = await uploadProjectImage(supabase, uid, "project-doc", issue.projectId, file);
                      return uploaded.publicUrl;
                    }
                  : undefined
              }
            />
          </div>
        </DocEditorViewport>,
        document.body,
      );
    }

    if (openFile.kind === "board") {
      return createPortal(
        <div className="fixed inset-0 z-[240] flex flex-col bg-white">
          <div className="flex shrink-0 items-center gap-2 border-b border-zinc-200 px-3 py-2">
            <button
              type="button"
              onClick={closeEditor}
              className="inline-flex h-10 items-center gap-1 rounded-full px-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-100"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {tx("戻る", "Back")}
            </button>
            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-zinc-900">{openFile.title}</p>
          </div>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <p className="text-sm text-zinc-600">
              {tx(
                "ホワイトボードは終了しました。このファイルは削除できます。",
                "Whiteboard is no longer available. You can delete this file.",
              )}
            </p>
            {canEdit ? (
              <button
                type="button"
                onClick={() => void deleteFile(openFile)}
                className="rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
              >
                {tx("削除", "Delete")}
              </button>
            ) : null}
          </div>
        </div>,
        document.body,
      );
    }

    if (openFile.kind === "photo" || openFile.kind === "link") {
      const items = fileItems(openFile);
      const canAdd = canEdit && !submitted;
      const confirmDeleteLinkItem =
        openFile.kind === "link" && confirmDeleteLinkItemId
          ? items.find((item) => item.id === confirmDeleteLinkItemId) ?? null
          : null;
      return (
        <>
          {createPortal(
        <div className="fixed inset-0 z-[240] flex flex-col bg-white">
          <div className="flex shrink-0 items-center gap-2 border-b border-zinc-200 px-3 py-2">
            <button
              type="button"
              onClick={closeEditor}
              className="inline-flex h-10 items-center gap-1 rounded-full px-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-100"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {tx("戻る", "Back")}
            </button>
            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-zinc-900">{openFile.title}</p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <p className="mb-3 text-[13px] text-zinc-500">
              {openFile.kind === "photo"
                ? tx("担当者が写真をここに追加します。", "Assignees add photos here.")
                : tx("担当者がリンクをここに追加します。", "Assignees add links here.")}
            </p>
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className={`relative rounded-2xl border border-zinc-200 bg-white ${
                    openFile.kind === "photo" ? "overflow-hidden" : ""
                  } ${linkItemMenuId === item.id ? "z-20" : ""}`}
                >
                  {openFile.kind === "photo" ? (
                    <button
                      type="button"
                      onClick={() => setPhotoViewerItemId(item.id)}
                      className="block w-full bg-zinc-50 text-left"
                      aria-label={item.title || tx("写真を開く", "Open photo")}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- slot photo */}
                      <img src={item.url} alt={item.title || ""} className="max-h-80 w-full object-contain" />
                    </button>
                  ) : (
                    <div className="flex items-stretch">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-w-0 flex-1 items-center gap-2 px-4 py-3 text-sm font-semibold text-[#1565C0] hover:bg-zinc-50"
                      >
                        <ExternalLink className="h-4 w-4 shrink-0" />
                        <span className="min-w-0 truncate">{item.title || item.url}</span>
                      </a>
                      {canAdd ? (
                        <div data-link-item-menu className="relative flex shrink-0 items-center pr-1">
                          <button
                            type="button"
                            className="rounded-full p-2 text-[#5f6368] hover:bg-[#f1f3f4]"
                            aria-label={tx("その他", "More")}
                            aria-expanded={linkItemMenuId === item.id}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setLinkItemMenuId((prev) => (prev === item.id ? null : item.id));
                            }}
                          >
                            <MoreVertical className="h-5 w-5" aria-hidden />
                          </button>
                          {linkItemMenuId === item.id ? (
                            <div className="absolute right-0 top-[calc(100%-0.25rem)] z-50 min-w-[148px] rounded-lg border border-[#dadce0] bg-white py-1 shadow-lg">
                              <button
                                type="button"
                                className="block w-full px-4 py-2.5 text-left text-[14px] text-[#d93025] hover:bg-[#fce8e6]"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setLinkItemMenuId(null);
                                  setConfirmDeleteLinkItemId(item.id);
                                }}
                              >
                                {tx("削除", "Delete")}
                              </button>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              ))}

              {canAdd ? (
                <>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => {
                      if (openFile.kind === "photo") slotPhotoInputRef.current?.click();
                      else {
                        setLinkDraftOpen(true);
                        setError("");
                      }
                    }}
                    className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#F0B85A] bg-[#FFF8EE] px-4 py-10 text-[14px] font-bold text-[#9A5B1F] transition hover:bg-[#FFF3E0] disabled:opacity-50"
                  >
                    <Plus className="h-6 w-6" aria-hidden strokeWidth={2.5} />
                    {openFile.kind === "photo"
                      ? uploading
                        ? tx("アップロード中…", "Uploading…")
                        : items.length === 0
                          ? tx("写真を追加", "Add photos")
                          : tx("さらに写真を追加", "Add more photos")
                      : items.length === 0
                        ? tx("リンクを追加", "Add link")
                        : tx("さらにリンクを追加", "Add another link")}
                    {items.length === 0 ? (
                      <span className="text-[12px] font-semibold text-[#9A5B1F]/70">
                        {tx("まだ何もありません", "Nothing yet")}
                      </span>
                    ) : null}
                  </button>
                  {openFile.kind === "photo" ? (
                    <input
                      ref={slotPhotoInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(event) => void addPhotosToOpenSlot(event.target.files)}
                    />
                  ) : null}
                </>
              ) : items.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-10 text-center text-sm text-zinc-500">
                  {tx("まだ何もありません", "Nothing yet")}
                </p>
              ) : null}
            </div>
            {error ? <p className="mt-3 text-sm text-rose-600">{error}</p> : null}
          </div>
          {openFile.kind === "photo" && photoViewerItemId ? (
            <IssuePhotoViewer
              items={items}
              initialItemId={photoViewerItemId}
              canDelete={canEdit && !submitted}
              onClose={() => setPhotoViewerItemId(null)}
              onDelete={(itemId) => deletePhotoItem(itemId)}
            />
          ) : null}
          {confirmDeleteLinkItem ? (
            <div className="absolute inset-0 z-[250] flex items-center justify-center bg-black/40 p-4">
              <div
                role="dialog"
                aria-modal
                aria-labelledby="link-item-delete-title"
                className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
              >
                <h3 id="link-item-delete-title" className="text-base font-semibold text-[#202124]">
                  {tx("このリンクを削除しますか？", "Delete this link?")}
                </h3>
                <p className="mt-2 break-all text-sm text-[#5f6368]">
                  {tx(
                    `「${confirmDeleteLinkItem.title || confirmDeleteLinkItem.url}」を削除します。この操作は取り消せません。`,
                    `“${confirmDeleteLinkItem.title || confirmDeleteLinkItem.url}” will be deleted. This can’t be undone.`,
                  )}
                </p>
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    className="rounded-lg px-4 py-2 text-sm font-medium text-[#5f6368] hover:bg-[#f1f3f4]"
                    disabled={deletingLinkItem}
                    onClick={() => setConfirmDeleteLinkItemId(null)}
                  >
                    {tx("キャンセル", "Cancel")}
                  </button>
                  <button
                    type="button"
                    className="rounded-lg bg-[#d93025] px-4 py-2 text-sm font-semibold text-white hover:bg-[#c5221f] disabled:opacity-60"
                    disabled={deletingLinkItem}
                    onClick={() => void deleteLinkItem(confirmDeleteLinkItem.id)}
                  >
                    {deletingLinkItem ? tx("削除中…", "Deleting…") : tx("削除する", "Delete")}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>,
        document.body,
          )}
          {linkDraftPortal}
        </>
      );
    }

    if (openFile.kind === "canvas") {
      return createPortal(
        <CanvasEditorViewport>
          <IssueWorkspaceCanvas
            board={canvasDraft}
            canEdit={canEdit}
            uploading={uploading}
            fullscreen
            storageKey={`issue:${issue.projectId}:${issue.id}:${openFile.id}`}
            onChange={persistCanvas}
            onRequestPhoto={() => fileRef.current?.click()}
            toolbarStart={
              <div className="flex max-w-[min(78vw,420px)] items-center gap-1">
                <button
                  type="button"
                  data-board-ui
                  onClick={isMemo ? leaveMemoCanvas : closeEditor}
                  className="inline-flex h-10 shrink-0 items-center gap-0.5 rounded-xl border border-zinc-200 bg-white px-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden />
                  <span>{tx("戻る", "Back")}</span>
                </button>
                {canEdit ? (
                  <button
                    type="button"
                    data-board-ui
                    onClick={() => openRename(openFile)}
                    className="min-w-0 truncate rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-left text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                    aria-label={tx("作業スペースの名前を変える", "Rename workspace")}
                  >
                    {openFile.title?.trim() || defaultTitle("canvas")}
                  </button>
                ) : (
                  <p className="min-w-0 truncate rounded-xl bg-white/90 px-2.5 py-2 text-xs font-semibold text-zinc-800">
                    {openFile.title?.trim() || defaultTitle("canvas")}
                  </p>
                )}
                {isMemo && canEdit ? (
                  <button
                    type="button"
                    data-board-ui
                    disabled={canvasSaving}
                    onClick={() => void saveMemoCanvas()}
                    className="inline-flex h-10 shrink-0 items-center rounded-xl bg-[#FF9600] px-3 text-xs font-semibold text-white hover:bg-[#F08A00] disabled:opacity-50"
                  >
                    {canvasSaving ? tx("保存中…", "Saving…") : tx("保存", "Save")}
                  </button>
                ) : null}
              </div>
            }
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(event) => void addPhotos(event.target.files)}
          />
          {error ? (
            <p className="absolute bottom-4 left-1/2 z-10 max-w-sm -translate-x-1/2 rounded-full bg-rose-600 px-4 py-2 text-center text-sm font-semibold text-white shadow-lg">
              {error}
            </p>
          ) : notice && isMemo ? (
            <p className="absolute bottom-4 left-1/2 z-10 max-w-sm -translate-x-1/2 rounded-full bg-[#2E7D32] px-4 py-2 text-center text-sm font-semibold text-white shadow-lg">
              {notice}
            </p>
          ) : null}
          {renameId && portalReady
            ? createPortal(
                <div className="fixed inset-0 z-[520] flex items-end justify-center bg-black/40 p-4 sm:items-center">
                  <button
                    type="button"
                    className="absolute inset-0"
                    aria-label={tx("閉じる", "Close")}
                    onClick={() => setRenameId(null)}
                  />
                  <div className="relative z-10 w-full max-w-md rounded-2xl bg-white p-4 shadow-xl">
                    <h2 className="text-base font-bold text-zinc-900">{tx("作業スペースの名前", "Workspace name")}</h2>
                    <input
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      className="mt-3 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[15px] outline-none focus:border-[#FF9600]"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void saveRename();
                        }
                      }}
                    />
                    {error ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}
                    <div className="mt-4 flex justify-end gap-2">
                      <button
                        type="button"
                        className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
                        onClick={() => setRenameId(null)}
                      >
                        {tx("キャンセル", "Cancel")}
                      </button>
                      <button
                        type="button"
                        disabled={creating}
                        onClick={() => void saveRename()}
                        className="inline-flex items-center justify-center rounded-full bg-[#FF9600] px-4 py-2 text-[14px] font-bold text-white shadow-sm transition hover:bg-[#F08900] disabled:opacity-50"
                      >
                        {creating ? tx("保存中…", "Saving…") : tx("保存", "Save")}
                      </button>
                    </div>
                  </div>
                </div>,
                document.body,
              )
            : null}
        </CanvasEditorViewport>,
        document.body,
      );
    }
  }

  return (
    <div className="relative mx-auto flex min-h-[calc(100dvh-1.5rem)] w-full max-w-3xl flex-col">
      {/* 上：背景グラデーションが見えるヘッダー／期限 */}
      <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-zinc-100"
          aria-label={tx("戻る", "Back")}
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <p className={`truncate font-semibold text-zinc-500 ${isMemo ? "text-[11px]" : "text-[12.5px]"}`}>
            {stepLabel}
            {genreLabel ? (
              <>
                <span className="text-zinc-300"> · </span>
                {genreLabel}
              </>
            ) : null}
          </p>
          {isMemo ? (
            <h1 className="truncate text-xl font-bold tracking-tight text-zinc-950">{tx("メモ", "Memo")}</h1>
          ) : null}
        </div>
        {!isMemo && canEdit ? (
          <div className="relative shrink-0">
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-zinc-700 hover:bg-zinc-100"
              aria-label={tx("ミッションの操作", "Mission options")}
              aria-expanded={issueMenuOpen}
              onClick={() => setIssueMenuOpen((open) => !open)}
            >
              <MoreVertical className="h-5 w-5" aria-hidden />
            </button>
            {issueMenuOpen ? (
              <>
                <button
                  type="button"
                  className="fixed inset-0 z-40"
                  aria-label={tx("閉じる", "Close")}
                  onClick={() => setIssueMenuOpen(false)}
                />
                <div className="absolute right-0 top-[calc(100%+6px)] z-50 min-w-[160px] overflow-hidden rounded-xl border border-zinc-200 bg-white py-1 shadow-lg">
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-[14px] font-medium text-zinc-600 hover:bg-zinc-50"
                    onClick={() => {
                      setIssueMenuOpen(false);
                      void onSaveWork({
                        pinnedAt: issue.pinnedAt ? null : new Date().toISOString(),
                      });
                    }}
                  >
                    <Pin className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden strokeWidth={2.25} />
                    {issue.pinnedAt
                      ? tx("ピン留めを解除", "Unpin")
                      : tx("このミッションをピン留め", "Pin this mission")}
                  </button>
                  {onSaveFilesToMemo && files.length > 0 ? (
                    <button
                      type="button"
                      disabled={savingToMemo}
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-[14px] font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
                      onClick={() => void saveFilesToMemo(files)}
                    >
                      <StickyNote className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden strokeWidth={2.25} />
                      {tx("ファイルをメモに保存", "Save files to memo")}
                    </button>
                  ) : null}
                  {onDelete ? (
                    <button
                      type="button"
                      className="block w-full px-4 py-2.5 text-left text-[14px] font-bold text-[#d93025] hover:bg-[#fce8e6]"
                      onClick={() => {
                        setIssueMenuOpen(false);
                        setKeepFilesInMemo(false);
                        setConfirmDeleteIssue(true);
                      }}
                    >
                      {tx("削除する", "Delete")}
                    </button>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      {!isMemo ? (
        <div className="pb-1">
          <div className="flex items-start gap-3">
            {genre ? <MissionGenreTile meta={genre} size="lg" /> : null}
            <h1 className="min-w-0 flex-1 self-center break-words text-[20px] font-extrabold leading-snug text-[#202124]">
              {issue.pinnedAt ? (
                <Pin
                  className="mr-1.5 inline h-4 w-4 fill-[#FF9600] align-baseline text-[#FF9600]"
                  aria-label={tx("ピン留め中", "Pinned")}
                  strokeWidth={2.25}
                />
              ) : null}
              {issue.title}
            </h1>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            {canEdit && onSaveDueDate ? (
              <button
                type="button"
                onClick={() => setDueEditOpen(true)}
                className={`relative after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] active:opacity-60 ${dueChipClass}`}
                aria-label={tx(
                  `期限：${dueText}。${beginDate ? `開始 ${beginDate}。` : ""}日にちを変える`,
                  `${dueText}. ${beginDate ? `Starts ${beginDate}. ` : ""}Change the date`,
                )}
              >
                <CalendarDays className="h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden />
                {dueShort}
                {dateRange ? <span className="font-medium">{dateRange}</span> : null}
                <ChevronDown className="h-3.5 w-3.5 shrink-0" strokeWidth={2.6} aria-hidden />
              </button>
            ) : (
              <span className={dueChipClass}>
                <CalendarDays className="h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden />
                {dueShort}
                {dateRange ? <span className="font-medium">{dateRange}</span> : null}
              </span>
            )}
            <span className="flex min-w-0 items-center gap-2 text-[13px] text-[#5f6368]">
              {people.length > 0 ? <MissionFaces people={people} /> : null}
              <span className="min-w-0 truncate">{assignee}</span>
            </span>
          </div>
          {description ? (
            <p className="mt-3 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-[#3c4043]">
              {description}
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-[13px] font-semibold text-zinc-500">
          {tx(
            "課題タブのメモです。ステップが変わっても残ります。ロードマップごとに分けて、ドキュメントや作業スペースを置けます。",
            "Notes for the issues tab. They stay when the step changes, grouped by roadmap.",
          )}
        </p>
      )}
      </div>

      {notice ? (
        <p className="mt-3 rounded-xl bg-[#E8F5E9] px-3 py-2 text-center text-[13px] font-semibold text-[#2E7D32]">
          {notice}
        </p>
      ) : null}

      {/* 下：ファイル一覧から画面下端まで真っ白（親の pb-4 も打ち消す） */}
      <div
        className={`-mx-4 mb-[-1rem] mt-3 flex min-h-[min(52dvh,560px)] flex-1 flex-col bg-white ${
          isMemo
            ? "pb-[calc(6.5rem+1rem+env(safe-area-inset-bottom,0px))]"
            : "pb-[calc(8.5rem+1rem+env(safe-area-inset-bottom,0px))]"
        }`}
      >
        {isMemo ? (
          <div className="sticky top-0 z-10 border-b border-[#e8eaed] bg-white px-3 pb-2 pt-2 sm:px-4">
            <div className="flex items-center gap-2 rounded-full bg-[#f1f3f4] px-3 py-2.5">
              <FileText className="h-4 w-4 shrink-0 text-[#5f6368]" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-[14px] text-[#5f6368]">
                {tx("メモのファイル", "Files in this memo")}
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between px-1">
              <p className="text-[14px] text-[#202124]">{tx("ファイル", "Files")}</p>
              <LayoutGrid className="h-5 w-5 text-[#5f6368]" aria-hidden />
            </div>
          </div>
        ) : (
          <div className="flex min-h-[52px] items-center justify-between gap-3 border-b border-[#eceef0] px-4">
            <h2 className="text-[15px] font-extrabold text-[#202124]">
              {tx("ファイル", "Files")}
              {files.length > 0 ? (
                <span className="ml-1.5 text-[13px] font-medium text-[#5f6368]">{files.length}</span>
              ) : null}
            </h2>
            {requiredFiles.length > 0 ? (
              <p
                className={`flex items-center gap-1 text-[13px] font-bold ${
                  requiredLeft === 0 ? "text-[#4B7A1E]" : "text-[#9A5200]"
                }`}
              >
                {requiredLeft === 0 ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : null}
                {tx(
                  `必須 ${requiredFiles.length - requiredLeft}/${requiredFiles.length} 完了`,
                  `${requiredFiles.length - requiredLeft}/${requiredFiles.length} required done`,
                )}
              </p>
            ) : null}
          </div>
        )}

        <ul className="min-h-0 flex-1 divide-y divide-[#e8eaed] overflow-y-auto pb-8">
          {showAddTiles ? (
            <li className="px-4 py-5">
              <p className="text-[14px] text-[#5f6368]">
                {tx("どれで進める？ あとから足すこともできます。", "How do you want to work? You can add more later.")}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {ADD_KINDS.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    disabled={creating}
                    onClick={() => openNamePrompt(kind)}
                    className="flex flex-col items-start gap-2.5 rounded-2xl border border-[#e8eaed] bg-white p-3.5 text-left transition-colors hover:bg-[#f8f9fa] active:bg-[#f1f3f4] disabled:opacity-50"
                  >
                    <FileIcon kind={kind} />
                    <span>
                      <span className="block text-[14.5px] font-bold text-[#202124]">{kindLabel(kind, tx)}</span>
                      <span className="mt-0.5 block text-[12.5px] text-[#5f6368]">{addKindHint(kind, tx)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </li>
          ) : files.length === 0 ? (
            <li className="px-4 py-16 text-center text-[14px] text-[#5f6368]">
              {canEdit && !submitted
                ? tx("まだファイルはありません。右下の＋から追加できます。", "No files yet. Add one with + below.")
                : tx("ファイルはありません。", "No files.")}
            </li>
          ) : (
            memoListEntries.map((entry) => {
              if (entry.kind === "header") {
                const title = entry.phaseId
                  ? memoPhaseTitle[entry.phaseId] || tx("不明なステップ", "Unknown step")
                  : tx("未分類", "Uncategorized");
                return (
                  <li
                    key={`memo-phase-${entry.phaseId ?? "none"}`}
                    className="sticky top-0 z-[5] border-l-4 border-l-transparent bg-[#f8f9fa] px-4 py-2 text-[12px] font-bold tracking-wide text-[#5f6368]"
                  >
                    {title}
                  </li>
                );
              }
              const file = entry.file;
              const items = fileItems(file);
              return (
              <li
                key={file.id}
                className={`relative flex items-center gap-1 pr-2 ${
                  !isMemo
                    ? "bg-white"
                    : file.required
                      ? "border-l-4 border-l-[#FF9600] bg-[#FFF4EC]"
                      : "border-l-4 border-l-transparent bg-white"
                }`}
              >
                <button
                  type="button"
                  onClick={() => void openExisting(file)}
                  className={`flex min-w-0 flex-1 items-center gap-3 py-3 text-left transition hover:bg-[#f8f9fa]/80 active:bg-[#f1f3f4] ${
                    isMemo ? "px-3 sm:px-4" : "pl-4 pr-2"
                  }`}
                >
                  <FileIcon kind={file.kind} url={items[0]?.url || file.url} />
                  <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-center gap-2">
                      {file.pinnedAt ? (
                        <Pin className="h-4 w-4 shrink-0 fill-[#FF9600] text-[#FF9600]" aria-hidden strokeWidth={2.25} />
                      ) : null}
                      <span
                        className={`block min-w-0 truncate text-[15px] text-[#202124] ${isMemo ? "font-normal" : "font-bold"}`}
                      >
                        {file.title?.trim() || defaultTitle(file.kind)}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-[#5f6368]">
                      {!isMemo && file.required ? (
                        <span className="font-bold text-[#C76F00]">{tx("必須", "Required")} · </span>
                      ) : null}
                      {kindLabel(file.kind, tx)}
                      {isCollectSlot(file) ? ` · ${tx(`${items.length}件`, `${items.length}`)}` : ""}
                      {file.updatedAt ? ` · ${formatUpdated(file.updatedAt, locale)}` : ""}
                    </span>
                  </span>
                </button>
                {!isMemo && file.required ? (
                  <button
                    type="button"
                    aria-label={
                      file.completedAt
                        ? tx(`「${file.title}」の完了を取り消す`, `Mark “${file.title}” as not done`)
                        : tx(`「${file.title}」を完了にする`, `Mark “${file.title}” as done`)
                    }
                    disabled={!canEdit || submitted}
                    onClick={() => {
                      if (file.completedAt) void undoFileComplete(file);
                      else void markFileComplete(file);
                    }}
                    className={`relative inline-flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-[11px] px-3 text-[13px] font-bold transition-colors after:absolute after:-inset-y-1 after:inset-x-0 after:content-[''] disabled:cursor-not-allowed ${
                      file.completedAt
                        ? "bg-[#EEF7DC] text-[#4B7A1E]"
                        : "border-[1.5px] border-[#e3e5e8] bg-white text-[#C76F00] enabled:active:bg-[#FFF8EE] disabled:opacity-50"
                    }`}
                  >
                    {file.completedAt ? (
                      <>
                        <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
                        {tx("完了", "Done")}
                      </>
                    ) : (
                      tx("完了にする", "Mark done")
                    )}
                  </button>
                ) : null}
                {canEdit ? (
                  <button
                    type="button"
                    className="shrink-0 rounded-full p-2 text-[#5f6368] hover:bg-[#f1f3f4]"
                    aria-label={tx("その他", "More")}
                    onClick={() => setMenuId(menuId === file.id ? null : file.id)}
                  >
                    <MoreVertical className="h-5 w-5" />
                  </button>
                ) : null}
                {menuId === file.id ? (
                  <>
                    <button type="button" className="fixed inset-0 z-40" aria-label={tx("閉じる", "Close")} onClick={() => setMenuId(null)} />
                    <div className="absolute right-2 top-full z-50 min-w-[160px] rounded-lg border border-[#dadce0] bg-white py-1 shadow-lg">
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-[14px] font-medium text-zinc-600 hover:bg-[#f8f9fa]"
                        onClick={() => {
                          setMenuId(null);
                          void persistFiles(
                            upsertWorkFile(files, setWorkFilePinned(file, !file.pinnedAt)),
                          );
                        }}
                      >
                        <Pin className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden strokeWidth={2.25} />
                        {file.pinnedAt
                          ? tx("ピン留めを解除", "Unpin")
                          : tx("ピン留め", "Pin")}
                      </button>
                      <button
                        type="button"
                        className="block w-full px-4 py-2.5 text-left text-[14px] font-medium text-zinc-600 hover:bg-[#f8f9fa]"
                        onClick={() => openRename(file)}
                      >
                        {tx("名前を変更", "Rename")}
                      </button>
                      {isMemo && memoPhases && memoPhases.length > 0 ? (
                        <button
                          type="button"
                          className="block w-full px-4 py-2.5 text-left text-[14px] font-medium text-zinc-600 hover:bg-[#f8f9fa]"
                          onClick={() => {
                            setMenuId(null);
                            setPhasePickerId(file.id);
                          }}
                        >
                          {tx("ロードマップを変更", "Move to another step")}
                        </button>
                      ) : null}
                      {!isMemo && onSaveFilesToMemo ? (
                        <button
                          type="button"
                          disabled={savingToMemo}
                          className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-[14px] font-medium text-zinc-600 hover:bg-[#f8f9fa] disabled:opacity-50"
                          onClick={() => void saveFilesToMemo([file])}
                        >
                          <StickyNote className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden strokeWidth={2.25} />
                          {tx("メモに保存", "Save to memo")}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="block w-full px-4 py-2.5 text-left text-[14px] text-[#d93025] hover:bg-[#fce8e6]"
                        onClick={() => void deleteFile(file)}
                      >
                        {tx("削除", "Delete")}
                      </button>
                    </div>
                  </>
                ) : null}
              </li>
            );
            })
          )}
        </ul>
      </div>

      {portalReady
        ? createPortal(
            <>
              {confirmSubmit && !isMemo ? (
                <MissionSubmitConfirmDialog
                  missionTitle={issue.title}
                  heading={tx("このミッションを提出する？", "Submit this mission?")}
                  note={tx("提出すると、あとから戻せません。", "This can’t be undone.")}
                  confirmLabel={tx("提出する", "Submit")}
                  onCancel={() => setConfirmSubmit(false)}
                  onConfirm={() => void submitWork()}
                />
              ) : null}

              {!isMemo ? (
                <div className="fixed inset-x-0 bottom-0 z-[220] border-t border-zinc-100 bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
                  <div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
                    {error ? <p className="text-center text-sm text-rose-600">{error}</p> : null}
                    {!requiredFilesReady(files) && !submitted ? (
                      <p className="text-center text-[13px] font-bold text-[#9A5200]">
                        {tx(
                          `必須ファイルがあと${requiredLeft}つ残っています`,
                          `Mark ${requiredLeft} more required ${requiredLeft === 1 ? "file" : "files"} done to submit`,
                        )}
                      </p>
                    ) : null}
                    {submitted ? (
                      <p className="flex min-h-[50px] items-center justify-center gap-1.5 text-[16px] font-extrabold text-[#4B7A1E]">
                        <Check className="h-5 w-5" strokeWidth={3} aria-hidden />
                        {tx("提出済み", "Submitted")}
                      </p>
                    ) : (
                      <DuoButton fullWidth disabled={!canSubmit} onClick={() => setConfirmSubmit(true)} className="mb-1">
                        {submitting ? tx("提出中…", "Submitting…") : tx("提出する", "Submit")}
                      </DuoButton>
                    )}
                  </div>
                </div>
              ) : error ? (
                <p className="pointer-events-none fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] left-1/2 z-[220] max-w-sm -translate-x-1/2 rounded-full bg-rose-600 px-4 py-2 text-center text-sm font-semibold text-white shadow-lg">
                  {error}
                </p>
              ) : null}

              {canEdit && !submitted && !showAddTiles ? (
                <div
                  className={`pointer-events-none fixed right-4 z-[221] flex flex-col items-end gap-2 ${
                    isMemo
                      ? "bottom-[max(1.25rem,env(safe-area-inset-bottom))]"
                      : requiredLeft > 0
                        ? "bottom-[calc(7.75rem+env(safe-area-inset-bottom,0px))]"
                        : "bottom-[calc(6rem+env(safe-area-inset-bottom,0px))]"
                  }`}
                >
                  {fabOpen ? (
                    <div className="pointer-events-auto mb-1 flex w-[220px] flex-col gap-2 rounded-2xl border border-[#dadce0] bg-white p-2 shadow-[0_8px_24px_rgba(0,0,0,0.18)]">
                      {ADD_KINDS.map((kind) => (
                        <button
                          key={kind}
                          type="button"
                          disabled={creating}
                          onClick={() => openNamePrompt(kind)}
                          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] font-semibold text-[#202124] hover:bg-[#f8f9fa] disabled:opacity-50"
                        >
                          <FileIcon kind={kind} />
                          {kindLabel(kind, tx)}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <button
                    type="button"
                    disabled={creating}
                    onClick={() => setFabOpen((v) => !v)}
                    className={`pointer-events-auto inline-flex items-center justify-center rounded-full border-2 border-[#FF9600] bg-white text-[#FF9600] shadow-sm transition hover:bg-[#FFF8EE] active:bg-[#FFF0DC] disabled:opacity-50 ${
                      isMemo ? "h-[68px] w-[68px]" : "h-14 w-14"
                    }`}
                    aria-label={fabOpen ? tx("閉じる", "Close") : tx("新規作成", "New")}
                  >
                    {fabOpen ? <X className="h-8 w-8" aria-hidden strokeWidth={3} /> : <Plus className="h-8 w-8" aria-hidden strokeWidth={3} />}
                  </button>
                </div>
              ) : null}
            </>,
            document.body,
          )
        : null}

      {(namePrompt || renameId) && portalReady
        ? createPortal(
            <div className="fixed inset-0 z-[250] flex items-end justify-center bg-black/40 p-4 sm:items-center">
              <button
                type="button"
                className="absolute inset-0"
                aria-label={tx("閉じる", "Close")}
                onClick={() => {
                  setNamePrompt(null);
                  setRenameId(null);
                  clearDraftSlotExtras();
                }}
              />
              <div className="relative z-10 max-h-[min(90dvh,720px)] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 shadow-xl">
                <h2 className="text-base font-bold text-zinc-900">
                  {renameId
                    ? tx("名前を変更", "Rename")
                    : namePrompt === "canvas"
                      ? tx("作業スペースの名前", "Workspace name")
                      : tx("ファイル名", "File name")}
                </h2>
                <input
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="mt-3 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[15px] outline-none focus:border-[#FF9600]"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (renameId) void saveRename();
                      else if (namePrompt !== "photo" && namePrompt !== "link") void createNamedFile();
                    }
                  }}
                />

                {!renameId && namePrompt === "photo" ? (
                  <div className="mt-4 space-y-2">
                    <p className="text-[12px] font-semibold text-zinc-600">
                      {tx("写真（任意・何枚でも）", "Photos (optional, any number)")}
                    </p>
                    {draftSlotItems.length > 0 ? (
                      <ul className="grid grid-cols-3 gap-2">
                        {draftSlotItems.map((item) => (
                          <li key={item.id} className="relative overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50">
                            {/* eslint-disable-next-line @next/next/no-img-element -- draft preview */}
                            <img src={item.url} alt={item.title || ""} className="aspect-square w-full object-cover" />
                            <button
                              type="button"
                              className="absolute right-1 top-1 rounded-full bg-black/55 p-1 text-white"
                              aria-label={tx("削除", "Remove")}
                              onClick={() => setDraftSlotItems((prev) => prev.filter((x) => x.id !== item.id))}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <button
                      type="button"
                      disabled={uploadingDraft || !uid}
                      onClick={() => draftPhotoRef.current?.click()}
                      className="flex w-full flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-[#F0B85A] bg-[#FFF8EE] px-4 py-6 text-[13px] font-bold text-[#9A5B1F] disabled:opacity-50"
                    >
                      <Plus className="h-5 w-5" aria-hidden />
                      {uploadingDraft ? tx("アップロード中…", "Uploading…") : tx("写真を追加", "Add photos")}
                    </button>
                    <input
                      ref={draftPhotoRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => void addDraftPhotos(e.target.files)}
                    />
                  </div>
                ) : null}

                {!renameId && namePrompt === "link" ? (
                  <div className="mt-4 space-y-2">
                    <p className="text-[12px] font-semibold text-zinc-600">
                      {tx(
                        "リンク（任意・何個でも。追加を押すと入力中のURLも入ります）",
                        "Links (optional. Create also saves the URL you’re typing)",
                      )}
                    </p>
                    {draftSlotItems.length > 0 ? (
                      <ul className="space-y-2">
                        {draftSlotItems.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[13px]"
                          >
                            <Link2 className="h-4 w-4 shrink-0 text-[#1565C0]" aria-hidden />
                            <span className="min-w-0 flex-1 truncate font-semibold text-[#1565C0]">
                              {item.title || item.url}
                            </span>
                            <button
                              type="button"
                              className="shrink-0 rounded-full p-1 text-zinc-500 hover:bg-zinc-200"
                              aria-label={tx("削除", "Remove")}
                              onClick={() => setDraftSlotItems((prev) => prev.filter((x) => x.id !== item.id))}
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <label className="block text-[12px] font-semibold text-zinc-700">
                      {tx("URL", "URL")}
                      <input
                        type="text"
                        inputMode="url"
                        autoCapitalize="off"
                        autoCorrect="off"
                        value={draftLinkUrl}
                        onChange={(e) => setDraftLinkUrl(e.target.value)}
                        placeholder="https://"
                        className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[15px] outline-none focus:border-[#FF9600]"
                      />
                    </label>
                    <label className="block text-[12px] font-semibold text-zinc-700">
                      {tx("タイトル（任意）", "Title (optional)")}
                      <input
                        type="text"
                        value={draftLinkTitle}
                        onChange={(e) => setDraftLinkTitle(e.target.value)}
                        placeholder={tx("表示名", "Display name")}
                        className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[15px] outline-none focus:border-[#FF9600]"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={!draftLinkUrl.trim()}
                      onClick={addDraftLink}
                      className="flex w-full items-center justify-center gap-1 rounded-2xl border border-dashed border-[#F0B85A] bg-[#FFF8EE] px-4 py-3 text-[13px] font-bold text-[#9A5B1F] disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" aria-hidden />
                      {tx("リストに追加", "Add to list")}
                    </button>
                  </div>
                ) : null}

                {error ? <p className="mt-2 text-sm text-rose-600">{error}</p> : null}
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    className="rounded-full px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
                    onClick={() => {
                      setNamePrompt(null);
                      setRenameId(null);
                      clearDraftSlotExtras();
                    }}
                  >
                    {tx("キャンセル", "Cancel")}
                  </button>
                  <button
                    type="button"
                    disabled={creating || uploadingDraft}
                    onClick={() => {
                      if (renameId) void saveRename();
                      else void createNamedFile();
                    }}
                    className="inline-flex items-center justify-center rounded-full bg-[#FF9600] px-4 py-2 text-[14px] font-bold text-white shadow-sm transition hover:bg-[#F08900] active:bg-[#E07E00] disabled:opacity-50"
                  >
                    {creating
                      ? renameId
                        ? tx("保存中…", "Saving…")
                        : tx("作成中…", "Creating…")
                      : renameId
                        ? tx("保存", "Save")
                        : tx("追加", "Add")}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}

      {linkDraftPortal}

      {phasePickerId && portalReady && memoPhases
        ? createPortal(
            <div className="fixed inset-0 z-[250] flex items-end justify-center bg-black/40 p-4 sm:items-center">
              <button
                type="button"
                className="absolute inset-0"
                aria-label={tx("閉じる", "Close")}
                onClick={() => setPhasePickerId(null)}
              />
              <div className="relative z-10 max-h-[min(80dvh,560px)] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-4 shadow-xl">
                <h2 className="text-base font-bold text-zinc-900">{tx("ロードマップを選ぶ", "Choose a roadmap step")}</h2>
                <ul className="mt-3 divide-y divide-zinc-100">
                  {memoPhases.map((phase) => {
                    const file = files.find((item) => item.id === phasePickerId);
                    const selected = file?.phaseId === phase.id;
                    return (
                      <li key={phase.id}>
                        <button
                          type="button"
                          className={`flex w-full items-center justify-between px-1 py-3 text-left text-[15px] ${
                            selected ? "font-bold text-[#C76F00]" : "font-medium text-zinc-800"
                          }`}
                          onClick={() => {
                            if (!file) return;
                            void moveFileToPhase(file, phase.id);
                          }}
                        >
                          <span className="min-w-0 truncate">{phase.title}</span>
                          {selected ? <span className="text-[12px]">{tx("いまここ", "Current")}</span> : null}
                        </button>
                      </li>
                    );
                  })}
                  <li>
                    <button
                      type="button"
                      className={`flex w-full items-center justify-between px-1 py-3 text-left text-[15px] ${
                        !files.find((item) => item.id === phasePickerId)?.phaseId
                          ? "font-bold text-[#C76F00]"
                          : "font-medium text-zinc-800"
                      }`}
                      onClick={() => {
                        const file = files.find((item) => item.id === phasePickerId);
                        if (!file) return;
                        void moveFileToPhase(file, null);
                      }}
                    >
                      <span>{tx("未分類", "Uncategorized")}</span>
                      {!files.find((item) => item.id === phasePickerId)?.phaseId ? (
                        <span className="text-[12px]">{tx("いまここ", "Current")}</span>
                      ) : null}
                    </button>
                  </li>
                </ul>
              </div>
            </div>,
            document.body,
          )
        : null}

      {confirmDeleteIssue ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal
            aria-labelledby="issue-delete-title"
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
          >
            <h3 id="issue-delete-title" className="text-base font-semibold text-[#202124]">
              {tx("ミッションを削除しますか？", "Delete this mission?")}
            </h3>
            <p className="mt-2 text-sm text-[#5f6368]">
              {tx(
                `「${issue.title}」を削除します。この操作は取り消せません。`,
                `“${issue.title}” will be deleted. This can’t be undone.`,
              )}
            </p>
            {onSaveFilesToMemo && files.length > 0 ? (
              <label className="mt-4 flex items-start gap-2 text-sm text-[#202124]">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-[#FF9600]"
                  checked={keepFilesInMemo}
                  disabled={deletingIssue}
                  onChange={(event) => setKeepFilesInMemo(event.target.checked)}
                />
                <span>
                  {tx(
                    "ドキュメントや資料をメモに残す",
                    "Keep documents and files in the memo",
                  )}
                </span>
              </label>
            ) : null}
            {error && confirmDeleteIssue ? <p className="mt-3 text-sm text-rose-600">{error}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className="rounded-lg px-4 py-2 text-sm font-medium text-[#5f6368] hover:bg-[#f1f3f4]"
                disabled={deletingIssue}
                onClick={() => setConfirmDeleteIssue(false)}
              >
                {tx("キャンセル", "Cancel")}
              </button>
              <button
                type="button"
                className="rounded-lg bg-[#d93025] px-4 py-2 text-sm font-semibold text-white hover:bg-[#c5221f] disabled:opacity-60"
                disabled={deletingIssue}
                onClick={() => {
                  void (async () => {
                    if (!onDelete) return;
                    try {
                      setDeletingIssue(true);
                      setError("");
                      if (keepFilesInMemo && onSaveFilesToMemo && files.length > 0) {
                        await onSaveFilesToMemo(files);
                      }
                      await onDelete();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : tx("削除に失敗しました", "Failed to delete"));
                      setDeletingIssue(false);
                    }
                  })();
                }}
              >
                {deletingIssue ? tx("削除中…", "Deleting…") : tx("削除する", "Delete")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {dueEditOpen && onSaveDueDate ? (
        <MissionDueSheet
          key={`${issue.id}-${issue.dueDate ?? ""}`}
          title={issue.title}
          dueKey={isoToDateInput(issue.dueDate)}
          onClose={() => setDueEditOpen(false)}
          onSave={async (dueKey) => {
            await onSaveDueDate(dueKey);
            setDueEditOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
