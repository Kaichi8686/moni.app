"use client";

import DOMPurify from "dompurify";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bold,
  Check,
  CloudCheck,
  FileText,
  ImagePlus,
  Italic,
  LayoutTemplate,
  Link2,
  List,
  ListOrdered,
  Minus,
  Pencil,
  Plus,
  Redo2,
  Underline,
  Undo2,
} from "lucide-react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { DocumentFormatPicker } from "@/components/projects/DocumentFormatPicker";
import { useVirtualKeyboardOpen } from "@/hooks/useVirtualKeyboardOpen";
import { a4MinHeightForWidth } from "@/lib/projects/documents";
import {
  applyDocumentMarkdownShortcut,
  firstWritableBlock,
  placeCaretForContinuedWriting,
} from "@/lib/projects/documentEditor";
import {
  documentHasWriting,
  documentHtmlFromStored,
  isBlankDocumentContent,
  isDefaultDocumentTitle,
  parseDocumentLayout,
  serializeDocumentTemplate,
  DOCUMENT_TEMPLATES,
  type DocumentTemplate,
} from "@/lib/projects/documentTemplates";

const PAGE_MAX_WIDTH = 680;
const PAGE_MIN_HEIGHT = a4MinHeightForWidth(PAGE_MAX_WIDTH);
const AUTOSAVE_MS = 800;
/** 本文の初期サイズ。スマホでも読みやすい 16px */
const DEFAULT_DOC_FONT_SIZE_PX = 16;
const MIN_DOC_FONT_SIZE_PX = 8;
const MAX_DOC_FONT_SIZE_PX = 96;

const TEXT_COLORS = [
  "#000000",
  "#434343",
  "#666666",
  "#9aa0a6",
  "#d93025",
  "#e37400",
  "#f9ab00",
  "#188038",
  "#007b83",
  "#1a73e8",
  "#174ea6",
  "#a142f4",
  "#d01884",
  "#ffffff",
] as const;

const HIGHLIGHT_COLORS = ["#fff475", "#ccff90", "#a7ffeb", "#cbf0f8", "#aecbfa", "#d7aefb", "#fdcfe8", "#f28b82"] as const;

const FONT_SIZE_PRESETS = [10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64] as const;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function initialHtmlFromStored(content: string): string {
  const source = documentHtmlFromStored(content);
  const t = source.trim();
  if (!t) return "<p><br /></p>";
  if (t.startsWith("<")) {
    const sample = t.slice(0, 80).toLowerCase();
    if (/<(p|div|h[1-6]|ul|ol|span|br|img|li)\b/.test(sample)) return source;
  }
  const paragraphs = source.split(/\n\n+/);
  const body = paragraphs.map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br />")}</p>`).join("");
  return body || "<p><br /></p>";
}

function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [
      "p",
      "br",
      "div",
      "span",
      "b",
      "i",
      "u",
      "strong",
      "em",
      "s",
      "strike",
      "h1",
      "h2",
      "h3",
      "ul",
      "ol",
      "li",
      "a",
      "img",
    ],
    ALLOWED_ATTR: ["href", "target", "rel", "style", "src", "alt", "width", "height", "data-doc-format", "data-doc-slot", "data-doc-hint", "data-doc-field"],
  });
}

function ToolBtn({
  children,
  title,
  onClick,
  disabled,
  active,
  className = "",
}: {
  children: ReactNode;
  title: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      // タップで contentEditable の選択が消えないようにする
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-9 min-w-9 shrink-0 items-center justify-center rounded-md px-2 text-[15px] text-[#3c4043] transition hover:bg-[#f1f3f4] disabled:pointer-events-none disabled:opacity-25 ${
        active ? "bg-[#e8f0fe] text-[#174ea6]" : ""
      } ${className}`}
    >
      {children}
    </button>
  );
}

export type DocumentSavePayload = {
  title: string;
  content: string;
};

export type ProjectGoogleDocsShellHandle = {
  /** デバウンス待ちを捨てて最新内容を即保存（戻る前など） */
  flushAndSave: () => Promise<void>;
  /** 保存せず一覧へ。未保存なら確認する */
  leaveWithoutSave: () => void;
};

type Props = {
  activeDocId: string | null;
  documents: Array<{ id: string; content: string }>;
  docTitle: string;
  onDocTitleChange: (title: string) => void;
  onDocContentChange: (html: string) => void;
  /** 自動保存。title/content の最新値を渡す（親 state の遅延を避ける） */
  onSave: (payload: DocumentSavePayload) => void | Promise<void>;
  saving?: boolean;
  /** false のとき自動保存しない（閲覧のみ。editable 未指定時） */
  autoSave?: boolean;
  /** 編集できるか。未指定なら autoSave と同じ */
  editable?: boolean;
  /** true のとき、保存ボタンを押すまで本文を書き込まない */
  explicitSave?: boolean;
  wordCount: number;
  updatedByLabel: string;
  sidebar?: ReactNode;
  hideSidebar?: boolean;
  onBack?: () => void;
  /** 写真アップロード。公開 URL を返す。未指定時はプラスからの写真追加は無効 */
  onUploadImage?: (file: File) => Promise<string>;
  /** 画面全体で編集（タブバー・余白なし）。Workspace のドキュメント編集向け */
  fullscreen?: boolean;
  /**
   * fullscreen 時の見た目。plain = 端まで白（従来）、paper = Google ドキュメント風
   * （背景を見せず画面全体がドキュメント。上部バー・編集ボタン・浮いた書式バー付き。課題のドキュメント向け）
   */
  appearance?: "plain" | "paper";
};

export const ProjectGoogleDocsShell = forwardRef<ProjectGoogleDocsShellHandle, Props>(function ProjectGoogleDocsShell(
  {
    activeDocId,
    documents,
    docTitle,
    onDocTitleChange,
    onDocContentChange,
    onSave,
    saving,
    autoSave = true,
    editable,
    explicitSave = false,
    wordCount,
    updatedByLabel,
    sidebar,
    hideSidebar = false,
    onBack,
    onUploadImage,
    fullscreen = false,
    appearance = "plain",
  },
  ref,
) {
  const shellRef = useRef<HTMLElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const formatBarRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const documentsRef = useRef(documents);
  const flushDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blurTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleRef = useRef(docTitle);
  const contentRef = useRef("");
  const lastSavedRef = useRef({ title: "", content: "" });
  const activeDocIdRef = useRef(activeDocId);
  const onSaveRef = useRef(onSave);
  const persistNowRef = useRef<() => Promise<void>>(async () => {});
  const savingRef = useRef(false);
  const dirtyRef = useRef(false);
  const discardOnLeaveRef = useRef(false);
  const savedRangeRef = useRef<Range | null>(null);
  const suppressEditUntilRef = useRef(0);
  const editModeRef = useRef(false);
  const keyboardWasOpenRef = useRef(false);
  const pendingCaretAtEndRef = useRef(false);
  /** フォーマット適用後は、最初の空欄へキャレットを置く */
  const pendingCaretModeRef = useRef<"end" | "firstBlank">("end");
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
    startPanX: number;
    startPanY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const [saveHint, setSaveHint] = useState("保存済み");
  const [leaving, setLeaving] = useState(false);
  /** 編集セッション（チェック・書式バー表示）。編集中はタップですぐ書ける */
  const canEdit = editable ?? (autoSave || explicitSave);
  const persistAutomatically = autoSave && !explicitSave;
  const [editMode, setEditMode] = useState(() => Boolean(canEdit));
  /** エディタにフォーカスして文字入力中 */
  const [typingActive, setTypingActive] = useState(false);
  const composingRef = useRef(false);
  editModeRef.current = editMode;
  const [zoomUnlocked, setZoomUnlocked] = useState(false);
  const [docZoom, setDocZoom] = useState(1);
  const [docPan, setDocPan] = useState({ x: 0, y: 0 });
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  /** 可視領域下端より下にはみ出した分（Safari バー＋キーボード）。シェルは lvh のまま */
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [imageBusy, setImageBusy] = useState(false);
  const [imageErr, setImageErr] = useState("");
  const [colorOpen, setColorOpen] = useState(false);
  const [highlightOpen, setHighlightOpen] = useState(false);
  const [sizeOpen, setSizeOpen] = useState(false);
  const [sizeDraft, setSizeDraft] = useState(String(DEFAULT_DOC_FONT_SIZE_PX));
  const [alignOpen, setAlignOpen] = useState(false);
  const [styleOpen, setStyleOpen] = useState(false);
  const [activeHighlight, setActiveHighlight] = useState("");
  const [insertOpen, setInsertOpen] = useState(false);
  const [docBlank, setDocBlank] = useState(() => {
    const row = documents.find((d) => d.id === activeDocId);
    const html = initialHtmlFromStored(row?.content ?? "");
    return isBlankDocumentContent(html);
  });
  const [formatPickerOpen, setFormatPickerOpen] = useState(false);
  const [formatState, setFormatState] = useState({ bold: false, italic: false, underline: false });
  const [activeTextColor, setActiveTextColor] = useState<string>("#000000");
  const [activeFontSize, setActiveFontSize] = useState(DEFAULT_DOC_FONT_SIZE_PX);
  const activeFontSizeRef = useRef(DEFAULT_DOC_FONT_SIZE_PX);
  activeFontSizeRef.current = activeFontSize;
  const fontSizeRepeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  /** iOS はフォーカス残留でもキーボードが閉じることがあるので VV で判定 */
  const keyboardOpen = useVirtualKeyboardOpen(120);

  useEffect(() => {
    documentsRef.current = documents;
  }, [documents]);

  useEffect(() => {
    titleRef.current = docTitle;
  }, [docTitle]);

  useEffect(() => {
    activeDocIdRef.current = activeDocId;
  }, [activeDocId]);

  useEffect(() => {
    onSaveRef.current = onSave;
  }, [onSave]);

  useEffect(() => {
    savingRef.current = Boolean(saving);
    if (saving) setSaveHint("保存中…");
  }, [saving]);

  const rememberSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (editorRef.current?.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }, []);

  const restoreSelection = useCallback(() => {
    const range = savedRangeRef.current;
    const el = editorRef.current;
    if (!range || !el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel) return;
    sel.removeAllRanges();
    sel.addRange(range);
  }, []);

  const refreshHistoryState = useCallback(() => {
    try {
      setCanUndo(document.queryCommandEnabled("undo"));
      setCanRedo(document.queryCommandEnabled("redo"));
    } catch {
      setCanUndo(false);
      setCanRedo(false);
    }
  }, []);

  const refreshFormatState = useCallback(() => {
    try {
      setFormatState({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        underline: document.queryCommandState("underline"),
      });
    } catch {
      setFormatState({ bold: false, italic: false, underline: false });
    }
    try {
      const value = document.queryCommandValue("foreColor");
      if (value) {
        // rgb(r, g, b) → #rrggbb
        const match = value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
        if (match) {
          const hex = `#${[match[1], match[2], match[3]]
            .map((n) => Number(n).toString(16).padStart(2, "0"))
            .join("")}`;
          setActiveTextColor(hex);
        } else if (value.startsWith("#")) {
          setActiveTextColor(value);
        }
      }
    } catch {
      /* noop */
    }
    try {
      const sel = window.getSelection();
      let node: Node | null = sel?.anchorNode ?? null;
      if (node?.nodeType === Node.TEXT_NODE) node = node.parentElement;
      const el =
        node instanceof HTMLElement && editorRef.current?.contains(node)
          ? node
          : editorRef.current;
      if (!el) return;
      const px = Math.round(Number.parseFloat(getComputedStyle(el).fontSize));
      if (Number.isFinite(px) && px > 0) {
        setActiveFontSize(Math.min(MAX_DOC_FONT_SIZE_PX, Math.max(MIN_DOC_FONT_SIZE_PX, px)));
      }
      const bg = getComputedStyle(el).backgroundColor;
      const bgMatch = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/i);
      if (!bgMatch || (bgMatch[4] !== undefined && Number(bgMatch[4]) === 0)) {
        setActiveHighlight("");
      } else {
        const hex = `#${[bgMatch[1], bgMatch[2], bgMatch[3]]
          .map((n) => Number(n).toString(16).padStart(2, "0"))
          .join("")}`;
        setActiveHighlight(hex === "#ffffff" ? "" : hex);
      }
    } catch {
      /* noop */
    }
  }, []);

  const ensureEditorReadyForFormat = useCallback(() => {
    if (blurTypingTimerRef.current) {
      clearTimeout(blurTypingTimerRef.current);
      blurTypingTimerRef.current = null;
    }
    if (!editModeRef.current) {
      editModeRef.current = true;
      setEditMode(true);
    }
    setTypingActive(true);
    restoreSelection();
    const el = editorRef.current;
    el?.focus({ preventScroll: true });
  }, [restoreSelection]);

  const placeCaretInSpan = useCallback((span: HTMLElement) => {
    const sel = window.getSelection();
    if (!sel) return;
    const next = document.createRange();
    if (span.firstChild) {
      const len = span.firstChild.textContent?.length ?? 0;
      next.setStart(span.firstChild, len);
    } else {
      next.selectNodeContents(span);
    }
    next.collapse(true);
    sel.removeAllRanges();
    sel.addRange(next);
  }, []);

  const wrapSelectionOrCaret = useCallback(
    (createEl: () => HTMLElement) => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return false;
      const range = sel.getRangeAt(0);
      const el = createEl();
      if (range.collapsed) {
        // これから打つ文字用: キャレット位置に空要素を置き、中にキャレット
        el.appendChild(document.createTextNode("\u200b"));
        range.insertNode(el);
        placeCaretInSpan(el);
        return true;
      }
      try {
        range.surroundContents(el);
      } catch {
        el.appendChild(range.extractContents());
        range.insertNode(el);
      }
      sel.removeAllRanges();
      const next = document.createRange();
      next.selectNodeContents(el);
      sel.addRange(next);
      return true;
    },
    [placeCaretInSpan],
  );

  const exec = useCallback(
    (command: string, value?: string) => {
      ensureEditorReadyForFormat();
      try {
        const useCss = command === "foreColor" || command === "fontSize";
        document.execCommand("styleWithCSS", false, useCss ? "true" : "false");
        const ok = document.execCommand(command, false, value);
        // iOS などで foreColor / fontSize が効かない場合は span でフォールバック
        if (!ok && (command === "foreColor" || command === "fontSize")) {
          wrapSelectionOrCaret(() => {
            const span = document.createElement("span");
            if (command === "foreColor" && value) span.style.color = value;
            if (command === "fontSize" && value) span.style.fontSize = value;
            return span;
          });
        }
      } catch {
        /* noop */
      }
      rememberSelection();
      refreshHistoryState();
      refreshFormatState();
    },
    [ensureEditorReadyForFormat, rememberSelection, refreshFormatState, refreshHistoryState, wrapSelectionOrCaret],
  );

  /** 太字・斜体・下線・文字色: 選択範囲に適用し、キャレットのみならこれから打つ文字にも効く。
   *  太字+斜体は <b>/<i> ネストで同時適用可能にする。 */
  const applyTextFormat = useCallback(
    (command: "bold" | "italic" | "underline" | "foreColor", value?: string) => {
      ensureEditorReadyForFormat();
      const selBefore = window.getSelection();
      const collapsed =
        !selBefore || selBefore.rangeCount === 0 || selBefore.getRangeAt(0).collapsed;

      try {
        if (command === "foreColor" && value) {
          setActiveTextColor(value);
          document.execCommand("styleWithCSS", false, "true");
          if (collapsed) {
            wrapSelectionOrCaret(() => {
              const span = document.createElement("span");
              span.style.color = value;
              return span;
            });
          } else {
            const ok = document.execCommand("foreColor", false, value);
            if (!ok) {
              wrapSelectionOrCaret(() => {
                const span = document.createElement("span");
                span.style.color = value;
                return span;
              });
            }
          }
        } else {
          // セマンティックタグでネスト（太字+斜体の両立）
          document.execCommand("styleWithCSS", false, "false");
          const before = document.queryCommandState(command);
          const ok = document.execCommand(command, false);
          const after = document.queryCommandState(command);
          if (!ok || before === after) {
            // exec が効かない／トグルできなかった場合は b/i/u で包む
            // すでに ON なら外すのは難しいので、OFF→ON のフォールバックに限定
            if (!before) {
              wrapSelectionOrCaret(() => {
                if (command === "bold") return document.createElement("b");
                if (command === "italic") return document.createElement("i");
                return document.createElement("u");
              });
            }
          }
        }
      } catch {
        /* noop */
      }

      rememberSelection();
      refreshHistoryState();
      refreshFormatState();
    },
    [ensureEditorReadyForFormat, rememberSelection, refreshFormatState, refreshHistoryState, wrapSelectionOrCaret],
  );

  const applyFontSizePx = useCallback(
    (px: number) => {
      const next = Math.min(MAX_DOC_FONT_SIZE_PX, Math.max(MIN_DOC_FONT_SIZE_PX, Math.round(px)));
      ensureEditorReadyForFormat();
      const sel = window.getSelection();
      const collapsed = !sel || sel.rangeCount === 0 || sel.getRangeAt(0).collapsed;

      const clearInnerFontSizes = (root: HTMLElement) => {
        root.querySelectorAll<HTMLElement>("[style]").forEach((node) => {
          if (node === root) return;
          if (!node.style.fontSize) return;
          node.style.fontSize = "";
          if (!node.getAttribute("style")?.trim()) node.removeAttribute("style");
        });
      };

      const findEditableSizeSpan = (from: Node | null): HTMLElement | null => {
        let node: Node | null = from;
        while (node && node !== editorRef.current) {
          if (node instanceof HTMLElement && node.style.fontSize) return node;
          node = node.parentNode;
        }
        return null;
      };

      try {
        if (collapsed) {
          // 選択なし＝これから打つ文字だけ変える。
          // 中身がまだ空のサイズ span（直前に作った入力位置。＋−の連打）だけは上書きし、
          // すでに文字が入っている span は変えずに、カーソル位置へ新しい span を作る
          const enclosing = findEditableSizeSpan(sel?.anchorNode ?? null);
          const existing =
            enclosing && !(enclosing.textContent || "").replace(/\u200b/g, "") ? enclosing : null;
          if (existing) {
            existing.style.fontSize = `${next}px`;
          } else {
            wrapSelectionOrCaret(() => {
              const span = document.createElement("span");
              span.style.fontSize = `${next}px`;
              return span;
            });
          }
        } else {
          const range = sel!.getRangeAt(0);
          const selectedText = range.toString();
          const existing = findEditableSizeSpan(range.commonAncestorContainer);
          let updatedExisting = false;
          // 選択が既存サイズ span 内の同一テキスト全体 → ネストせず上書き（連打用）
          if (
            existing &&
            selectedText.length > 0 &&
            existing.contains(range.startContainer) &&
            existing.contains(range.endContainer) &&
            (existing.textContent || "").replace(/\u200b/g, "") === selectedText
          ) {
            existing.style.fontSize = `${next}px`;
            clearInnerFontSizes(existing);
            sel!.removeAllRanges();
            const nextRange = document.createRange();
            nextRange.selectNodeContents(existing);
            sel!.addRange(nextRange);
            updatedExisting = true;
          }
          if (!updatedExisting) {
            // 選択全体を 1 つのサイズ span に包み、内側の旧サイズを消す
            const ok = wrapSelectionOrCaret(() => {
              const span = document.createElement("span");
              span.style.fontSize = `${next}px`;
              return span;
            });
            if (ok) {
              const span = sel && sel.rangeCount > 0 ? findEditableSizeSpan(sel.anchorNode) : null;
              if (span) clearInnerFontSizes(span);
            } else {
              document.execCommand("styleWithCSS", false, "true");
              document.execCommand("fontSize", false, "7");
              const el = editorRef.current;
              el?.querySelectorAll('font[size="7"]').forEach((node) => {
                const span = document.createElement("span");
                span.style.fontSize = `${next}px`;
                while (node.firstChild) span.appendChild(node.firstChild);
                clearInnerFontSizes(span);
                node.parentNode?.replaceChild(span, node);
              });
              el?.querySelectorAll('span[style*="xxx-large"]').forEach((node) => {
                const span = node as HTMLElement;
                span.style.fontSize = `${next}px`;
                clearInnerFontSizes(span);
              });
            }
          }
        }
      } catch {
        wrapSelectionOrCaret(() => {
          const span = document.createElement("span");
          span.style.fontSize = `${next}px`;
          return span;
        });
      }

      setActiveFontSize(next);
      activeFontSizeRef.current = next;
      rememberSelection();
      refreshHistoryState();
      refreshFormatState();
    },
    [
      ensureEditorReadyForFormat,
      rememberSelection,
      refreshFormatState,
      refreshHistoryState,
      wrapSelectionOrCaret,
    ],
  );

  const applyHighlight = useCallback(
    (color: string | null) => {
      ensureEditorReadyForFormat();
      const sel = window.getSelection();
      const collapsed = !sel || sel.rangeCount === 0 || sel.getRangeAt(0).collapsed;
      try {
        document.execCommand("styleWithCSS", false, "true");
        if (color) {
          if (collapsed) {
            wrapSelectionOrCaret(() => {
              const span = document.createElement("span");
              span.style.backgroundColor = color;
              return span;
            });
          } else {
            const ok =
              document.execCommand("hiliteColor", false, color) || document.execCommand("backColor", false, color);
            if (!ok) {
              wrapSelectionOrCaret(() => {
                const span = document.createElement("span");
                span.style.backgroundColor = color;
                return span;
              });
            }
          }
          setActiveHighlight(color);
        } else if (sel && sel.rangeCount > 0) {
          document.execCommand("hiliteColor", false, "transparent");
          document.execCommand("backColor", false, "transparent");
          const range = sel.getRangeAt(0);
          const clear = (node: HTMLElement | null | undefined) => {
            if (!node || node === editorRef.current) return;
            if (!node.style.backgroundColor) return;
            node.style.backgroundColor = "";
            if (!node.getAttribute("style")?.trim()) node.removeAttribute("style");
          };
          const clearAncestors = (node: Node | null) => {
            let current: Node | null = node;
            while (current && current !== editorRef.current) {
              if (current instanceof HTMLElement) clear(current);
              current = current.parentNode;
            }
          };
          clearAncestors(range.startContainer);
          clearAncestors(range.endContainer);
          editorRef.current?.querySelectorAll<HTMLElement>("[style]").forEach((node) => {
            if (range.intersectsNode(node)) clear(node);
          });
          setActiveHighlight("");
        }
      } catch {
        /* noop */
      }
      rememberSelection();
      refreshHistoryState();
      refreshFormatState();
    },
    [ensureEditorReadyForFormat, rememberSelection, refreshFormatState, refreshHistoryState, wrapSelectionOrCaret],
  );

  const bumpFontSize = useCallback(
    (delta: number) => {
      const next = Math.min(
        MAX_DOC_FONT_SIZE_PX,
        Math.max(MIN_DOC_FONT_SIZE_PX, activeFontSizeRef.current + delta),
      );
      applyFontSizePx(next);
    },
    [applyFontSizePx],
  );

  const startFontSizeRepeat = useCallback(
    (delta: number) => {
      if (fontSizeRepeatRef.current) clearInterval(fontSizeRepeatRef.current);
      bumpFontSize(delta);
      fontSizeRepeatRef.current = setInterval(() => bumpFontSize(delta), 90);
    },
    [bumpFontSize],
  );

  const stopFontSizeRepeat = useCallback(() => {
    if (fontSizeRepeatRef.current) {
      clearInterval(fontSizeRepeatRef.current);
      fontSizeRepeatRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      if (fontSizeRepeatRef.current) clearInterval(fontSizeRepeatRef.current);
    },
    [],
  );

  const readEditorHtml = useCallback(() => {
    const el = editorRef.current;
    if (!el) return contentRef.current;
    return sanitizeHtml(el.innerHTML);
  }, []);

  const persistNow = useCallback(async () => {
    if (!persistAutomatically) return;
    const id = activeDocIdRef.current;
    if (!id || savingRef.current) return;
    if (!dirtyRef.current) return;

    const payload: DocumentSavePayload = {
      title: titleRef.current,
      content: readEditorHtml(),
    };
    contentRef.current = payload.content;
    onDocContentChange(payload.content);
    dirtyRef.current = false;
    setSaveHint("保存中…");
    try {
      await onSaveRef.current(payload);
      lastSavedRef.current = { title: payload.title, content: payload.content };
      setSaveHint("保存済み");
    } catch {
      dirtyRef.current = true;
      setSaveHint("保存に失敗 · 再試行します");
      if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
      saveDebounceRef.current = setTimeout(() => {
        void persistNowRef.current();
      }, AUTOSAVE_MS);
    }
  }, [persistAutomatically, onDocContentChange, readEditorHtml]);

  useEffect(() => {
    persistNowRef.current = persistNow;
  }, [persistNow]);

  const scheduleAutoSave = useCallback(() => {
    if (!canEdit || activeDocIdRef.current === null) return;
    dirtyRef.current = true;
    setSaveHint(explicitSave ? "未保存" : "編集中…");
    if (!persistAutomatically) return;
    if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
    saveDebounceRef.current = setTimeout(() => {
      saveDebounceRef.current = null;
      void persistNowRef.current();
    }, AUTOSAVE_MS);
  }, [canEdit, explicitSave, persistAutomatically]);

  const flushToParent = useCallback(() => {
    const html = readEditorHtml();
    contentRef.current = html;
    onDocContentChange(html);
  }, [onDocContentChange, readEditorHtml]);

  /** デバウンスをキャンセルし、エディタ最新内容を親へ反映して保存する */
  const flushAndSave = useCallback(async () => {
    if (flushDebounceRef.current) {
      clearTimeout(flushDebounceRef.current);
      flushDebounceRef.current = null;
    }
    if (saveDebounceRef.current) {
      clearTimeout(saveDebounceRef.current);
      saveDebounceRef.current = null;
    }
    const html = readEditorHtml();
    const title = titleRef.current;
    const changed =
      html !== lastSavedRef.current.content || title !== lastSavedRef.current.title;
    if (html !== contentRef.current || changed) {
      dirtyRef.current = true;
    }
    contentRef.current = html;
    onDocContentChange(html);
    if (!canEdit || !activeDocIdRef.current) return;
    // 保存中でも戻る前に最新を送る（親側で上書き）
    if (dirtyRef.current || changed) {
      const payload: DocumentSavePayload = {
        title,
        content: html,
      };
      dirtyRef.current = false;
      setSaveHint("保存中…");
      try {
        await onSaveRef.current(payload);
        lastSavedRef.current = { title: payload.title, content: payload.content };
        setSaveHint("保存済み");
      } catch {
        dirtyRef.current = true;
        setSaveHint("保存に失敗 · 再試行します");
        throw new Error("document save failed");
      }
    } else {
      setSaveHint("保存済み");
    }
  }, [canEdit, onDocContentChange, readEditorHtml]);

  /** チェック: 保存して閲覧モードへ（ズーム／横スクロール解禁） */
  const handleDone = useCallback(async () => {
    if (leaving) return;
    setLeaving(true);
    try {
      await flushAndSave();
      editModeRef.current = false;
      setEditMode(false);
      setTypingActive(false);
      setZoomUnlocked(true);
      setColorOpen(false);
      setHighlightOpen(false);
      setSizeOpen(false);
      setAlignOpen(false);
      setStyleOpen(false);
      setInsertOpen(false);
      editorRef.current?.blur();
      setCanUndo(false);
      setCanRedo(false);
    } catch {
      // 保存失敗時も閲覧へは進める
      editModeRef.current = false;
      setEditMode(false);
      setTypingActive(false);
      setZoomUnlocked(true);
    } finally {
      setLeaving(false);
    }
  }, [flushAndSave, leaving]);

  /** 保存ボタン: 書き込んで編集を続ける */
  const handleExplicitSave = useCallback(async () => {
    if (leaving) return;
    setLeaving(true);
    try {
      await flushAndSave();
    } catch {
      // 失敗表示は flushAndSave 側
    } finally {
      setLeaving(false);
    }
  }, [flushAndSave, leaving]);

  /** 戻る: 保存せず一覧へ */
  const handleLeaveWithoutSave = useCallback(() => {
    if (!onBack || leaving) return;
    if (explicitSave) {
      const html = readEditorHtml();
      const unsaved =
        dirtyRef.current ||
        html !== lastSavedRef.current.content ||
        titleRef.current !== lastSavedRef.current.title;
      if (unsaved) {
        const ok = window.confirm("保存していない変更があります。保存せずに戻りますか？");
        if (!ok) return;
      }
    }
    discardOnLeaveRef.current = true;
    if (flushDebounceRef.current) {
      clearTimeout(flushDebounceRef.current);
      flushDebounceRef.current = null;
    }
    if (saveDebounceRef.current) {
      clearTimeout(saveDebounceRef.current);
      saveDebounceRef.current = null;
    }
    dirtyRef.current = false;
    onBack();
  }, [explicitSave, leaving, onBack, readEditorHtml]);

  useImperativeHandle(ref, () => ({ flushAndSave, leaveWithoutSave: handleLeaveWithoutSave }), [
    flushAndSave,
    handleLeaveWithoutSave,
  ]);

  const placeCaretAtEnd = useCallback((el: HTMLElement) => {
    const sel = window.getSelection();
    if (!sel) return;
    const range = document.createRange();
    // 本文ルートの末尾ではなく、最後の段落の中の最後の文字の後ろに置く。
    // ルート直下に置くと、文字サイズ用の span が段落の外（次の行）に作られ、
    // カーソルが今の行で大きくならない
    let node: Node = el;
    while (node.lastChild) {
      const last: Node = node.lastChild;
      if (last instanceof HTMLElement && (last.tagName === "BR" || last.tagName === "IMG")) break;
      node = last;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      range.setStart(node, node.textContent?.length ?? 0);
    } else if (node.lastChild instanceof HTMLElement && node.lastChild.tagName === "BR") {
      range.setStartBefore(node.lastChild);
    } else {
      range.selectNodeContents(node);
    }
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
    savedRangeRef.current = range.cloneRange();
  }, []);

  /** 編集セッション＋文字入力を開始。空白なら最初の行、それ以外は末尾 */
  const beginTyping = useCallback(() => {
    if (!canEdit || activeDocId === null) return;
    if (Date.now() < suppressEditUntilRef.current) return;
    if (blurTypingTimerRef.current) {
      clearTimeout(blurTypingTimerRef.current);
      blurTypingTimerRef.current = null;
    }
    editModeRef.current = true;
    pendingCaretAtEndRef.current = true;
    setEditMode(true);
    setTypingActive(true);
    setFormatPickerOpen(false);
    setDocZoom(1);
    setDocPan({ x: 0, y: 0 });
  }, [activeDocId, canEdit]);

  const placeCaretAtFirstBlank = useCallback(
    (el: HTMLElement) => {
      const block = firstWritableBlock(el);
      if (!block) {
        placeCaretAtEnd(el);
        return;
      }
      const sel = window.getSelection();
      if (!sel) return;
      const range = document.createRange();
      const br = block.querySelector("br");
      if (br) range.setStartBefore(br);
      else {
        range.selectNodeContents(block);
        range.collapse(true);
      }
      sel.removeAllRanges();
      sel.addRange(range);
      savedRangeRef.current = range.cloneRange();
    },
    [placeCaretAtEnd],
  );

  /** contentEditable 有効化後にフォーカスし、末尾（右端）へキャレットを置く */
  useLayoutEffect(() => {
    if (!typingActive || !pendingCaretAtEndRef.current) return;
    pendingCaretAtEndRef.current = false;
    const el = editorRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    if (pendingCaretModeRef.current === "firstBlank") placeCaretAtFirstBlank(el);
    else placeCaretAtEnd(el);
    pendingCaretModeRef.current = "end";
    refreshHistoryState();
    refreshFormatState();
  }, [typingActive, placeCaretAtEnd, placeCaretAtFirstBlank, refreshFormatState, refreshHistoryState]);

  const canBrowseZoom = zoomUnlocked && !editMode;

  const applyDocZoom = useCallback((nextZoom: number, nextPan: { x: number; y: number }) => {
    const z = Math.min(3, Math.max(1, nextZoom));
    setDocZoom(z);
    if (z <= 1.01) {
      setDocPan({ x: 0, y: 0 });
      return;
    }
    setDocPan(nextPan);
  }, []);

  const onDocPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!canBrowseZoom) return;
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointersRef.current.size === 2) {
        const pts = [...pointersRef.current.values()];
        const dx = pts[0]!.x - pts[1]!.x;
        const dy = pts[0]!.y - pts[1]!.y;
        const dist = Math.hypot(dx, dy) || 1;
        pinchRef.current = {
          startDist: dist,
          startZoom: docZoom,
          startPanX: docPan.x,
          startPanY: docPan.y,
          originX: (pts[0]!.x + pts[1]!.x) / 2,
          originY: (pts[0]!.y + pts[1]!.y) / 2,
        };
        suppressEditUntilRef.current = Date.now() + 500;
      }
    },
    [canBrowseZoom, docPan.x, docPan.y, docZoom],
  );

  const onDocPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!canBrowseZoom) return;
      if (!pointersRef.current.has(event.pointerId)) return;
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const pinch = pinchRef.current;
      if (!pinch || pointersRef.current.size < 2) return;
      const pts = [...pointersRef.current.values()];
      const dx = pts[0]!.x - pts[1]!.x;
      const dy = pts[0]!.y - pts[1]!.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nextZoom = pinch.startZoom * (dist / pinch.startDist);
      applyDocZoom(nextZoom, {
        x: pinch.startPanX,
        y: pinch.startPanY,
      });
      suppressEditUntilRef.current = Date.now() + 500;
    },
    [applyDocZoom, canBrowseZoom],
  );

  const onDocPointerUp = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) {
      if (pinchRef.current) suppressEditUntilRef.current = Date.now() + 400;
      pinchRef.current = null;
    }
  }, []);

  const onDocWheel = useCallback(
    (event: ReactWheelEvent<HTMLDivElement>) => {
      if (!canBrowseZoom) return;
      if (!(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      const next = docZoom * (event.deltaY < 0 ? 1.08 : 0.92);
      applyDocZoom(next, docPan);
      suppressEditUntilRef.current = Date.now() + 400;
    },
    [applyDocZoom, canBrowseZoom, docPan, docZoom],
  );

  const scheduleFlush = useCallback(() => {
    if (flushDebounceRef.current) clearTimeout(flushDebounceRef.current);
    flushDebounceRef.current = setTimeout(() => {
      flushToParent();
      flushDebounceRef.current = null;
      scheduleAutoSave();
    }, 400);
  }, [flushToParent, scheduleAutoSave]);

  useEffect(
    () => () => {
      if (flushDebounceRef.current) clearTimeout(flushDebounceRef.current);
      if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
    },
    [],
  );

  // アンマウント時: 戻る（保存なし）以外で未保存があれば送る
  useEffect(() => {
    return () => {
      if (flushDebounceRef.current) clearTimeout(flushDebounceRef.current);
      if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
      if (discardOnLeaveRef.current) return;
      if (!persistAutomatically || !activeDocIdRef.current) return;
      const html = readEditorHtml();
      if (!dirtyRef.current && html === contentRef.current) return;
      void onSaveRef.current({
        title: titleRef.current,
        content: html,
      });
    };
  }, [persistAutomatically, activeDocId, readEditorHtml]);

  /** 書式バーを可視領域下端（Safari バー／キーボード直上）へ。シェル高さは縮めない */
  useLayoutEffect(() => {
    if (!fullscreen || typeof window === "undefined") return;
    const sync = () => {
      const shell = shellRef.current;
      const vv = window.visualViewport;
      if (!shell || !vv) {
        setKeyboardInset(0);
        return;
      }
      const rect = shell.getBoundingClientRect();
      const vvBottom = vv.offsetTop + vv.height;
      setKeyboardInset(Math.max(0, Math.round(rect.bottom - vvBottom)));
    };
    sync();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", sync);
    vv?.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    window.addEventListener("orientationchange", sync);
    return () => {
      vv?.removeEventListener("resize", sync);
      vv?.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      window.removeEventListener("orientationchange", sync);
    };
  }, [fullscreen]);

  /** キーボードが閉じたら書式バーをしまう。次のタップですぐ書き続けられる */
  useEffect(() => {
    if (!fullscreen) return;
    if (keyboardOpen) {
      keyboardWasOpenRef.current = true;
      return;
    }
    if (!keyboardWasOpenRef.current || !typingActive) return;
    keyboardWasOpenRef.current = false;
    setTypingActive(false);
    setColorOpen(false);
    setHighlightOpen(false);
    setSizeOpen(false);
    setAlignOpen(false);
    setStyleOpen(false);
  }, [fullscreen, keyboardOpen, typingActive]);

  /** iOS の選択ハンドル操作中も選択範囲を保持（書式ボタンで消えないように） */
  useEffect(() => {
    if (!typingActive) return;
    const onSel = () => {
      rememberSelection();
      refreshFormatState();
    };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, [typingActive, rememberSelection, refreshFormatState]);

  useLayoutEffect(() => {
    const el = editorRef.current;
    if (!el || activeDocId === null) return;
    const row = documentsRef.current.find((d) => d.id === activeDocId);
    const stored = row?.content ?? "";
    const html = initialHtmlFromStored(stored);
    const convertedLayout = Boolean(parseDocumentLayout(stored));
    el.innerHTML = html;
    contentRef.current = sanitizeHtml(html);
    lastSavedRef.current = { title: titleRef.current, content: contentRef.current };
    dirtyRef.current = convertedLayout && Boolean(persistAutomatically);
    editModeRef.current = Boolean(canEdit);
    setEditMode(Boolean(canEdit));
    setTypingActive(false);
    setDocBlank(isBlankDocumentContent(stored || html));
    setFormatPickerOpen(false);
    pendingCaretModeRef.current = isBlankDocumentContent(stored || html) ? "firstBlank" : "end";
    setZoomUnlocked(false);
    setDocZoom(1);
    setDocPan({ x: 0, y: 0 });
    discardOnLeaveRef.current = false;
    try {
      document.execCommand("defaultParagraphSeparator", false, "p");
    } catch {
      /* noop */
    }
    queueMicrotask(() => {
      setSaveHint(convertedLayout && persistAutomatically ? "編集中…" : convertedLayout && explicitSave ? "未保存" : "保存済み");
      refreshHistoryState();
      if (canEdit) {
        pendingCaretAtEndRef.current = true;
        setTypingActive(true);
        if (convertedLayout) scheduleAutoSave();
      } else {
        el.blur();
      }
    });
  }, [activeDocId, canEdit, explicitSave, persistAutomatically, refreshHistoryState, scheduleAutoSave]);

  useEffect(() => {
    const el = editorRef.current;
    if (!el || activeDocId === null) return;
    if (dirtyRef.current) return;
    const row = documentsRef.current.find((d) => d.id === activeDocId);
    if (!row?.content?.trim()) return;
    const visuallyEmpty = !el.textContent?.replace(/\u00a0/g, "").trim() && !el.querySelector("img");
    if (visuallyEmpty) {
      el.innerHTML = initialHtmlFromStored(row.content);
      contentRef.current = sanitizeHtml(el.innerHTML);
      setDocBlank(isBlankDocumentContent(contentRef.current));
    }
  }, [documents, activeDocId]);

  const onEditorInput = useCallback(() => {
    if (composingRef.current) return;
    rememberSelection();
    dirtyRef.current = true;
    scheduleFlush();
    setDocBlank(isBlankDocumentContent(readEditorHtml()));
    setSaveHint(explicitSave ? "未保存" : "編集中…");
    refreshHistoryState();
    refreshFormatState();
  }, [explicitSave, readEditorHtml, refreshFormatState, refreshHistoryState, rememberSelection, scheduleFlush]);

  const applyDocumentTemplate = useCallback(
    (template: DocumentTemplate) => {
      if (!canEdit || activeDocIdRef.current === null) return;
      const current = readEditorHtml();
      if (documentHasWriting(current)) {
        const ok = window.confirm("いまの本文を、選んだテンプレートに置き換えますか？");
        if (!ok) return;
      }
      const html = serializeDocumentTemplate(template);
      if (editorRef.current) editorRef.current.innerHTML = html;
      contentRef.current = html;
      onDocContentChange(html);
      setDocBlank(true);
      setFormatPickerOpen(false);
      setInsertOpen(false);
      pendingCaretModeRef.current = "firstBlank";
      beginTyping();
      if (isDefaultDocumentTitle(titleRef.current)) {
        titleRef.current = template.label;
        onDocTitleChange(template.label);
      }
      dirtyRef.current = true;
      setSaveHint(explicitSave ? "未保存" : "編集中…");
      scheduleAutoSave();
    },
    [canEdit, explicitSave, beginTyping, onDocContentChange, onDocTitleChange, readEditorHtml, scheduleAutoSave],
  );

  const startBlankWriting = useCallback(() => {
    const current = readEditorHtml();
    if (documentHasWriting(current)) {
      const ok = window.confirm("いまの内容を消して、白紙にしますか？");
      if (!ok) return;
    }
    if (editorRef.current) editorRef.current.innerHTML = "<p><br /></p>";
    contentRef.current = "<p><br /></p>";
    onDocContentChange("<p><br /></p>");
    setFormatPickerOpen(false);
    setDocBlank(true);
    pendingCaretModeRef.current = "end";
    beginTyping();
  }, [beginTyping, onDocContentChange, readEditorHtml]);

  const onTitleChange = useCallback(
    (value: string) => {
      titleRef.current = value;
      onDocTitleChange(value);
      scheduleAutoSave();
    },
    [onDocTitleChange, scheduleAutoSave],
  );

  const onEditorFocus = useCallback(() => {
    // 閲覧中の1打目で focus が立っても入力中扱いしない（ダブルタップ判定を壊す）
    if (!editModeRef.current) {
      queueMicrotask(() => {
        if (!editModeRef.current) editorRef.current?.blur();
      });
      return;
    }
    if (blurTypingTimerRef.current) {
      clearTimeout(blurTypingTimerRef.current);
      blurTypingTimerRef.current = null;
    }
    setTypingActive(true);
    refreshHistoryState();
    refreshFormatState();
  }, [refreshFormatState, refreshHistoryState]);

  const onEditorBlur = useCallback(() => {
    rememberSelection();
    flushToParent();
    if (
      explicitSave &&
      (readEditorHtml() !== lastSavedRef.current.content || titleRef.current !== lastSavedRef.current.title)
    ) {
      dirtyRef.current = true;
    }
    refreshHistoryState();
    if (blurTypingTimerRef.current) clearTimeout(blurTypingTimerRef.current);
    // 書式バーの preventDefault でフォーカスが戻る場合は入力継続
    blurTypingTimerRef.current = setTimeout(() => {
      blurTypingTimerRef.current = null;
      const el = editorRef.current;
      if (el && document.activeElement === el) return;
      if (formatBarRef.current?.contains(document.activeElement)) return;
      // キーボード下降＝入力終了。書式バーも一緒に消す
      setTypingActive(false);
      setColorOpen(false);
      setHighlightOpen(false);
      setSizeOpen(false);
      setAlignOpen(false);
      setStyleOpen(false);
    }, 80);
  }, [explicitSave, flushToParent, readEditorHtml, refreshHistoryState, rememberSelection]);

  useEffect(
    () => () => {
      if (blurTypingTimerRef.current) clearTimeout(blurTypingTimerRef.current);
    },
    [],
  );

  const applyBlockStyle = (v: string) => {
    if (v === "p") exec("formatBlock", "<p>");
    else if (v === "h1") exec("formatBlock", "<h1>");
    else if (v === "h2") exec("formatBlock", "<h2>");
    else if (v === "h3") exec("formatBlock", "<h3>");
    setStyleOpen(false);
    scheduleAutoSave();
  };

  const insertLink = () => {
    const url = typeof window !== "undefined" ? window.prompt("リンクの URL", "https://") : null;
    if (url) {
      exec("createLink", url);
      scheduleAutoSave();
    }
    setInsertOpen(false);
  };

  const insertImageAtCursor = useCallback(
    (url: string) => {
      restoreSelection();
      editorRef.current?.focus();
      const html = `<p><img src="${escapeHtml(url)}" alt="" /></p><p><br /></p>`;
      try {
        document.execCommand("insertHTML", false, html);
      } catch {
        const el = editorRef.current;
        if (el) el.insertAdjacentHTML("beforeend", html);
      }
      rememberSelection();
      scheduleFlush();
      scheduleAutoSave();
    },
    [rememberSelection, restoreSelection, scheduleAutoSave, scheduleFlush],
  );

  const onPickImages = useCallback(
    async (list: FileList | File[] | null) => {
      if (!list || !onUploadImage || !canEdit) return;
      const files = Array.from(list).filter((file) => file.type.startsWith("image/") || /\.(heic|heif)$/i.test(file.name));
      if (files.length === 0) return;
      setImageErr("");
      setImageBusy(true);
      setInsertOpen(false);
      try {
        for (const file of files) {
          const url = await onUploadImage(file);
          insertImageAtCursor(url);
        }
        setDocBlank(false);
      } catch (e) {
        setImageErr(e instanceof Error ? e.message : "画像の追加に失敗しました。");
      } finally {
        setImageBusy(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [canEdit, insertImageAtCursor, onUploadImage],
  );

  const statusLine = useMemo(() => {
    if (activeDocId === null) return "ドキュメントを選択してください";
    return `最終更新: ${updatedByLabel} · ${wordCount} 語 · ${saveHint}`;
  }, [activeDocId, saveHint, updatedByLabel, wordCount]);

  const showSidebar = !hideSidebar && sidebar && !fullscreen;
  const canEditDoc = activeDocId !== null && canEdit;
  const editing = canEditDoc && editMode;
  /** 編集中は、タッチ端末でも色と文字サイズをすぐ変えられるように書式バーを出す */
  const paper = fullscreen && appearance === "paper";
  const showFormatBar = editing;
  const showBlankStarters =
    canEditDoc && editing && docBlank && !/<h[12]\b/i.test(contentRef.current) && !formatPickerOpen;
  /** 用紙モード: 閲覧中は右下の鉛筆ボタンで編集開始 */
  const showEditFab = paper && canEditDoc && !editing;
  const statusText =
    activeDocId === null
      ? ""
      : editing
        ? saveHint
        : canEditDoc
          ? zoomUnlocked
            ? "ピンチで拡大 · タップで編集"
            : "タップして編集"
          : saveHint;
  const headerStatus = statusText;

  return (
    <section
      ref={shellRef}
      className={
        fullscreen
          ? `flex h-full min-h-0 w-full flex-col overflow-hidden bg-white`
          : `flex min-h-[min(70dvh,720px)] flex-col overflow-hidden rounded-lg border border-[#E5E7EB] bg-white lg:min-h-[min(75dvh,780px)] ${
              showSidebar ? "lg:flex-row" : ""
            }`
      }
      style={fullscreen ? { paddingBottom: keyboardInset } : undefined}
    >
      {showSidebar ? (
        <aside className="flex max-h-[200px] shrink-0 flex-col border-b border-[#E5E7EB] bg-[#FAFAFA] lg:max-h-none lg:w-56 lg:shrink-0 lg:border-b-0 lg:border-r xl:w-60">
          {sidebar}
        </aside>
      ) : null}

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Google Docs 風トップバー: 完了 / 元に戻す・やり直し・＋ */}
        <div
          className={`relative flex items-center ${
            paper
              ? "z-20 gap-1 border-b border-[#e3e6ea] bg-white px-2 py-1.5 shadow-[0_1px_3px_rgba(60,64,67,0.08)]"
              : "gap-0.5 border-b border-[#e8eaed] bg-white px-1.5 py-1"
          } ${fullscreen ? "pt-[max(0.25rem,env(safe-area-inset-top))]" : ""}`}
        >
          {onBack ? (
            explicitSave ? (
              <button
                type="button"
                onClick={handleLeaveWithoutSave}
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f1f3f4]"
                aria-label="ドキュメント一覧に戻る（保存しない）"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            ) : editing ? (
              <button
                type="button"
                onClick={() => void handleDone()}
                disabled={leaving}
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#1a73e8] hover:bg-[#e8f0fe] disabled:opacity-50"
                aria-label="保存して編集を終了"
              >
                <Check className="h-6 w-6" strokeWidth={2.5} />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLeaveWithoutSave}
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f1f3f4]"
                aria-label="ドキュメント一覧に戻る（保存しない）"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )
          ) : null}

          {paper ? (
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1a73e8] text-white shadow-[0_1px_2px_rgba(26,115,232,0.35)]"
              aria-hidden
            >
              <FileText className="h-5 w-5" strokeWidth={2.25} />
            </span>
          ) : null}

          <div className={`min-w-0 flex-1 ${paper ? "px-1.5" : "px-1"}`}>
            <input
              className={`w-full truncate border-0 bg-transparent font-medium text-[#202124] outline-none placeholder:text-[#9CA3AF] ${
                paper
                  ? "-mx-1 rounded-md px-1 text-[16px] leading-6 transition enabled:hover:bg-[#f1f3f4] enabled:focus:bg-white enabled:focus:ring-2 enabled:focus:ring-[#1a73e8]/40"
                  : "text-[15px]"
              }`}
              value={docTitle}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder="無題のドキュメント"
              disabled={!editing}
              aria-label="タイトル"
            />
            <p
              className={`flex min-w-0 items-center gap-1 truncate text-[#5f6368] ${paper ? "text-[12px]" : "text-[11px]"}`}
              aria-live="polite"
            >
              {paper && headerStatus === saveHint && headerStatus ? (
                <CloudCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
              ) : null}
              <span className="truncate">{headerStatus}</span>
            </p>
          </div>

          {explicitSave && canEditDoc ? (
            <button
              type="button"
              onClick={() => void handleExplicitSave()}
              disabled={leaving || saving}
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-[#1a73e8] px-3.5 text-[13px] font-semibold text-white hover:bg-[#1765cc] disabled:opacity-50"
              aria-label="保存"
            >
              {saving || leaving ? "保存中…" : "保存"}
            </button>
          ) : null}

          {editing ? (
            <div className={paper ? "flex shrink-0 items-center rounded-full bg-[#f1f3f4] p-0.5" : "contents"}>
              <ToolBtn title="元に戻す" onClick={() => exec("undo")} disabled={!canUndo}>
                <Undo2 className="h-5 w-5" />
              </ToolBtn>
              <ToolBtn title="やり直し" onClick={() => exec("redo")} disabled={!canRedo}>
                <Redo2 className="h-5 w-5" />
              </ToolBtn>

              <div className="relative">
                <ToolBtn
                  title="挿入"
                  onClick={() => {
                    rememberSelection();
                    setInsertOpen((v) => !v);
                    setColorOpen(false);
                    setHighlightOpen(false);
                    setSizeOpen(false);
                    setAlignOpen(false);
                    setStyleOpen(false);
                  }}
                  disabled={imageBusy}
                  active={insertOpen}
                >
                  <Plus className="h-5 w-5" />
                </ToolBtn>
                {insertOpen ? (
                  <>
                    <button type="button" className="fixed inset-0 z-40" aria-label="閉じる" onClick={() => setInsertOpen(false)} />
                    <div className="absolute right-0 top-full z-50 mt-1 min-w-[188px] rounded-lg border border-[#dadce0] bg-white py-1 shadow-lg">
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[14px] text-[#202124] hover:bg-[#f1f3f4]"
                        onClick={() => {
                          setInsertOpen(false);
                          setFormatPickerOpen(true);
                        }}
                      >
                        <LayoutTemplate className="h-4 w-4 text-[#5f6368]" />
                        テンプレート
                      </button>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[14px] text-[#202124] hover:bg-[#f1f3f4] disabled:opacity-40"
                        disabled={!onUploadImage}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <ImagePlus className="h-4 w-4 text-[#5f6368]" />
                        写真を追加
                      </button>
                      <button
                        type="button"
                        className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[14px] text-[#202124] hover:bg-[#f1f3f4]"
                        onClick={insertLink}
                      >
                        <Link2 className="h-4 w-4 text-[#5f6368]" />
                        リンクを追加
                      </button>
                    </div>
                  </>
                ) : null}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
                multiple
                className="hidden"
                onChange={(e) => void onPickImages(e.target.files)}
              />
            </div>
          ) : null}
        </div>

        {imageErr ? (
          <p className="border-b border-rose-100 bg-rose-50 px-3 py-1.5 text-[12px] text-rose-800">{imageErr}</p>
        ) : null}
        {imageBusy ? (
          <p className="border-b border-[#e8f0fe] bg-[#e8f0fe] px-3 py-1.5 text-[12px] text-[#174ea6]">写真を追加中…</p>
        ) : null}

        {showBlankStarters ? (
          <div className="flex gap-2 overflow-x-auto border-b border-[#e8eaed] bg-white px-3 py-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setFormatPickerOpen(true)}
              className="shrink-0 rounded-full border border-[#dadce0] bg-white px-3 py-1.5 text-[13px] font-semibold text-[#1a73e8] hover:bg-[#e8f0fe]"
            >
              テンプレート
            </button>
            {DOCUMENT_TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                onClick={() => applyDocumentTemplate(template)}
                className="shrink-0 rounded-full bg-[#f1f3f4] px-3 py-1.5 text-[13px] font-medium text-[#3c4043] hover:bg-[#e8eaed]"
              >
                {template.label}
              </button>
            ))}
          </div>
        ) : null}

        <div
          className={`relative z-0 min-h-0 flex-1 ${
            canBrowseZoom && docZoom > 1.01 ? "overflow-auto" : "overflow-y-auto overflow-x-hidden"
          } ${
            fullscreen ? "bg-white" : "bg-[#F3F4F6] px-3 py-4 sm:px-6 sm:py-6"
          }`}
          style={{ touchAction: canBrowseZoom ? "none" : "pan-y" }}
          onPointerDown={onDocPointerDown}
          onPointerMove={onDocPointerMove}
          onPointerUp={onDocPointerUp}
          onPointerCancel={onDocPointerUp}
          onWheel={onDocWheel}
        >
          {activeDocId === null ? (
            <p className="py-12 text-center text-sm text-[#6B7280]">ドキュメントを選択するか、新規作成してください。</p>
          ) : (
            <div
              className={
                paper
                  ? // 背景は見せず画面全体がドキュメント。広い画面では本文の幅だけ中央に寄せる
                    "relative mx-auto flex min-h-full w-full max-w-[816px] flex-col bg-white"
                  : fullscreen
                    ? "relative mx-auto flex min-h-full w-full flex-col bg-white"
                    : "relative mx-auto w-full bg-white shadow-sm ring-1 ring-[#E5E7EB]"
              }
              style={{
                ...(fullscreen ? undefined : { maxWidth: PAGE_MAX_WIDTH }),
                transform: canBrowseZoom ? `translate(${docPan.x}px, ${docPan.y}px) scale(${docZoom})` : undefined,
                transformOrigin: "0 0",
              }}
            >
              <div
                ref={editorRef}
                role="textbox"
                aria-multiline
                aria-readonly={!editing}
                tabIndex={editing ? 0 : -1}
                contentEditable={editing}
                suppressContentEditableWarning
                autoCorrect="on"
                autoCapitalize="off"
                spellCheck
                lang="ja"
                data-form-type="other"
                data-lpignore="true"
                data-1p-ignore="true"
                inputMode="text"
                onInput={onEditorInput}
                onFocus={onEditorFocus}
                onBlur={onEditorBlur}
                onCompositionStart={() => {
                  composingRef.current = true;
                }}
                onCompositionEnd={() => {
                  composingRef.current = false;
                  onEditorInput();
                }}
                onKeyDown={(event) => {
                  if (!editing || composingRef.current || event.nativeEvent.isComposing) return;
                  if (event.key !== " " && event.key !== "Enter") return;
                  const el = editorRef.current;
                  if (!el) return;
                  if (event.key === " " && applyDocumentMarkdownShortcut(el)) {
                    event.preventDefault();
                    onEditorInput();
                  }
                }}
                onMouseUp={() => {
                  rememberSelection();
                  refreshHistoryState();
                  refreshFormatState();
                }}
                onKeyUp={() => {
                  rememberSelection();
                  refreshHistoryState();
                  refreshFormatState();
                }}
                onSelect={() => {
                  rememberSelection();
                  refreshHistoryState();
                  refreshFormatState();
                }}
                onClick={(event) => {
                  if (!editing) {
                    beginTyping();
                    return;
                  }
                  const el = editorRef.current;
                  if (!el) return;
                  if (placeCaretForContinuedWriting(el, event.clientY)) {
                    rememberSelection();
                    onEditorInput();
                  }
                }}
                className={`gdocs-editor-body w-full flex-1 outline-none ${editing ? "" : "cursor-text"} ${
                  docBlank && !/<h[12]\b/i.test(contentRef.current) ? "is-blank" : ""
                }`}
                style={{
                  minHeight: fullscreen ? "100%" : PAGE_MIN_HEIGHT,
                  // 用紙モードは下に余白（右下の編集ボタン・書式バーに本文が隠れないように）
                  padding: paper
                    ? "clamp(1.25rem, 4vw, 3rem) clamp(1.25rem, 6vw, 4.5rem) 7rem"
                    : fullscreen
                      ? "1.25rem 1.25rem 2rem"
                      : "clamp(1.5rem, 4vw, 3.5rem) clamp(1.25rem, 5vw, 4rem)",
                  boxSizing: "border-box",
                  touchAction: canBrowseZoom ? "none" : "manipulation",
                }}
              />
            </div>
          )}
        </div>

        {formatPickerOpen && canEditDoc ? (
          <DocumentFormatPicker
            variant="sheet"
            onPick={applyDocumentTemplate}
            onBlank={startBlankWriting}
            onClose={() => setFormatPickerOpen(false)}
          />
        ) : null}

        {paper && canBrowseZoom && docZoom > 1.01 ? (
          <button
            type="button"
            onClick={() => applyDocZoom(1, { x: 0, y: 0 })}
            className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-4 z-30 inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#e3e6ea] bg-white px-3 text-[13px] font-semibold tabular-nums text-[#3c4043] shadow-[0_4px_14px_rgba(60,64,67,0.18)] active:bg-[#f1f3f4]"
            aria-label="拡大をリセット"
          >
            {Math.round(docZoom * 100)}%
            <span className="text-[11px] font-medium text-[#80868b]">リセット</span>
          </button>
        ) : null}

        {showEditFab ? (
          <button
            type="button"
            onClick={beginTyping}
            className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-30 inline-flex h-14 items-center gap-2 rounded-2xl bg-[#1a73e8] pl-4 pr-5 text-[15px] font-semibold text-white shadow-[0_6px_18px_rgba(26,115,232,0.35),0_2px_4px_rgba(60,64,67,0.2)] transition active:scale-[0.97] active:bg-[#1765cc]"
            aria-label="編集する"
          >
            <Pencil className="h-5 w-5" strokeWidth={2.25} aria-hidden />
            編集
          </button>
        ) : null}

        {/* 編集中は色と文字サイズを変えられる書式バーを出す。
            色などは上方向 absolute だとドキュメント面の下に回るので、バー内の行で開く */}
        {showFormatBar ? (
          <div
            ref={formatBarRef}
            className={`z-50 ${
              paper
                ? "absolute left-2 right-2 overflow-hidden rounded-2xl border border-[#e3e6ea] bg-white shadow-[0_6px_24px_rgba(60,64,67,0.18)] sm:left-1/2 sm:right-auto sm:w-fit sm:max-w-[calc(100%-2rem)] sm:-translate-x-1/2"
                : "relative shrink-0 border-t border-[#dadce0] bg-white shadow-[0_-2px_8px_rgba(0,0,0,0.08)]"
            } ${
              paper
                ? ""
                : fullscreen && keyboardInset < 8
                ? "pb-[max(0.25rem,env(safe-area-inset-bottom))]"
                : "pb-1"
            }`}
            style={paper ? { bottom: keyboardInset + 8 } : undefined}
            role="toolbar"
            aria-label="文字の書式"
            onPointerDown={(e) => {
              e.stopPropagation();
              // タップ前に選択を退避（iOS で選択が消える前に掴む）
              rememberSelection();
            }}
          >
            {colorOpen ? (
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[#e8eaed] px-2 py-1.5">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`文字色 ${c}`}
                    className={`h-8 w-8 shrink-0 rounded-full border ${
                      activeTextColor.toLowerCase() === c ? "border-[#1a73e8] ring-2 ring-[#1a73e8]/40" : "border-[#dadce0]"
                    }`}
                    style={{ background: c }}
                    onMouseDown={(e) => e.preventDefault()}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => {
                      applyTextFormat("foreColor", c);
                      setColorOpen(false);
                      scheduleAutoSave();
                    }}
                  />
                ))}
                <label className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-[#dadce0]" title="好きな色">
                  <span className="sr-only">好きな文字色</span>
                  <input
                    type="color"
                    aria-label="好きな文字色"
                    value={/^#[0-9a-fA-F]{6}$/.test(activeTextColor) ? activeTextColor : "#000000"}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    onChange={(event) => {
                      applyTextFormat("foreColor", event.target.value);
                      scheduleAutoSave();
                    }}
                  />
                  <span
                    className="pointer-events-none absolute inset-1 rounded-full"
                    style={{
                      background:
                        "conic-gradient(#d93025, #f9ab00, #188038, #1a73e8, #a142f4, #d93025)",
                    }}
                    aria-hidden
                  />
                </label>
              </div>
            ) : null}
            {highlightOpen ? (
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[#e8eaed] px-2 py-1.5">
                <button
                  type="button"
                  aria-label="蛍光ペンなし"
                  className={`h-8 shrink-0 rounded-full border px-2 text-[12px] font-semibold text-[#3c4043] ${
                    activeHighlight ? "border-[#dadce0]" : "border-[#1a73e8] ring-2 ring-[#1a73e8]/40"
                  }`}
                  onMouseDown={(e) => e.preventDefault()}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    applyHighlight(null);
                    setHighlightOpen(false);
                    scheduleAutoSave();
                  }}
                >
                  なし
                </button>
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`蛍光ペン ${c}`}
                    className={`h-8 w-8 shrink-0 rounded-full border ${
                      activeHighlight.toLowerCase() === c ? "border-[#1a73e8] ring-2 ring-[#1a73e8]/40" : "border-[#dadce0]"
                    }`}
                    style={{ background: c }}
                    onMouseDown={(e) => e.preventDefault()}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => {
                      applyHighlight(c);
                      setHighlightOpen(false);
                      scheduleAutoSave();
                    }}
                  />
                ))}
                <label className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-[#dadce0]" title="好きな蛍光ペン">
                  <span className="sr-only">好きな蛍光ペン</span>
                  <input
                    type="color"
                    aria-label="好きな蛍光ペン"
                    value={/^#[0-9a-fA-F]{6}$/.test(activeHighlight) ? activeHighlight : "#fff475"}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    onChange={(event) => {
                      applyHighlight(event.target.value);
                      scheduleAutoSave();
                    }}
                  />
                  <span
                    className="pointer-events-none absolute inset-1 rounded-full"
                    style={{
                      background:
                        "conic-gradient(#fff475, #ccff90, #aecbfa, #fdcfe8, #fff475)",
                    }}
                    aria-hidden
                  />
                </label>
              </div>
            ) : null}
            {sizeOpen ? (
              <div className="border-b border-[#e8eaed] px-2 py-1.5">
                <div className="flex items-center gap-2 pb-1.5">
                  <label className="text-[11px] font-semibold text-[#80868b]" htmlFor="doc-font-size">
                    文字サイズ
                  </label>
                  <input
                    id="doc-font-size"
                    inputMode="numeric"
                    aria-label="文字サイズを入力"
                    value={sizeDraft}
                    onChange={(event) => setSizeDraft(event.target.value.replace(/[^\d]/g, "").slice(0, 2))}
                    onBlur={() => {
                      const next = Number(sizeDraft);
                      if (Number.isFinite(next) && next > 0) {
                        applyFontSizePx(next);
                        scheduleAutoSave();
                      } else {
                        setSizeDraft(String(activeFontSize));
                      }
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter") return;
                      event.preventDefault();
                      const next = Number(sizeDraft);
                      if (Number.isFinite(next) && next > 0) {
                        applyFontSizePx(next);
                        scheduleAutoSave();
                      }
                      setSizeOpen(false);
                      editorRef.current?.focus({ preventScroll: true });
                    }}
                    className="h-8 w-14 rounded-md border border-[#dadce0] text-center text-[14px] font-semibold tabular-nums text-[#202124] outline-none focus:border-[#1a73e8]"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {FONT_SIZE_PRESETS.map((size) => (
                    <button
                      key={size}
                      type="button"
                      aria-label={`文字サイズ ${size}`}
                      className={`min-w-[2.25rem] rounded-md border px-2 py-1.5 text-[12px] font-semibold ${
                        activeFontSize === size
                          ? "border-[#1a73e8] bg-[#e8f0fe] text-[#174ea6]"
                          : "border-[#dadce0] text-[#202124] hover:bg-[#f1f3f4]"
                      }`}
                      onMouseDown={(e) => e.preventDefault()}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => {
                        applyFontSizePx(size);
                        setSizeDraft(String(size));
                        setSizeOpen(false);
                        scheduleAutoSave();
                      }}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {alignOpen ? (
              <div className="flex items-center gap-0.5 border-b border-[#e8eaed] px-1.5 py-1">
                <ToolBtn
                  title="左揃え"
                  onClick={() => {
                    exec("justifyLeft");
                    setAlignOpen(false);
                    scheduleAutoSave();
                  }}
                >
                  <AlignLeft className="h-4 w-4" />
                </ToolBtn>
                <ToolBtn
                  title="中央揃え"
                  onClick={() => {
                    exec("justifyCenter");
                    setAlignOpen(false);
                    scheduleAutoSave();
                  }}
                >
                  <AlignCenter className="h-4 w-4" />
                </ToolBtn>
                <ToolBtn
                  title="右揃え"
                  onClick={() => {
                    exec("justifyRight");
                    setAlignOpen(false);
                    scheduleAutoSave();
                  }}
                >
                  <AlignRight className="h-4 w-4" />
                </ToolBtn>
              </div>
            ) : null}
            {styleOpen ? (
              <div className="border-b border-[#e8eaed] px-2 py-1.5">
                <p className="pb-1 text-[11px] font-semibold text-[#80868b]">スタイル</p>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ["p", "本文"],
                      ["h1", "見出し1"],
                      ["h2", "見出し2"],
                      ["h3", "見出し3"],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      className="rounded-md border border-[#dadce0] px-3 py-1.5 text-[13px] text-[#202124] hover:bg-[#f1f3f4]"
                      onMouseDown={(e) => e.preventDefault()}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => applyBlockStyle(v)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex items-center gap-0.5 overflow-x-auto px-1.5 py-1.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <ToolBtn
                title="太字"
                active={formatState.bold}
                onClick={() => {
                  applyTextFormat("bold");
                  scheduleAutoSave();
                }}
                disabled={!editing}
              >
                <Bold className="h-4 w-4" strokeWidth={2.75} />
              </ToolBtn>
              <ToolBtn
                title="斜体"
                active={formatState.italic}
                onClick={() => {
                  applyTextFormat("italic");
                  scheduleAutoSave();
                }}
                disabled={!editing}
              >
                <Italic className="h-4 w-4" />
              </ToolBtn>
              <ToolBtn
                title="下線"
                active={formatState.underline}
                onClick={() => {
                  applyTextFormat("underline");
                  scheduleAutoSave();
                }}
                disabled={!editing}
              >
                <Underline className="h-4 w-4" />
              </ToolBtn>

              <span className="mx-0.5 h-5 w-px shrink-0 bg-[#dadce0]" aria-hidden />

              <ToolBtn
                title="文字色"
                active={colorOpen}
                disabled={!editing}
                onClick={() => {
                  rememberSelection();
                  setColorOpen((v) => !v);
                  setHighlightOpen(false);
                  setSizeOpen(false);
                  setAlignOpen(false);
                  setStyleOpen(false);
                }}
              >
                <span className="flex flex-col items-center leading-none">
                  <span className="text-[15px] font-semibold">A</span>
                  <span
                    className="mt-0.5 h-[3px] w-4 rounded-sm"
                    style={{ background: activeTextColor || "#d93025" }}
                    aria-hidden
                  />
                </span>
              </ToolBtn>

              <ToolBtn
                title="蛍光ペン"
                active={highlightOpen || Boolean(activeHighlight)}
                disabled={!editing}
                onClick={() => {
                  rememberSelection();
                  setHighlightOpen((v) => !v);
                  setColorOpen(false);
                  setSizeOpen(false);
                  setAlignOpen(false);
                  setStyleOpen(false);
                }}
              >
                <span className="flex flex-col items-center leading-none">
                  <span className="text-[13px] font-semibold">ab</span>
                  <span
                    className="mt-0.5 h-[3px] w-4 rounded-sm"
                    style={{ background: activeHighlight || "#fff475" }}
                    aria-hidden
                  />
                </span>
              </ToolBtn>

              {/* 作業スペースと同じ：− 数値 ＋ */}
              <div className="mx-0.5 flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#dadce0] text-[#3c4043] active:bg-[#f1f3f4] disabled:opacity-25"
                  aria-label="小さく"
                  disabled={!editing}
                  onMouseDown={(e) => e.preventDefault()}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    rememberSelection();
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                    startFontSizeRepeat(-1);
                  }}
                  onPointerUp={() => {
                    stopFontSizeRepeat();
                    scheduleAutoSave();
                  }}
                  onPointerCancel={stopFontSizeRepeat}
                  onLostPointerCapture={stopFontSizeRepeat}
                  onClick={(e) => e.preventDefault()}
                >
                  <Minus className="h-3.5 w-3.5" strokeWidth={2.5} />
                </button>
                <button
                  type="button"
                  className={`inline-flex h-8 min-w-[1.75rem] items-center justify-center rounded-md px-0.5 text-[14px] font-semibold tabular-nums ${
                    sizeOpen ? "bg-[#e8f0fe] text-[#174ea6]" : "text-[#202124]"
                  }`}
                  aria-label={`文字サイズ ${activeFontSize}`}
                  aria-expanded={sizeOpen}
                  disabled={!editing}
                  onMouseDown={(e) => e.preventDefault()}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    rememberSelection();
                    setSizeDraft(String(activeFontSize));
                    setSizeOpen((v) => !v);
                    setColorOpen(false);
                    setHighlightOpen(false);
                    setAlignOpen(false);
                    setStyleOpen(false);
                  }}
                >
                  {activeFontSize}
                </button>
                <button
                  type="button"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#dadce0] text-[#3c4043] active:bg-[#f1f3f4] disabled:opacity-25"
                  aria-label="大きく"
                  disabled={!editing}
                  onMouseDown={(e) => e.preventDefault()}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    rememberSelection();
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                    startFontSizeRepeat(1);
                  }}
                  onPointerUp={() => {
                    stopFontSizeRepeat();
                    scheduleAutoSave();
                  }}
                  onPointerCancel={stopFontSizeRepeat}
                  onLostPointerCapture={stopFontSizeRepeat}
                  onClick={(e) => e.preventDefault()}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
                </button>
              </div>

              <ToolBtn
                title="配置"
                active={alignOpen}
                disabled={!editing}
                onClick={() => {
                  rememberSelection();
                  setAlignOpen((v) => !v);
                  setColorOpen(false);
                  setHighlightOpen(false);
                  setSizeOpen(false);
                  setStyleOpen(false);
                }}
              >
                <AlignLeft className="h-4 w-4" />
              </ToolBtn>

              <ToolBtn
                title="箇条書き"
                onClick={() => {
                  exec("insertUnorderedList");
                  scheduleAutoSave();
                }}
                disabled={!editing}
              >
                <List className="h-4 w-4" />
              </ToolBtn>
              <ToolBtn
                title="番号付き"
                onClick={() => {
                  exec("insertOrderedList");
                  scheduleAutoSave();
                }}
                disabled={!editing}
              >
                <ListOrdered className="h-4 w-4" />
              </ToolBtn>

              <ToolBtn
                title="スタイル"
                active={styleOpen}
                disabled={!editing}
                onClick={() => {
                  rememberSelection();
                  setStyleOpen((v) => !v);
                  setColorOpen(false);
                  setHighlightOpen(false);
                  setSizeOpen(false);
                  setAlignOpen(false);
                }}
              >
                <span className="flex items-center gap-0.5 text-[13px] font-semibold">
                  A
                  <span className="flex flex-col gap-[2px]" aria-hidden>
                    <span className="block h-[1.5px] w-2.5 bg-current" />
                    <span className="block h-[1.5px] w-2.5 bg-current" />
                    <span className="block h-[1.5px] w-2.5 bg-current" />
                  </span>
                </span>
              </ToolBtn>
            </div>
          </div>
        ) : null}

        {fullscreen ? null : (
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] bg-white px-3 py-1.5 text-[11px] text-[#6B7280]">
            <p className="min-w-0 truncate">{statusLine}</p>
          </footer>
        )}
      </div>
    </section>
  );
});
