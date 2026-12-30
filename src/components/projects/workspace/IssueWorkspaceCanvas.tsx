"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BoardEmptyStart } from "@/components/projects/workspace/BoardEmptyStart";

function subscribeNever() {
  return () => {};
}
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpRight,
  Bold,
  ChevronLeft,
  Circle,
  Crop,
  Eraser,
  Image as ImageIcon,
  Italic,
  Maximize,
  Minus,
  MousePointer2,
  PenLine,
  Plus,
  Redo2,
  Shapes,
  Square,
  StickyNote,
  Triangle,
  Type,
  Trash2,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { useFullscreenCoverStyles } from "@/hooks/useFullscreenCoverStyle";
import { useVirtualKeyboardOpen } from "@/hooks/useVirtualKeyboardOpen";
import { repairIosLayoutViewport } from "@/lib/ios/repairIosLayoutViewport";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  applyInlineFormat,
  defaultSheetTextStyle,
  edgePoint,
  editorHasTextSelection,
  isBoardNode,
  newBoardId,
  nextZ,
  penBounds,
  penToPath,
  defaultSheetOverlayTextFrame,
  mapRichHtmlFontSizes,
  placeCaretAtEnd,
  placeCaretFromClientPoint,
  plainTextFromRichHtml,
  queryInlineFormatState,
  rememberEditorSelection,
  restoreEditorSelection,
  richHtmlForTextBox,
  sanitizeRichHtml,
  sheetOverlayFontPx,
  sheetOverlayTextScale,
  type InlineFormatCommand,
  SHAPE_COLORS,
  SHEET_COLOR_ORDER,
  SHEET_COLORS,
  SHEET_OVERLAY_DEFAULT_FONT_SIZE,
  SHEET_OVERLAY_TEXT_LINE_HEIGHT,
  SHEET_TEXT_REF_WIDTH,
  TEXT_COLOR_ORDER,
  isConnectorArrow,
  isFreeformArrow,
  type BoardArrow,
  type BoardImage,
  type BoardImageCrop,
  type BoardItem,
  type BoardNode,
  type BoardPen,
  type BoardShape,
  type BoardShapeKind,
  type BoardSheet,
  type BoardTextBox,
  type IssueWorkspaceBoard,
  type SheetColor,
  type SheetOverlay,
  type TextAlign,
} from "@/lib/workspace/issueWorkspaceBoard";

/** navigate = 通常 / select = 囲み選択 / text·shape·pen = 挿入 / sheet·arrow = 既存 */
type Tool = "navigate" | "select" | "sheet" | "arrow" | "text" | "shape" | "pen";
type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

type Props = {
  board: IssueWorkspaceBoard;
  canEdit: boolean;
  uploading?: boolean;
  onChange: (board: IssueWorkspaceBoard) => void;
  onRequestPhoto: () => void;
  /** 全画面レイアウト（課題フリースペース用） */
  fullscreen?: boolean;
  /** ツールバー左端（戻るボタンなど） */
  toolbarStart?: ReactNode;
  /** カード編集中のシートIDを sessionStorage に覚えるキー */
  storageKey?: string;
};

/** iOS などでキーボードが開いているとみなす閾値（px） */
const KEYBOARD_OPEN_PX = 120;
/** 開閉アニメ中のチラつきで編集が終わるのを防ぐ */
const KEYBOARD_CLOSE_DEBOUNCE_MS = 520;
/** フォーカス中・VV が曖昧なときの閉じ debounce（中間イベント耐性） */
const KEYBOARD_CLOSE_DEBOUNCE_FOCUSED_MS = 720;
/** フォーカス中でも VV がはっきり全高なら短い debounce（赤い閉じの即応） */
const KEYBOARD_CLOSE_DEBOUNCE_CLEAR_MS = 120;
/** キーボード上昇が終わってから書式バーを出す（上昇中マウントのピョコ付きを防ぐ） */
const KEYBOARD_SETTLE_MS = 260;
/** open=false 直後に VV がまだ残っているときだけ待つ（下降アニメ） */
const KEYBOARD_CLOSE_SETTLE_MS = 160;
/** キーボード下降直後は配置用ダブルタップを無視（閉じ操作のタップで新規テキストが開くのを防ぐ） */
const PLACE_TEXT_DBLTAP_IGNORE_AFTER_KB_MS = 600;
/** 書式バー操作直後は誤閉じでバーが消えないようにする */
const FORMAT_BAR_GUARD_MS = 4000;
/**
 * iOS 26 の自動入力バー（鍵・カード・位置）と閉じボタンは visualViewport に含まれず、
 * 可視領域の下端より上まで被さる（Safari のバー表示によって ±10px 程度ずれる）。
 * 行の高さぶん丸ごと書式バーを余分に持ち上げる
 */
/**
 * 可視領域（visualViewport）の上端・下端を、getBoundingClientRect と同じ座標で返す。
 * iOS はキーボード表示時にページをスクロールするが、そのときクライアント座標は
 * 可視領域基準になる（vv.offsetTop を足すとずれる）。pageTop − scrollY なら
 * iOS でも通常のブラウザ（＝offsetTop）でも可視領域の上端になる。
 */
function visualViewportClientTop(): number {
  const vv = window.visualViewport;
  if (!vv) return 0;
  return vv.pageTop - window.scrollY;
}
function visualViewportClientBottom(): number {
  const vv = window.visualViewport;
  if (!vv) return window.innerHeight;
  return visualViewportClientTop() + vv.height;
}
/**
 * 全画面の編集中は、ページ自体の背景も作業スペースと同じ点々にする。
 * iOS はキーボード表示時に fixed の層より下（アクセサリ行の裏）にページの背景を見せるため、
 * そこが白い空白にならないようにする。
 */
function useWorkspaceDocumentBackdrop(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const targets = [document.documentElement, document.body];
    const prev = targets.map((el) => ({
      backgroundColor: el.style.backgroundColor,
      backgroundImage: el.style.backgroundImage,
      backgroundSize: el.style.backgroundSize,
    }));
    for (const el of targets) {
      el.style.backgroundColor = "#e4e4e7";
      el.style.backgroundImage = "radial-gradient(circle, #a1a1aa 1px, transparent 1px)";
      el.style.backgroundSize = "18px 18px";
    }
    return () => {
      targets.forEach((el, k) => {
        el.style.backgroundColor = prev[k].backgroundColor;
        el.style.backgroundImage = prev[k].backgroundImage;
        el.style.backgroundSize = prev[k].backgroundSize;
      });
    };
  }, [active]);
}

/** position:fixed; bottom:0 の位置（クライアント座標）。iOS では innerHeight とずれることがある */
function measureFixedLayerBottom(probe: HTMLElement): number {
  return probe.getBoundingClientRect().bottom;
}
/** 書式バー位置をキーボードのアニメーション中に取り直すタイミング */
const DOCK_REMEASURE_MS = [120, 320, 650, 1000] as const;
/** 編集終了後、キーボード下降を待ってから iOS のレイアウトビューポートを直す */
const REPAIR_VIEWPORT_AFTER_EDIT_MS = [60, 420] as const;
/** 用紙エディタのピンチ拡大（作業スペースと同じ translate + scale） */
const SHEET_CARD_MIN_ZOOM = 0.5;
const SHEET_CARD_MAX_ZOOM = 5;
/** ここまで縮めるとクイッと止まる（ロイロノート風）。これより下は MIN_ZOOM まで通常ズームしない */
const SHEET_CARD_SNAP_ZOOM = 0.62;
/** スナップ後、さらにこの比率まで指を縮めたらカードを閉じて外の世界へ */
const SHEET_CARD_EXIT_PINCH_RATIO = 0.82;
/** スナップ時の「クイッ」演出の長さ */
const SHEET_CARD_SNAP_PULSE_MS = 180;

/** 書式バー連打中に visualViewport がチラついてもキーボード open を落とさない */
let visualKeyboardHoldOpenUntil = 0;
function holdVisualKeyboardOpen(ms = FORMAT_BAR_GUARD_MS) {
  visualKeyboardHoldOpenUntil = Math.max(visualKeyboardHoldOpenUntil, Date.now() + ms);
}
function clearVisualKeyboardHold() {
  visualKeyboardHoldOpenUntil = 0;
}
function visualKeyboardHoldOpenActive() {
  return Date.now() < visualKeyboardHoldOpenUntil;
}

/** visualViewport がまだキーボード相当に潰れているか（誤閉じ判定用） */
function keyboardStillCovering() {
  if (typeof window === "undefined") return false;
  const vv = window.visualViewport;
  if (!vv) return false;
  const covered = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
  return covered > 80 || vv.height < window.innerHeight - 100;
}

function isIOSLikeUa() {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/**
 * inset + open + settled。
 * open は visualViewport の縮みで判定（フォーカスだけでは不可）。
 * settled は開いてから一度だけ立ち、上昇アニメ中は書式バーを出さない。
 * iOS の fixed は VV 基準 → bottom:0 がキーボード直上。
 */
function useVisualKeyboard() {
  const [inset, setInset] = useState(0);
  /** 書式バー位置用：可視領域下端までの実測（ドキュメントと同じ。iOS も含め常に live） */
  const [liveInset, setLiveInset] = useState(0);
  const [open, setOpen] = useState(false);
  const [settled, setSettled] = useState(false);
  const iosLike = useSyncExternalStore(
    () => () => {},
    () => isIOSLikeUa(),
    () => false,
  );
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let closeTimer: ReturnType<typeof setTimeout> | null = null;
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    let settledOnce = false;
    let editableFocused = false;
    /** キーボード閉じとみなしているあいだの最大 VV 高さ */
    let closedBaseline = vv.height;
    /** 開いているあいだの最大 inset（カード持ち上げの上下バウンス防止） */
    let peakInset = 0;
    /** dev プレビュー用: デスクトップでキーボード inset を模す */
    let demoInset: number | null = null;
    const isEditable = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      if (tag === "TEXTAREA" || el.isContentEditable) return true;
      if (tag !== "INPUT") return false;
      const type = (el as HTMLInputElement).type || "text";
      return !["button", "checkbox", "radio", "file", "submit", "reset", "range", "color", "hidden"].includes(type);
    };
    const measureInset = () => {
      if (demoInset != null) return demoInset;
      return Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    };
    // 書式バーの持ち上げ量はドキュメントと同じく「要素の下端 − 可視領域の下端」で測る。
    // iOS では innerHeight と fixed の下端が一致しないことがあるので、fixed の下端は実物で測る
    let dockRemeasureTimers: ReturnType<typeof setTimeout>[] = [];
    const dockProbe = document.createElement("div");
    dockProbe.setAttribute("aria-hidden", "true");
    dockProbe.style.cssText =
      "position:fixed;left:0;bottom:0;width:0;height:0;pointer-events:none;visibility:hidden;";
    document.body.appendChild(dockProbe);
    const measureDock = () => {
      if (demoInset != null) return demoInset;
      // fixed の層の下端（bottom:0 の位置）から、可視領域の下端までの距離を
      // 同じクライアント座標で測る（キーボード上のアクセサリ行は可視領域に含まれない）
      return Math.max(
        0,
        Math.round(measureFixedLayerBottom(dockProbe) - visualViewportClientBottom()),
      );
    };
    const applyDock = () => {
      setLiveInset(measureDock());
    };
    const syncDock = () => {
      applyDock();
      // キーボードのアニメーションが終わるまで何度か取り直す
      for (const t of dockRemeasureTimers) clearTimeout(t);
      dockRemeasureTimers = DOCK_REMEASURE_MS.map((ms) => setTimeout(applyDock, ms));
    };
    const measureOpen = () => {
      if (demoInset != null) return demoInset >= KEYBOARD_OPEN_PX;
      const h = vv.height;
      const covered = measureInset();
      // フォーカス無しで VV がほぼ全高 → 閉じ
      if (!editableFocused) {
        return false;
      }
      // フォーカス中は「ほぼ全高」だけで閉じない（iOS は開閉中に中間 VV を吐く）
      // 明確に潰れているときだけ open
      if (h > closedBaseline) closedBaseline = h;
      return closedBaseline - h > KEYBOARD_OPEN_PX || covered > KEYBOARD_OPEN_PX;
    };
    const confirmClosed = () => {
      // 書式バー連打中は open を落とさない（キーボードが一瞬消えて戻るのを防ぐ）
      if (visualKeyboardHoldOpenActive()) {
        setOpen(true);
        if (peakInset > 0) setInset(peakInset);
        return;
      }
      peakInset = 0;
      settledOnce = false;
      if (settleTimer) {
        clearTimeout(settleTimer);
        settleTimer = null;
      }
      setSettled(false);
      setOpen(false);
      setInset(measureInset());
    };
    const update = () => {
      const next = measureInset();
      syncDock();
      const isOpen = measureOpen();
      if (isOpen || (visualKeyboardHoldOpenActive() && peakInset > 0)) {
        peakInset = Math.max(peakInset, next, visualKeyboardHoldOpenActive() ? peakInset : 0);
        // 持ち上げ量は上方向だけ追従（一瞬大きくなって戻るピョコを防ぐ）
        setInset(peakInset);
        if (closeTimer) {
          clearTimeout(closeTimer);
          closeTimer = null;
        }
        setOpen(true);
        if (!settledOnce && !settleTimer) {
          settleTimer = setTimeout(() => {
            settleTimer = null;
            if (measureOpen() || visualKeyboardHoldOpenActive()) {
              settledOnce = true;
              setSettled(true);
            }
          }, KEYBOARD_SETTLE_MS);
        }
        return;
      }
      // フォーカス中かつ VV がまだキーボードで潰れているなら「開いたまま」
      if (editableFocused) {
        const covered = next;
        if (covered > 60 || vv.height < window.innerHeight - 80) {
          peakInset = Math.max(peakInset, covered);
          setInset(peakInset || covered);
          if (closeTimer) {
            clearTimeout(closeTimer);
            closeTimer = null;
          }
          setOpen(true);
          return;
        }
      }
      // VV の一瞬の揺れでは peak / settled を落とさない
      if (!editableFocused) {
        closedBaseline = Math.max(closedBaseline, vv.height);
      } else if (vv.height > closedBaseline) {
        closedBaseline = vv.height;
      }
      if (closeTimer) return;
      // はっきり閉じているなら短く、曖昧なら長く待つ（赤い閉じは即 open=false へ）
      const clearlyClosed =
        next < 40 && vv.height >= window.innerHeight - 60;
      const debounceMs = !editableFocused
        ? KEYBOARD_CLOSE_DEBOUNCE_MS
        : clearlyClosed
          ? KEYBOARD_CLOSE_DEBOUNCE_CLEAR_MS
          : KEYBOARD_CLOSE_DEBOUNCE_FOCUSED_MS;
      closeTimer = setTimeout(() => {
        closeTimer = null;
        if (visualKeyboardHoldOpenActive()) {
          setOpen(true);
          if (peakInset > 0) setInset(peakInset);
          return;
        }
        if (editableFocused) {
          const covered = measureInset();
          // フォーカス中ははっきり閉じたときだけ（中間イベントで落とさない）
          if (covered > 40 || vv.height < window.innerHeight - 60) {
            setOpen(true);
            return;
          }
        }
        if (!measureOpen()) confirmClosed();
      }, debounceMs);
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!isEditable(event.target)) return;
      editableFocused = true;
      closedBaseline = Math.max(closedBaseline, vv.height);
      window.setTimeout(update, 120);
      window.setTimeout(update, 320);
    };
    const onFocusOut = () => {
      window.setTimeout(() => {
        const active = document.activeElement as HTMLElement | null;
        // 書式バー操作で一瞬フォーカスが外れる／ボタン側に移る → 開いたまま扱う
        if (
          visualKeyboardHoldOpenActive() ||
          active?.closest?.("[data-text-format-bar]")
        ) {
          editableFocused = true;
          if (closeTimer) {
            clearTimeout(closeTimer);
            closeTimer = null;
          }
          setOpen(true);
          if (peakInset > 0) setInset(peakInset);
          return;
        }
        editableFocused = isEditable(active);
        if (!editableFocused) closedBaseline = Math.max(closedBaseline, vv.height);
        update();
      }, 120);
    };
    const onOrientation = () => {
      closedBaseline = vv.height;
      peakInset = 0;
      settledOnce = false;
      setSettled(false);
      setOpen(false);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", onOrientation);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    if (process.env.NODE_ENV !== "production") {
      (window as Window & { __moniSetKbDemo?: (inset: number | null) => void }).__moniSetKbDemo = (inset) => {
        demoInset = inset == null ? null : Math.max(0, Math.round(inset));
        peakInset = 0;
        settledOnce = false;
        setSettled(false);
        if (settleTimer) {
          clearTimeout(settleTimer);
          settleTimer = null;
        }
        if (closeTimer) {
          clearTimeout(closeTimer);
          closeTimer = null;
        }
        update();
      };
    }
    return () => {
      if (closeTimer) clearTimeout(closeTimer);
      if (settleTimer) clearTimeout(settleTimer);
      for (const t of dockRemeasureTimers) clearTimeout(t);
      dockProbe.remove();
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", onOrientation);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      if (process.env.NODE_ENV !== "production") {
        delete (window as Window & { __moniSetKbDemo?: (inset: number | null) => void }).__moniSetKbDemo;
      }
    };
  }, []);
  return {
    inset,
    open,
    /** キーボード上昇後に一度だけ true。書式バーはこれで出してピョコ付きを防ぐ */
    settled,
    iosLike,
    /**
     * キーボード直上。fixed は layout viewport 基準なので、iOS を含め
     * 可視領域（visualViewport）の下端までの実測ぶん持ち上げる（ドキュメントと同じ）
     */
    dockStyle: {
      position: "fixed" as const,
      left: 0,
      right: 0,
      top: "auto" as const,
      bottom: liveInset,
      // シート全画面 chrome (z≈600) より上。キーボード直上で必ず見えるようにする
      zIndex: 8000,
      transition: "none",
    } satisfies CSSProperties,
  };
}

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 8;
const DEFAULT_SHEET_W = 200;
const DEFAULT_SHEET_H = 160;
const DEFAULT_IMAGE_W = 200;
const DEFAULT_IMAGE_H = 150;
const IMAGE_INSERT_MAX_W = 240;
/** 画面内に必ず残すコンテンツの最低ピクセル */
const KEEP_VISIBLE_PX = 96;
const EMPTY_WORLD = { minX: 40, minY: 40, maxX: 520, maxY: 420 };
/** ロイロノート / スライド風の選択枠 */
const SELECTION_YELLOW = "#FACC15";
const FULL_CROP: BoardImageCrop = { x: 0, y: 0, w: 1, h: 1 };

function measureImageDisplaySize(url: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    if (typeof Image === "undefined") {
      resolve({ w: DEFAULT_IMAGE_W, h: DEFAULT_IMAGE_H });
      return;
    }
    const img = new Image();
    img.onload = () => {
      const nw = Math.max(1, img.naturalWidth || DEFAULT_IMAGE_W);
      const nh = Math.max(1, img.naturalHeight || DEFAULT_IMAGE_H);
      const w = IMAGE_INSERT_MAX_W;
      const h = Math.max(48, Math.round((IMAGE_INSERT_MAX_W * nh) / nw));
      resolve({ w, h });
    };
    img.onerror = () => resolve({ w: DEFAULT_IMAGE_W, h: DEFAULT_IMAGE_H });
    img.src = url;
  });
}

function strokesNear(
  a: Array<{ x: number; y: number }>,
  b: Array<{ x: number; y: number }>,
  thresh: number,
) {
  for (const p of a) {
    for (const q of b) {
      if (Math.hypot(p.x - q.x, p.y - q.y) <= thresh) return true;
    }
  }
  return false;
}

type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

type DragState =
  | { kind: "pan"; startX: number; startY: number; panX: number; panY: number }
  | {
      kind: "move";
      id: string;
      ids: string[];
      startX: number;
      startY: number;
      origins: Record<string, { x: number; y: number }>;
      penOrigins: Record<string, Array<{ x: number; y: number }>>;
      moved: boolean;
    }
  | {
      kind: "resize";
      id: string;
      handle: ResizeHandle;
      startX: number;
      startY: number;
      origX: number;
      origY: number;
      origW: number;
      origH: number;
    }
  | {
      kind: "marquee";
      startX: number;
      startY: number;
      curX: number;
      curY: number;
    }
  | {
      kind: "draw-shape";
      shape: BoardShapeKind;
      startX: number;
      startY: number;
      curX: number;
      curY: number;
    }
  | {
      kind: "draw-pen";
      points: Array<{ x: number; y: number }>;
    }
  | {
      kind: "draw-arrow";
      startX: number;
      startY: number;
      curX: number;
      curY: number;
    }
  | {
      kind: "crop-adjust";
      id: string;
      handle: ResizeHandle | "move";
      startX: number;
      startY: number;
      orig: BoardImageCrop;
    };

type PinchState = {
  dist: number;
  zoom: number;
  panX: number;
  panY: number;
  midX: number;
  midY: number;
};

function isNode(item: BoardItem): item is BoardNode {
  return isBoardNode(item);
}

function itemBounds(item: BoardItem): { x: number; y: number; w: number; h: number } | null {
  if (isBoardNode(item)) return { x: item.x, y: item.y, w: item.w, h: item.h };
  if (item.kind === "pen") return penBounds(item);
  return null;
}

function rectsIntersect(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function normalizeRect(x0: number, y0: number, x1: number, y1: number) {
  const x = Math.min(x0, x1);
  const y = Math.min(y0, y1);
  return { x, y, w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
}

const MIN_NODE_W = 40;
const MIN_NODE_H = 28;

function resizeByHandle(
  handle: ResizeHandle,
  ox: number,
  oy: number,
  ow: number,
  oh: number,
  dx: number,
  dy: number,
) {
  let x = ox;
  let y = oy;
  let w = ow;
  let h = oh;
  if (handle.includes("e")) w = ow + dx;
  if (handle.includes("s")) h = oh + dy;
  if (handle.includes("w")) {
    w = ow - dx;
    x = ox + dx;
  }
  if (handle.includes("n")) {
    h = oh - dy;
    y = oy + dy;
  }
  if (w < MIN_NODE_W) {
    if (handle.includes("w")) x = ox + ow - MIN_NODE_W;
    w = MIN_NODE_W;
  }
  if (h < MIN_NODE_H) {
    if (handle.includes("n")) y = oy + oh - MIN_NODE_H;
    h = MIN_NODE_H;
  }
  return { x, y, w, h };
}

const RESIZE_HANDLES: ResizeHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const CORNER_HANDLES: ResizeHandle[] = ["nw", "ne", "se", "sw"];

/** 画面上で読みやすいハンドル。親の scale(zoom) を transform で打ち消す */
const HANDLE_VISUAL_SCREEN_PX = 16;
const HANDLE_HIT_SCREEN_PX = 36;
const HANDLE_BORDER_SCREEN_PX = 2;

/** 画面上で小さいオブジェクトは四隅だけにして重なりを防ぐ */
function handlesForNode(zoom: number, nodeW: number, nodeH: number): ResizeHandle[] {
  const onScreen = Math.min(nodeW, nodeH) * Math.max(0.05, zoom);
  return onScreen < 80 ? CORNER_HANDLES : RESIZE_HANDLES;
}

function handleCursor(handle: ResizeHandle) {
  if (handle === "n" || handle === "s") return "ns-resize";
  if (handle === "e" || handle === "w") return "ew-resize";
  if (handle === "ne" || handle === "sw") return "nesw-resize";
  return "nwse-resize";
}

/**
 * レイアウトは親座標系で固定サイズのまま、scale(1/zoom) で画面サイズを一定に保つ。
 * ノードが極端に小さいときだけ、四隅に収まるよう控えめに縮める。
 */
function handleMetrics(zoom: number, nodeW = Number.POSITIVE_INFINITY, nodeH = Number.POSITIVE_INFINITY) {
  const z = Math.max(0.05, zoom);
  const onScreen = Math.min(nodeW * z, nodeH * z);
  // 四隅ハンドルが重ならない上限（短辺の約 0.9 倍まで）
  const fit = Number.isFinite(onScreen) ? onScreen * 0.9 : HANDLE_VISUAL_SCREEN_PX;
  const visualScreen = Math.min(HANDLE_VISUAL_SCREEN_PX, Math.max(10, fit));
  const hitScreen = Math.min(HANDLE_HIT_SCREEN_PX, Math.max(visualScreen + 12, Math.min(fit * 1.4, onScreen * 0.7 || HANDLE_HIT_SCREEN_PX)));
  return {
    layout: hitScreen,
    halfLayout: hitScreen / 2,
    visual: visualScreen,
    border: Math.min(HANDLE_BORDER_SCREEN_PX, visualScreen * 0.18),
    radius: Math.min(3, visualScreen * 0.2),
    invZoom: 1 / z,
  };
}

/** ヒット領域は中央に見た目の四角。transform でズーム打ち消し。 */
function handleStyle(handle: ResizeHandle, zoom: number, nodeW: number, nodeH: number): CSSProperties {
  const m = handleMetrics(zoom, nodeW, nodeH);
  const base: CSSProperties = {
    position: "absolute",
    width: m.layout,
    height: m.layout,
    padding: 0,
    margin: 0,
    border: "none",
    background: "transparent",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transform: `scale(${m.invZoom})`,
    transformOrigin: "center center",
    zIndex: 20,
    touchAction: "none",
  };
  if (handle.includes("n")) base.top = -m.halfLayout;
  if (handle.includes("s")) base.bottom = -m.halfLayout;
  if (handle.includes("w")) base.left = -m.halfLayout;
  if (handle.includes("e")) base.right = -m.halfLayout;
  if (handle === "n" || handle === "s") base.left = `calc(50% - ${m.halfLayout}px)`;
  if (handle === "e" || handle === "w") base.top = `calc(50% - ${m.halfLayout}px)`;
  return base;
}

function HandleKnob({
  zoom,
  nodeW = Number.POSITIVE_INFINITY,
  nodeH = Number.POSITIVE_INFINITY,
  color = SELECTION_YELLOW,
}: {
  zoom: number;
  nodeW?: number;
  nodeH?: number;
  color?: string;
}) {
  const m = handleMetrics(zoom, nodeW, nodeH);
  return (
    <span
      aria-hidden
      style={{
        width: m.visual,
        height: m.visual,
        borderRadius: m.radius,
        background: "#fff",
        border: `${m.border}px solid ${color}`,
        boxShadow: "0 1px 2px rgba(0,0,0,0.18)",
        pointerEvents: "none",
        flexShrink: 0,
      }}
    />
  );
}

function ShapeGeometry({
  shape,
  color,
  fill,
  w,
  h,
  dashed,
  /** カード内 % viewBox 向け。点線を細く一定幅で描く */
  hairline,
}: {
  shape: BoardShapeKind;
  color: string;
  fill?: string;
  w: number;
  h: number;
  dashed?: boolean;
  hairline?: boolean;
}) {
  const strokeDasharray = dashed ? (hairline ? "3 2.5" : "6 4") : undefined;
  const strokeWidth = hairline ? (dashed ? 0.9 : 1.25) : dashed ? 1.25 : 2.5;
  const nonScaling = hairline ? ("non-scaling-stroke" as const) : undefined;
  if (shape === "circle") {
    return (
      <ellipse
        cx={w / 2}
        cy={h / 2}
        rx={Math.max(1, Math.abs(w / 2) - 1)}
        ry={Math.max(1, Math.abs(h / 2) - 1)}
        fill={fill ?? "transparent"}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={strokeDasharray}
        vectorEffect={nonScaling}
      />
    );
  }
  if (shape === "triangle") {
    const points = `${w / 2},2 ${Math.max(2, w - 2)},${h - 2} 2,${h - 2}`;
    return (
      <polygon
        points={points}
        fill={fill ?? "transparent"}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={strokeDasharray}
        vectorEffect={nonScaling}
      />
    );
  }
  if (shape === "line") {
    return (
      <line
        x1={2}
        y1={h / 2}
        x2={Math.max(2, w - 2)}
        y2={h / 2}
        stroke={color}
        strokeWidth={strokeWidth + (hairline ? 0.2 : 0.5)}
        strokeDasharray={strokeDasharray}
        strokeLinecap="round"
        vectorEffect={nonScaling}
      />
    );
  }
  return (
    <rect
      x={1}
      y={1}
      width={Math.max(1, w - 2)}
      height={Math.max(1, h - 2)}
      rx={2}
      fill={fill ?? "transparent"}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeDasharray={strokeDasharray}
      vectorEffect={nonScaling}
    />
  );
}

function contentBounds(nodes: BoardNode[]): Bounds {
  if (nodes.length === 0) return { ...EMPTY_WORLD };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    minX = Math.min(minX, node.x);
    minY = Math.min(minY, node.y);
    maxX = Math.max(maxX, node.x + node.w);
    maxY = Math.max(maxY, node.y + node.h);
  }
  const pad = 40;
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

function clampZoom(zoom: number) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** 紙・写真が必ず画面に少し映るようにパンを制限 */
function clampPan(
  pan: { x: number; y: number },
  zoom: number,
  viewport: { w: number; h: number },
  bounds: Bounds,
): { x: number; y: number } {
  if (viewport.w <= 0 || viewport.h <= 0) return pan;
  const keep = Math.min(KEEP_VISIBLE_PX, viewport.w * 0.35, viewport.h * 0.35);

  // 画面座標でのコンテンツ矩形: world * zoom + pan
  // contentRight >= keep  →  pan.x >= keep - maxX * zoom
  // contentLeft  <= vw-keep → pan.x <= vw - keep - minX * zoom
  let minPanX = keep - bounds.maxX * zoom;
  let maxPanX = viewport.w - keep - bounds.minX * zoom;
  let minPanY = keep - bounds.maxY * zoom;
  let maxPanY = viewport.h - keep - bounds.minY * zoom;

  if (minPanX > maxPanX) {
    const centerX = (viewport.w - (bounds.minX + bounds.maxX) * zoom) / 2;
    minPanX = centerX;
    maxPanX = centerX;
  }
  if (minPanY > maxPanY) {
    const centerY = (viewport.h - (bounds.minY + bounds.maxY) * zoom) / 2;
    minPanY = centerY;
    maxPanY = centerY;
  }

  return {
    x: Math.min(maxPanX, Math.max(minPanX, pan.x)),
    y: Math.min(maxPanY, Math.max(minPanY, pan.y)),
  };
}

function pointerDistance(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function pointerMid(a: { x: number; y: number }, b: { x: number; y: number }) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function IssueWorkspaceCanvas({
  board,
  canEdit,
  uploading,
  onChange,
  onRequestPhoto,
  fullscreen = false,
  toolbarStart,
  storageKey,
}: Props) {
  const { tx, locale } = useI18n();
  const shellRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const textEditRef = useRef<HTMLDivElement | null>(null);
  const [workspaceInlineFormat, setWorkspaceInlineFormat] = useState({
    bold: false,
    italic: false,
    underline: false,
  });
  const [tool, setTool] = useState<Tool>("navigate");
  const [sheetColor, setSheetColor] = useState<SheetColor>("yellow");
  const [shapeKind, setShapeKind] = useState<BoardShapeKind>("rect");
  const [shapeColor, setShapeColor] = useState<string>(SHAPE_COLORS[0]!);
  const [shapePickerOpen, setShapePickerOpen] = useState(false);
  const [penColor, setPenColor] = useState("#1A1A1A");
  const [penEraser, setPenEraser] = useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedId = selectedIds[0] ?? null;
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  /** ロイロノート風：紙をタップで全画面編集 */
  const [openSheetId, setOpenSheetId] = useState<string | null>(() => {
    if (!storageKey || typeof window === "undefined") return null;
    try {
      const raw = window.sessionStorage.getItem(`moni:ws-open-sheet:${storageKey}`);
      return raw && raw.trim() ? raw.trim() : null;
    } catch {
      return null;
    }
  });
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [cropImageId, setCropImageId] = useState<string | null>(null);
  /** 切り取りドラッグ中の仮枠（毎フレーム board を書き換えない） */
  const [cropDraft, setCropDraft] = useState<BoardImageCrop | null>(null);
  const [handlesVisible, setHandlesVisible] = useState(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressFiredRef = useRef(false);
  const lastNodeTap = useRef<{ id: string; t: number; x: number; y: number } | null>(null);
  const cropDraftRef = useRef<BoardImageCrop | null>(null);
  const [pan, setPan] = useState({ x: 24, y: 24 });
  const [zoom, setZoom] = useState(1);
  const reduceMotion = useReducedMotion();
  const viewMotionRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (viewMotionRef.current !== null) cancelAnimationFrame(viewMotionRef.current);
    },
    [],
  );
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const boardRef = useRef(board);
  boardRef.current = board;
  const [viewport, setViewport] = useState({ w: 1, h: 1 });
  const dragRef = useRef<DragState | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<PinchState | null>(null);
  const [dragTick, setDragTick] = useState(0);
  const historyRef = useRef<{ past: IssueWorkspaceBoard[]; future: IssueWorkspaceBoard[] }>({
    past: [],
    future: [],
  });
  const skipHistoryRef = useRef(false);
  const [historyTick, setHistoryTick] = useState(0);
  void historyTick;
  const toolbarMounted = useSyncExternalStore(subscribeNever, () => true, () => false);
  const toolbarHidden = openSheetId !== null;
  const insertToolbarHidden = Boolean(cropImageId) || Boolean(editingTextId);

  function setSelectedId(id: string | null) {
    setSelectedIds(id ? [id] : []);
    if (!id) setHandlesVisible(false);
  }

  function resetScrollParents() {
    let node: HTMLElement | null = shellRef.current;
    while (node) {
      if (node.scrollTop || node.scrollLeft) {
        node.scrollTop = 0;
        node.scrollLeft = 0;
      }
      node = node.parentElement;
    }
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
  }

  const nodes = useMemo(() => board.items.filter(isNode), [board.items]);
  const arrows = useMemo(
    () => board.items.filter((item): item is BoardArrow => item.kind === "arrow"),
    [board.items],
  );
  const nodeMap = useMemo(() => {
    const map = new Map<string, BoardNode>();
    for (const node of nodes) map.set(node.id, node);
    return map;
  }, [nodes]);
  const bounds = useMemo(() => contentBounds(nodes), [nodes]);
  const sortedNodes = useMemo(() => [...nodes].sort((a, b) => a.z - b.z), [nodes]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setViewport({ w: rect.width, h: rect.height });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // iOS 長押しの「コピー / Google で検索」・青ハンドル選択を抑止
  useEffect(() => {
    const editableSelector = "textarea, input, [contenteditable='true']";
    const isEditableTarget = (node: Node | null) => {
      const el =
        node && node.nodeType === Node.ELEMENT_NODE
          ? (node as Element)
          : node?.parentElement ?? null;
      return Boolean(el?.closest(editableSelector));
    };
    const inBoardChrome = (node: Node | null) => {
      const el =
        node && node.nodeType === Node.ELEMENT_NODE
          ? (node as Element)
          : node?.parentElement ?? null;
      return Boolean(
        el?.closest(
          "[data-board-shell], [data-board-ui], #issue-workspace-canvas-surface, [data-sheet-card]",
        ),
      );
    };
    const shouldBlock = (node: Node | null) => {
      if (isEditableTarget(node)) return false;
      return fullscreen || inBoardChrome(node);
    };
    const block = (event: Event) => {
      if (!shouldBlock(event.target as Node | null)) return;
      event.preventDefault();
    };
    const clearNativeSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
      if (isEditableTarget(sel.anchorNode) || isEditableTarget(sel.focusNode)) return;
      if (!fullscreen && !inBoardChrome(sel.anchorNode) && !inBoardChrome(sel.focusNode)) return;
      sel.removeAllRanges();
    };

    document.addEventListener("selectstart", block, true);
    document.addEventListener("dragstart", block, true);
    document.addEventListener("contextmenu", block, true);
    document.addEventListener("selectionchange", clearNativeSelection);
    // フルスクリーン時はページ全体の長押しコールアウトも止める
    const html = document.documentElement;
    if (fullscreen) html.classList.add("moni-board-no-native-select");

    return () => {
      document.removeEventListener("selectstart", block, true);
      document.removeEventListener("dragstart", block, true);
      document.removeEventListener("contextmenu", block, true);
      document.removeEventListener("selectionchange", clearNativeSelection);
      if (fullscreen) html.classList.remove("moni-board-no-native-select");
    };
  }, [fullscreen]);

  // カード編集中のシートを記憶（他サイト／他画面から戻ったとき復元）
  useEffect(() => {
    if (!storageKey || typeof window === "undefined") return;
    try {
      const key = `moni:ws-open-sheet:${storageKey}`;
      if (openSheetId) window.sessionStorage.setItem(key, openSheetId);
      else window.sessionStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }, [openSheetId, storageKey]);

  // 記憶したシートがボードから消えていたらクリア
  // ※ボード未ロード（items 空）の瞬間に消すと、復帰時にカード編集が復元できない
  useEffect(() => {
    if (!openSheetId) return;
    if (board.items.length === 0) return;
    const exists = board.items.some((item) => item.kind === "sheet" && item.id === openSheetId);
    if (!exists) setOpenSheetId(null);
  }, [board.items, openSheetId]);

  // 他サイトから戻ったとき・ボードが後から載ったときにカード編集を再開
  useEffect(() => {
    if (!storageKey || typeof window === "undefined") return;
    const key = `moni:ws-open-sheet:${storageKey}`;
    const restore = () => {
      if (openSheetId) return;
      try {
        const raw = window.sessionStorage.getItem(key)?.trim();
        if (!raw) return;
        if (!boardRef.current.items.some((item) => item.kind === "sheet" && item.id === raw)) return;
        setOpenSheetId(raw);
      } catch {
        /* ignore */
      }
    };
    restore();
    const onShow = () => {
      if (document.visibilityState === "visible") restore();
    };
    window.addEventListener("pageshow", restore);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      window.removeEventListener("pageshow", restore);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [storageKey, openSheetId, board.items]);

  // キーボード閉じたあと操作バーが画面外に残らないようスクロールを戻す
  useEffect(() => {
    if (openSheetId) return;
    resetScrollParents();
    const timer = window.setTimeout(resetScrollParents, 120);
    return () => window.clearTimeout(timer);
  }, [openSheetId]);

  useEffect(() => {
    if (!openSheetId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenSheetId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [openSheetId]);

  const viewPan = useMemo(
    () => clampPan(pan, zoom, viewport, bounds),
    [pan, zoom, viewport, bounds],
  );

  function selectTool(next: Tool) {
    setTool(next);
    if (next !== "arrow") setConnectFromId(null);
    if (next !== "shape") setShapePickerOpen(false);
    if (next === "select" || next === "text" || next === "shape" || next === "pen" || next === "sheet" || next === "arrow") {
      setHandlesVisible(false);
    }
    // 挿入後に navigate へ戻ったときだけプラスメニューを閉じる
    if (next === "navigate" || next === "select" || next === "pen") {
      setPlusMenuOpen(false);
    }
    if (next !== "pen") setPenEraser(false);
  }

  const pens = useMemo(
    () => board.items.filter((item): item is BoardPen => item.kind === "pen"),
    [board.items],
  );
  const cropImage = useMemo(() => {
    if (!cropImageId) return null;
    const item = board.items.find((entry) => entry.id === cropImageId);
    return item?.kind === "image" ? item : null;
  }, [board.items, cropImageId]);
  const marqueePreview = dragRef.current?.kind === "marquee" ? dragRef.current : null;
  const drawShapePreview = dragRef.current?.kind === "draw-shape" ? dragRef.current : null;
  const drawPenPreview = dragRef.current?.kind === "draw-pen" ? dragRef.current : null;
  const drawArrowPreview = dragRef.current?.kind === "draw-arrow" ? dragRef.current : null;
  void dragTick;

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  function commit(items: BoardItem[]) {
    if (!skipHistoryRef.current) {
      historyRef.current.past.push({
        v: 1,
        items: boardRef.current.items.map((item) => ({ ...item })) as BoardItem[],
      });
      if (historyRef.current.past.length > 60) historyRef.current.past.shift();
      historyRef.current.future = [];
      setHistoryTick((n) => n + 1);
    }
    onChangeRef.current({ v: 1, items });
  }

  function undoBoard() {
    const prev = historyRef.current.past.pop();
    if (!prev) return;
    historyRef.current.future.push({
      v: 1,
      items: boardRef.current.items.map((item) => ({ ...item })) as BoardItem[],
    });
    skipHistoryRef.current = true;
    onChangeRef.current(prev);
    skipHistoryRef.current = false;
    setHistoryTick((n) => n + 1);
    setSelectedIds([]);
    setHandlesVisible(false);
    setCropImageId(null);
    setCropDraft(null);
    cropDraftRef.current = null;
  }

  function redoBoard() {
    const next = historyRef.current.future.pop();
    if (!next) return;
    historyRef.current.past.push({
      v: 1,
      items: boardRef.current.items.map((item) => ({ ...item })) as BoardItem[],
    });
    skipHistoryRef.current = true;
    onChangeRef.current(next);
    skipHistoryRef.current = false;
    setHistoryTick((n) => n + 1);
    setSelectedIds([]);
    setHandlesVisible(false);
    setCropImageId(null);
    setCropDraft(null);
    cropDraftRef.current = null;
  }

  function updateItem(id: string, patch: Partial<BoardItem>) {
    commit(
      boardRef.current.items.map((item) => (item.id === id ? ({ ...item, ...patch } as BoardItem) : item)),
    );
  }

  /** 切り取り確定：見える領域の形に枠を合わせ、crop を合成する */
  function commitImageCrop(imageId: string, draft: BoardImageCrop) {
    const image = boardRef.current.items.find((item): item is BoardImage => item.kind === "image" && item.id === imageId);
    if (!image) {
      setCropImageId(null);
      setCropDraft(null);
      cropDraftRef.current = null;
      return;
    }
    const prev = image.crop ?? FULL_CROP;
    const nextCrop: BoardImageCrop = {
      x: prev.x + draft.x * prev.w,
      y: prev.y + draft.y * prev.h,
      w: Math.min(prev.w, Math.max(0.08, draft.w * prev.w)),
      h: Math.min(prev.h, Math.max(0.08, draft.h * prev.h)),
    };
    updateItem(imageId, {
      crop: nextCrop,
      x: image.x + image.w * draft.x,
      y: image.y + image.h * draft.y,
      w: Math.max(16, image.w * draft.w),
      h: Math.max(16, image.h * draft.h),
    });
    setCropImageId(null);
    setCropDraft(null);
    cropDraftRef.current = null;
    setHandlesVisible(false);
  }

  const canUndo = historyRef.current.past.length > 0;
  const canRedo = historyRef.current.future.length > 0;

  function applyView(nextZoom: number, nextPan: { x: number; y: number }) {
    const z = clampZoom(nextZoom);
    setZoom(z);
    setPan(clampPan(nextPan, z, viewport, bounds));
  }

  function stopViewMotion() {
    if (viewMotionRef.current === null) return;
    cancelAnimationFrame(viewMotionRef.current);
    viewMotionRef.current = null;
  }

  /** なめらかに寄せる。触られたら、その場で止める */
  function glideTo(nextZoom: number, nextPan: { x: number; y: number }) {
    stopViewMotion();
    const z = clampZoom(nextZoom);
    const target = clampPan(nextPan, z, viewport, bounds);
    if (reduceMotion) {
      setZoom(z);
      setPan(target);
      return;
    }
    const from = { zoom, x: viewPan.x, y: viewPan.y };
    let startedAt: number | null = null;
    const step = (now: number) => {
      startedAt ??= now;
      const t = Math.min(1, (now - startedAt) / 420);
      const eased = 1 - Math.pow(1 - t, 4);
      setZoom(from.zoom + (z - from.zoom) * eased);
      setPan({ x: from.x + (target.x - from.x) * eased, y: from.y + (target.y - from.y) * eased });
      viewMotionRef.current = t < 1 ? requestAnimationFrame(step) : null;
    };
    viewMotionRef.current = requestAnimationFrame(step);
  }

  /** 置いたものが全部見える大きさと位置にする */
  function showAll() {
    const boxes = board.items.map(itemBounds).filter((box): box is NonNullable<typeof box> => box !== null);
    if (boxes.length === 0) return;
    const minX = Math.min(...boxes.map((box) => box.x));
    const minY = Math.min(...boxes.map((box) => box.y));
    const maxX = Math.max(...boxes.map((box) => box.x + box.w));
    const maxY = Math.max(...boxes.map((box) => box.y + box.h));
    // 上のボタンと下の操作バーに隠れない範囲に収める
    const top = 84;
    const bottom = 128;
    const side = 24;
    const roomW = Math.max(1, viewport.w - side * 2);
    const roomH = Math.max(1, viewport.h - top - bottom);
    const z = clampZoom(Math.min(1, roomW / Math.max(1, maxX - minX), roomH / Math.max(1, maxY - minY)));
    glideTo(z, {
      x: side + (roomW - (maxX - minX) * z) / 2 - minX * z,
      y: top + (roomH - (maxY - minY) * z) / 2 - minY * z,
    });
  }

  function clientToWorld(clientX: number, clientY: number) {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - viewPan.x) / zoom,
      y: (clientY - rect.top - viewPan.y) / zoom,
    };
  }

  function pickSheetColor(color: SheetColor) {
    if (!canEdit) return;
    setSheetColor(color);
    selectTool("sheet");
  }

  function placeSheetAt(worldX: number, worldY: number) {
    if (!canEdit) return;
    const sheet: BoardSheet = {
      id: newBoardId("sheet"),
      kind: "sheet",
      x: worldX - DEFAULT_SHEET_W / 2,
      y: worldY - DEFAULT_SHEET_H / 2,
      w: DEFAULT_SHEET_W,
      h: DEFAULT_SHEET_H,
      color: sheetColor,
      text: "",
      z: nextZ(board.items),
      ...defaultSheetTextStyle(),
    };
    commit([...board.items, sheet]);
    setSelectedId(sheet.id);
    selectTool("navigate");
  }

  const openSheet = useMemo(() => {
    if (!openSheetId) return null;
    const item = board.items.find((entry) => entry.id === openSheetId);
    return item?.kind === "sheet" ? item : null;
  }, [board.items, openSheetId]);

  function patchOpenSheet(patch: Partial<BoardSheet>) {
    if (!openSheet || !canEdit) return;
    updateItem(openSheet.id, patch);
  }

  function closeOpenSheet() {
    setOpenSheetId(null);
    window.setTimeout(resetScrollParents, 50);
  }

  function deleteSelected() {
    if (!canEdit || selectedIds.length === 0) return;
    const drop = new Set(selectedIds);
    commit(
      board.items.filter((item) => {
        if (drop.has(item.id)) return false;
        if (
          item.kind === "arrow" &&
          ((item.fromId && drop.has(item.fromId)) || (item.toId && drop.has(item.toId)))
        ) {
          return false;
        }
        return true;
      }),
    );
    setSelectedIds([]);
    setHandlesVisible(false);
    setCropImageId(null);
  }

  function bringToFront(id: string) {
    updateItem(id, { z: nextZ(board.items) } as Partial<BoardItem>);
  }

  function beginPinch() {
    const pts = [...pointersRef.current.values()];
    if (pts.length < 2) return;
    const mid = pointerMid(pts[0], pts[1]);
    const rect = rootRef.current?.getBoundingClientRect();
    pinchRef.current = {
      dist: Math.max(1, pointerDistance(pts[0], pts[1])),
      zoom,
      panX: viewPan.x,
      panY: viewPan.y,
      midX: mid.x - (rect?.left ?? 0),
      midY: mid.y - (rect?.top ?? 0),
    };
    dragRef.current = null;
  }

  function updatePinch() {
    const pinch = pinchRef.current;
    const pts = [...pointersRef.current.values()];
    if (!pinch || pts.length < 2) return;
    const dist = Math.max(1, pointerDistance(pts[0], pts[1]));
    const mid = pointerMid(pts[0], pts[1]);
    const rect = rootRef.current?.getBoundingClientRect();
    const midX = mid.x - (rect?.left ?? 0);
    const midY = mid.y - (rect?.top ?? 0);
    const nextZoom = clampZoom(pinch.zoom * (dist / pinch.dist));
    // ピンチ中心を基準にズーム
    const worldX = (pinch.midX - pinch.panX) / pinch.zoom;
    const worldY = (pinch.midY - pinch.panY) / pinch.zoom;
    const nextPan = {
      x: midX - worldX * nextZoom,
      y: midY - worldY * nextZoom,
    };
    applyView(nextZoom, nextPan);
  }

  function onCanvasPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest("[data-board-ui]")) return;

    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);

    if (pointersRef.current.size >= 2) {
      beginPinch();
      return;
    }

    if (target.closest("[data-board-node]")) return;

    const world = clientToWorld(event.clientX, event.clientY);

    // 切り取り中に写真以外をタップ → 確定（枠を切り取り形に合わせる）
    if (cropImageId) {
      commitImageCrop(cropImageId, cropDraftRef.current ?? FULL_CROP);
      return;
    }

    // プラス展開中（ツール未選択）にキャンバスをタップ → 最初の挿入バーに戻す
    if (plusMenuOpen) {
      setPlusMenuOpen(false);
      if (tool === "navigate" || tool === "select") {
        selectTool("navigate");
        setSelectedId(null);
        setEditingTextId(null);
        return;
      }
      // カード/テキスト/図形ツール選択済みなら配置処理へ続く
    }

    if (canEdit && tool === "text") {
      const box: BoardTextBox = {
        id: newBoardId("text"),
        kind: "text",
        x: world.x - 80,
        y: world.y - 20,
        w: 160,
        h: 48,
        text: "",
        fontSize: 18,
        textColor: "#1A1A1A",
        align: "left",
        z: nextZ(board.items),
      };
      commit([...board.items, box]);
      setSelectedIds([box.id]);
      beginWorkspaceTextEdit(box.id);
      setHandlesVisible(false);
      selectTool("navigate");
      return;
    }

    if (canEdit && tool === "sheet") {
      placeSheetAt(world.x, world.y);
      return;
    }

    if (canEdit && tool === "shape") {
      dragRef.current = {
        kind: "draw-shape",
        shape: shapeKind,
        startX: world.x,
        startY: world.y,
        curX: world.x,
        curY: world.y,
      };
      setDragTick((n) => n + 1);
      return;
    }

    if (canEdit && tool === "arrow") {
      setConnectFromId(null);
      dragRef.current = {
        kind: "draw-arrow",
        startX: world.x,
        startY: world.y,
        curX: world.x,
        curY: world.y,
      };
      setDragTick((n) => n + 1);
      return;
    }

    if (canEdit && tool === "pen") {
      dragRef.current = { kind: "draw-pen", points: [world] };
      setDragTick((n) => n + 1);
      return;
    }

    if (tool === "select") {
      dragRef.current = {
        kind: "marquee",
        startX: world.x,
        startY: world.y,
        curX: world.x,
        curY: world.y,
      };
      setDragTick((n) => n + 1);
      return;
    }

    setSelectedId(null);
    setEditingTextId(null);
    if (tool === "arrow") setConnectFromId(null);
    dragRef.current = {
      kind: "pan",
      startX: event.clientX,
      startY: event.clientY,
      panX: viewPan.x,
      panY: viewPan.y,
    };
  }

  function onNodePointerDown(event: ReactPointerEvent<HTMLDivElement>, node: BoardNode) {
    if (event.button !== 0) return;
    event.stopPropagation();

    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);

    if (pointersRef.current.size >= 2) {
      beginPinch();
      return;
    }

    if (!canEdit) {
      setSelectedId(node.id);
      return;
    }

    if (tool === "arrow" && (node.kind === "sheet" || node.kind === "image")) {
      if (!connectFromId) {
        setConnectFromId(node.id);
        setSelectedId(node.id);
        return;
      }
      if (connectFromId === node.id) {
        setConnectFromId(null);
        return;
      }
      const exists = arrows.some(
        (arrow) =>
          (arrow.fromId === connectFromId && arrow.toId === node.id) ||
          (arrow.fromId === node.id && arrow.toId === connectFromId),
      );
      if (!exists) {
        const arrow: BoardArrow = {
          id: newBoardId("arrow"),
          kind: "arrow",
          fromId: connectFromId,
          toId: node.id,
          color: "#52525B",
          z: 0,
        };
        commit([...board.items, arrow]);
      }
      setConnectFromId(null);
      setSelectedId(node.id);
      selectTool("navigate");
      return;
    }

    if (tool === "sheet" || tool === "text" || tool === "shape" || tool === "pen" || tool === "select") {
      selectTool("navigate");
    }
    setPlusMenuOpen(false);

    const inGroup = selectedIds.includes(node.id) && selectedIds.length > 1;
    const ids = inGroup ? selectedIds : [node.id];
    if (!inGroup) setSelectedIds([node.id]);
    bringToFront(node.id);

    longPressFiredRef.current = false;
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    longPressTimer.current = setTimeout(() => {
      longPressFiredRef.current = true;
      setHandlesVisible(true);
      if (node.kind === "image") setCropImageId(null);
    }, 420);

    const origins: Record<string, { x: number; y: number }> = {};
    const penOrigins: Record<string, Array<{ x: number; y: number }>> = {};
    for (const id of ids) {
      const n = nodeMap.get(id);
      if (n) origins[id] = { x: n.x, y: n.y };
      const pen = board.items.find((item): item is BoardPen => item.kind === "pen" && item.id === id);
      if (pen) penOrigins[id] = pen.points.map((pt) => ({ ...pt }));
    }
    dragRef.current = {
      kind: "move",
      id: node.id,
      ids,
      startX: event.clientX,
      startY: event.clientY,
      origins,
      penOrigins,
      moved: false,
    };
  }

  function onResizePointerDown(
    event: ReactPointerEvent<HTMLButtonElement>,
    node: BoardNode,
    handle: ResizeHandle = "se",
  ) {
    if (!canEdit || event.button !== 0) return;
    event.stopPropagation();
    setSelectedId(node.id);
    setHandlesVisible(true);
    dragRef.current = {
      kind: "resize",
      id: node.id,
      handle,
      startX: event.clientX,
      startY: event.clientY,
      origX: node.x,
      origY: node.y,
      origW: node.w,
      origH: node.h,
    };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  /** 切り取り枠ドラッグは window 監視（再描画で capture が切れても追従） */
  function beginCropAdjust(
    event: ReactPointerEvent<HTMLElement>,
    id: string,
    handle: ResizeHandle | "move",
    orig: BoardImageCrop,
  ) {
    if (!canEdit || event.button !== 0) return;
    event.stopPropagation();
    event.preventDefault();
    const startX = event.clientX;
    const startY = event.clientY;
    const pointerId = event.pointerId;
    dragRef.current = {
      kind: "crop-adjust",
      id,
      handle,
      startX,
      startY,
      orig: { ...orig },
    };
    cropDraftRef.current = { ...orig };
    setCropDraft({ ...orig });

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const image = boardRef.current.items.find(
        (item): item is BoardImage => item.kind === "image" && item.id === id,
      );
      if (!image) return;
      const z = zoomRef.current;
      const dx = (ev.clientX - startX) / z / Math.max(1, image.w);
      const dy = (ev.clientY - startY) / z / Math.max(1, image.h);
      const min = 0.08;
      let { x, y, w, h } = orig;
      if (handle === "move") {
        x = Math.min(1 - orig.w, Math.max(0, orig.x + dx));
        y = Math.min(1 - orig.h, Math.max(0, orig.y + dy));
        w = orig.w;
        h = orig.h;
      } else {
        w = orig.w;
        h = orig.h;
        x = orig.x;
        y = orig.y;
        if (handle.includes("e")) w = orig.w + dx;
        if (handle.includes("s")) h = orig.h + dy;
        if (handle.includes("w")) {
          w = orig.w - dx;
          x = orig.x + dx;
        }
        if (handle.includes("n")) {
          h = orig.h - dy;
          y = orig.y + dy;
        }
        if (w < min) {
          if (handle.includes("w")) x = orig.x + orig.w - min;
          w = min;
        }
        if (h < min) {
          if (handle.includes("n")) y = orig.y + orig.h - min;
          h = min;
        }
        x = Math.min(1 - min, Math.max(0, x));
        y = Math.min(1 - min, Math.max(0, y));
        w = Math.min(1 - x, Math.max(min, w));
        h = Math.min(1 - y, Math.max(min, h));
      }
      const next = { x, y, w, h };
      cropDraftRef.current = next;
      setCropDraft(next);
    };

    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const finalCrop = cropDraftRef.current ?? orig;
      dragRef.current = null;
      // 切り取り確定は枠を閉じるとき（途中の update が親 state と競合しないように）
      setCropDraft(finalCrop);
      cropDraftRef.current = finalCrop;
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointersRef.current.has(event.pointerId)) {
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    if (pinchRef.current && pointersRef.current.size >= 2) {
      updatePinch();
      return;
    }

    const drag = dragRef.current;
    if (!drag) return;
    if (drag.kind === "pan") {
      applyView(zoom, {
        x: drag.panX + (event.clientX - drag.startX),
        y: drag.panY + (event.clientY - drag.startY),
      });
      return;
    }

    if (drag.kind === "marquee" || drag.kind === "draw-shape" || drag.kind === "draw-arrow") {
      const world = clientToWorld(event.clientX, event.clientY);
      drag.curX = world.x;
      drag.curY = world.y;
      setDragTick((n) => n + 1);
      return;
    }

    if (drag.kind === "crop-adjust") {
      const image = board.items.find((item): item is BoardImage => item.kind === "image" && item.id === drag.id);
      if (!image) return;
      const dx = (event.clientX - drag.startX) / zoom / Math.max(1, image.w);
      const dy = (event.clientY - drag.startY) / zoom / Math.max(1, image.h);
      const min = 0.08;
      let { x, y, w, h } = drag.orig;
      const handle = drag.handle;
      if (handle === "move") {
        x = drag.orig.x + dx;
        y = drag.orig.y + dy;
        x = Math.min(1 - w, Math.max(0, x));
        y = Math.min(1 - h, Math.max(0, y));
      } else {
        if (handle.includes("e")) w = drag.orig.w + dx;
        if (handle.includes("s")) h = drag.orig.h + dy;
        if (handle.includes("w")) {
          w = drag.orig.w - dx;
          x = drag.orig.x + dx;
        }
        if (handle.includes("n")) {
          h = drag.orig.h - dy;
          y = drag.orig.y + dy;
        }
        if (w < min) {
          if (handle.includes("w")) x = drag.orig.x + drag.orig.w - min;
          w = min;
        }
        if (h < min) {
          if (handle.includes("n")) y = drag.orig.y + drag.orig.h - min;
          h = min;
        }
        x = Math.min(1 - min, Math.max(0, x));
        y = Math.min(1 - min, Math.max(0, y));
        w = Math.min(1 - x, Math.max(min, w));
        h = Math.min(1 - y, Math.max(min, h));
      }
      const next = { x, y, w, h };
      cropDraftRef.current = next;
      setCropDraft(next);
      setDragTick((n) => n + 1);
      return;
    }

    if (drag.kind === "draw-pen") {
      const world = clientToWorld(event.clientX, event.clientY);
      const last = drag.points[drag.points.length - 1];
      if (!last || Math.hypot(world.x - last.x, world.y - last.y) >= 1.5 / zoom) {
        drag.points.push(world);
        setDragTick((n) => n + 1);
      }
      return;
    }

    const dx = (event.clientX - drag.startX) / zoom;
    const dy = (event.clientY - drag.startY) / zoom;
    if (drag.kind === "move") {
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        drag.moved = true;
        if (longPressTimer.current) {
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }
      }
      const idSet = new Set(drag.ids);
      commit(
        board.items.map((item) => {
          if (item.kind === "pen" && idSet.has(item.id)) {
            const pts = drag.penOrigins[item.id];
            if (!pts) return item;
            return {
              ...item,
              points: pts.map((pt) => ({ x: pt.x + dx, y: pt.y + dy })),
            };
          }
          if (!isNode(item) || !idSet.has(item.id)) return item;
          const origin = drag.origins[item.id];
          if (!origin) return item;
          return { ...item, x: origin.x + dx, y: origin.y + dy };
        }),
      );
      setDragTick((n) => n + 1);
      return;
    }
    if (drag.kind === "resize") {
      const next = resizeByHandle(drag.handle, drag.origX, drag.origY, drag.origW, drag.origH, dx, dy);
      commit(
        board.items.map((item) =>
          item.id === drag.id && isNode(item) ? { ...item, ...next } : item,
        ),
      );
      setDragTick((n) => n + 1);
    }
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    pointersRef.current.delete(event.pointerId);
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (pointersRef.current.size === 1) {
      dragRef.current = null;
      return;
    }

    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;

    if (drag.kind === "marquee") {
      const rect = normalizeRect(drag.startX, drag.startY, drag.curX, drag.curY);
      if (rect.w < 4 && rect.h < 4) {
        setSelectedId(null);
        setDragTick((n) => n + 1);
        return;
      }
      const hits: string[] = [];
      for (const item of board.items) {
        const b = itemBounds(item);
        if (b && rectsIntersect(rect, b)) hits.push(item.id);
      }
      setSelectedIds(hits);
      setHandlesVisible(hits.length > 0);
      setDragTick((n) => n + 1);
      return;
    }

    if (drag.kind === "draw-shape") {
      const rect = normalizeRect(drag.startX, drag.startY, drag.curX, drag.curY);
      const tap = rect.w < 8 && rect.h < 8;
      const shape: BoardShape = {
        id: newBoardId("shape"),
        kind: "shape",
        shape: drag.shape,
        x: tap ? drag.startX - 40 : rect.x,
        y: tap ? drag.startY - 40 : rect.y,
        w: tap ? 80 : Math.max(16, rect.w),
        h: tap ? 80 : Math.max(16, rect.h),
        color: shapeColor,
        z: nextZ(board.items),
      };
      commit([...board.items, shape]);
      setSelectedIds([shape.id]);
      setHandlesVisible(true);
      selectTool("navigate");
      setDragTick((n) => n + 1);
      return;
    }

    if (drag.kind === "draw-pen") {
      if (drag.points.length >= 2) {
        if (penEraser) {
          const thresh = 14 / Math.max(0.4, zoom);
          commit(
            boardRef.current.items.filter((item) => {
              if (item.kind !== "pen") return true;
              return !strokesNear(item.points, drag.points, thresh);
            }),
          );
        } else {
          const stroke: BoardPen = {
            id: newBoardId("pen"),
            kind: "pen",
            points: drag.points,
            color: penColor,
            width: 3,
            z: nextZ(board.items),
          };
          // 描いた直後に選択しない（黄色フラッシュ防止）
          commit([...board.items, stroke]);
        }
      }
      setDragTick((n) => n + 1);
      return;
    }

    if (drag.kind === "draw-arrow") {
      const len = Math.hypot(drag.curX - drag.startX, drag.curY - drag.startY);
      if (len >= 12) {
        const arrow: BoardArrow = {
          id: newBoardId("arrow"),
          kind: "arrow",
          x1: drag.startX,
          y1: drag.startY,
          x2: drag.curX,
          y2: drag.curY,
          color: "#52525B",
          z: nextZ(board.items),
        };
        commit([...board.items, arrow]);
        selectTool("navigate");
      }
      setDragTick((n) => n + 1);
      return;
    }

    if (drag.kind === "crop-adjust") {
      // 確定は切り取りモード終了時。ここでは draft のみ
      const finalCrop = cropDraftRef.current ?? drag.orig;
      cropDraftRef.current = finalCrop;
      setCropDraft(finalCrop);
      setDragTick((n) => n + 1);
      return;
    }

    // ドラッグせずタップしたら紙を全画面で開く（矢印接続中は除く）
    if (drag.kind !== "move" || drag.moved) return;
    if (tool === "arrow") return;
    const node = nodeMap.get(drag.id);
    if (!node) return;

    // 長押しでハンドルを出したあとは、指を離しても編集可能のまま
    if (longPressFiredRef.current) {
      setSelectedIds([node.id]);
      setHandlesVisible(true);
      longPressFiredRef.current = false;
      return;
    }

    // モバイル向けダブルタップ検出（onDoubleClick が飛ばない端末対策）
    const now = Date.now();
    const prev = lastNodeTap.current;
    const isDouble =
      prev &&
      prev.id === node.id &&
      now - prev.t < 380 &&
      Math.hypot(event.clientX - prev.x, event.clientY - prev.y) < 28;
    lastNodeTap.current = { id: node.id, t: now, x: event.clientX, y: event.clientY };

    if (isDouble) {
      if (node.kind === "text") {
        // ダブルタップ：文字入力
        setSelectedIds([node.id]);
        setHandlesVisible(false);
        beginWorkspaceTextEdit(node.id);
        return;
      }
      // その他：ダブルタップで大きさ調整ハンドル
      setSelectedIds([node.id]);
      setHandlesVisible(true);
      return;
    }

    if (node.kind === "sheet") {
      setOpenSheetId(node.id);
      return;
    }
    if (node.kind === "text") {
      // ワンタップ：黄色選択のみ。大きさ調整は長押し
      setSelectedIds([node.id]);
      setHandlesVisible(false);
      setEditingTextId(null);
      return;
    }
    // 画像・図形：ワンタップは選択のみ。ハンドルは長押し / ダブルタップ
    setSelectedIds([node.id]);
    setHandlesVisible(false);
  }

  function onWheel(event: React.WheelEvent<HTMLDivElement>) {
    // トラックパッドのピンチは ctrlKey 付き wheel として来る
    if (!(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const midX = event.clientX - rect.left;
    const midY = event.clientY - rect.top;
    const factor = event.deltaY > 0 ? 0.92 : 1.08;
    const nextZoom = clampZoom(zoom * factor);
    const worldX = (midX - viewPan.x) / zoom;
    const worldY = (midY - viewPan.y) / zoom;
    applyView(nextZoom, {
      x: midX - worldX * nextZoom,
      y: midY - worldY * nextZoom,
    });
  }

  const selectedImage =
    selectedIds.length === 1 ? board.items.find((item): item is BoardImage => item.kind === "image" && item.id === selectedId) : null;
  const editingTextBox = editingTextId
    ? board.items.find((item): item is BoardTextBox => item.kind === "text" && item.id === editingTextId) ?? null
    : null;
  // 写真選択中は切り取りバーを出す（ハンドル表示前でも）
  const showInsertBar = !insertToolbarHidden && !selectedImage;
  // プラス展開：カード / テキスト / 図形 / 矢印（写真はトップバー）
  const selectedNode = selectedIds.length === 1 ? nodeMap.get(selectedIds[0]!) : undefined;
  /** 道具を選んだあと、次に何をすればいいか */
  const toolHint =
    tool === "sheet" || tool === "text" || tool === "shape"
      ? tx("置きたい場所をタップ", "Tap to place")
      : tool === "arrow"
        ? connectFromId
          ? tx("つなぐ先をタップ", "Tap where it points to")
          : tx("つなぎたいカードか写真をタップ", "Tap a card or photo to connect")
        : tool === "select" && selectedIds.length === 0
          ? tx("なぞって、まとめて選ぶ", "Drag to select several")
          : tool === "pen"
            ? penEraser
              ? tx("消したい線をなぞる", "Rub over a line to erase it")
              : tx("指で書く", "Draw with your finger")
            : tool === "navigate" && !plusMenuOpen && !handlesVisible && selectedNode?.kind === "sheet"
              ? tx("カードをタップすると、中に書ける", "Tap the card to write in it")
              : null;
  const insertFanOpen = plusMenuOpen || tool === "sheet" || tool === "text" || tool === "shape" || tool === "arrow";

  const keyboard = useVisualKeyboard();
  const workspaceKeyboardOpenRef = useRef(keyboard.open);
  workspaceKeyboardOpenRef.current = keyboard.open;
  /** 編集中は書式バーを出す。キーボード閉じで編集終了したとき一緒に消える。 */
  const showWorkspaceFormatBar = Boolean(
    editingTextBox && canEdit && !toolbarHidden && toolbarMounted,
  );

  const editingTextIdRef = useRef<string | null>(null);
  editingTextIdRef.current = editingTextId;

  function beginWorkspaceTextEdit(id: string) {
    setEditingTextId(id);
  }

  function keepWorkspaceTextFocus() {
    const el = textEditRef.current;
    if (!el) return;
    // 既にフォーカス中の focus() は iOS でキーボードが一瞬消える
    if (document.activeElement === el) return;
    el.focus({ preventScroll: true });
  }

  const workspaceSavedRangeRef = useRef<Range | null>(null);
  function rememberWorkspaceSelection() {
    rememberEditorSelection(workspaceSavedRangeRef);
  }
  function restoreWorkspaceSelection() {
    restoreEditorSelection(workspaceSavedRangeRef);
  }

  const workspaceFormatBarGuardRef = useRef(0);
  function touchWorkspaceFormatBar() {
    workspaceFormatBarGuardRef.current = Date.now();
    holdVisualKeyboardOpen();
    keepWorkspaceTextFocus();
  }
  function workspaceFormatBarGuarding() {
    return Date.now() - workspaceFormatBarGuardRef.current < FORMAT_BAR_GUARD_MS;
  }

  function finishWorkspaceTextEdit() {
    const id = editingTextIdRef.current;
    setEditingTextId(null);
    textEditRef.current?.blur();
    if (!id) return;
    const box = boardRef.current.items.find((item): item is BoardTextBox => item.kind === "text" && item.id === id);
    if (box && !box.text.trim()) {
      commit(boardRef.current.items.filter((item) => item.id !== id));
      setSelectedIds((ids) => ids.filter((x) => x !== id));
      setHandlesVisible(false);
    }
  }

  // autoFocus は iOS で scrollIntoView → キーボード即閉じの原因になるので preventScroll で当てる
  // 既存テキストはキャレットを末尾へ（左端から始まらないように）
  useLayoutEffect(() => {
    if (!editingTextId) return;
    const el = textEditRef.current;
    if (!el) return;
    const box = boardRef.current.items.find(
      (item): item is BoardTextBox => item.kind === "text" && item.id === editingTextId,
    );
    el.innerHTML = box ? richHtmlForTextBox(box) : "";
    el.focus({ preventScroll: true });
    placeCaretAtEnd(el);
    setWorkspaceInlineFormat(queryInlineFormatState());
  }, [editingTextId]);

  useEffect(() => {
    if (!editingTextId) return;
    const sync = () => {
      setWorkspaceInlineFormat(queryInlineFormatState());
      const sel = window.getSelection();
      const el = textEditRef.current;
      if (sel && el && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
        rememberWorkspaceSelection();
      }
    };
    document.addEventListener("selectionchange", sync);
    return () => document.removeEventListener("selectionchange", sync);
  }, [editingTextId]);

  // iOS キーボード閉じボタン → すぐ編集終了（完了／挿入復帰）。チラつきは covering で弾く。
  const workspaceKeyboardWasOpenRef = useRef(false);
  useEffect(() => {
    if (!editingTextId) {
      workspaceKeyboardWasOpenRef.current = false;
      return;
    }
    if (keyboard.open) {
      workspaceKeyboardWasOpenRef.current = true;
      return;
    }
    if (!workspaceKeyboardWasOpenRef.current) return;
    workspaceKeyboardWasOpenRef.current = false;
    const editId = editingTextId;
    let cancelled = false;
    const closeTimers: number[] = [];
    const tryFinish = () => {
      if (cancelled || editingTextIdRef.current !== editId) return;
      if (workspaceFormatBarGuarding()) {
        workspaceKeyboardWasOpenRef.current = true;
        keepWorkspaceTextFocus();
        return;
      }
      if (workspaceKeyboardOpenRef.current || keyboardStillCovering()) {
        workspaceKeyboardWasOpenRef.current = true;
        keepWorkspaceTextFocus();
        return;
      }
      finishWorkspaceTextEdit();
    };
    // VV がすでに全高＝本当の閉じ → 即 chrome 復帰。下降中だけ短く待つ。
    if (!keyboardStillCovering()) {
      tryFinish();
    } else {
      closeTimers.push(window.setTimeout(tryFinish, KEYBOARD_CLOSE_SETTLE_MS));
    }
    return () => {
      cancelled = true;
      for (const t of closeTimers) window.clearTimeout(t);
      if (workspaceKeyboardOpenRef.current || workspaceFormatBarGuarding()) {
        workspaceKeyboardWasOpenRef.current = true;
      }
    };
  }, [keyboard.open, editingTextId]);

  // 編集終了後、iOS がレイアウトビューポートを短いまま残して下に空白ができるのを直す
  const prevEditingTextIdRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevEditingTextIdRef.current;
    prevEditingTextIdRef.current = editingTextId;
    if (!prev || editingTextId) return;
    const timers = REPAIR_VIEWPORT_AFTER_EDIT_MS.map((ms) =>
      window.setTimeout(() => {
        if (!editingTextIdRef.current) repairIosLayoutViewport();
      }, ms),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [editingTextId]);

  // ドキュメントと同じ判定：キーボードが一度開いてから閉じたら編集終了（ガード中の取りこぼし防止）
  const docLikeKeyboardOpen = useVirtualKeyboardOpen(120);
  const docLikeKbSeenOpenRef = useRef(false);
  useEffect(() => {
    if (!editingTextId) {
      docLikeKbSeenOpenRef.current = false;
      return;
    }
    if (docLikeKeyboardOpen) {
      docLikeKbSeenOpenRef.current = true;
      return;
    }
    if (!docLikeKbSeenOpenRef.current) return;
    const editId = editingTextId;
    const timer = window.setTimeout(() => {
      if (editingTextIdRef.current !== editId) return;
      docLikeKbSeenOpenRef.current = false;
      finishWorkspaceTextEdit();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [docLikeKeyboardOpen, editingTextId]);

  function renderResizeHandles(node: BoardNode, selected: boolean) {
    if (!canEdit || !selected || !handlesVisible) return null;
    return handlesForNode(zoom, node.w, node.h).map((handle) => (
      <button
        key={handle}
        type="button"
        data-board-ui
        aria-label={tx("サイズ変更", "Resize")}
        style={{ ...handleStyle(handle, zoom, node.w, node.h), cursor: handleCursor(handle) }}
        onPointerDown={(event) => onResizePointerDown(event, node, handle)}
      >
        <HandleKnob zoom={zoom} nodeW={node.w} nodeH={node.h} />
      </button>
    ));
  }

  const shellClass = fullscreen
    ? "moni-board-no-native-select relative h-full min-h-0 w-full select-none overflow-hidden overscroll-none bg-zinc-100"
    : "moni-board-no-native-select relative h-[min(70vh,560px)] select-none overflow-hidden overscroll-none rounded-2xl border border-zinc-200 bg-zinc-100 shadow-sm";

  const crosshairTool = tool === "sheet" || tool === "text" || tool === "shape" || tool === "pen" || tool === "select";
  // 点の間隔・半径をどちらも zoom に合わせる（広げたときに点だけ相対的に大きく見えない）
  const gridPitch = 20 * zoom;
  const gridDot = Math.max(0.3, zoom);

  return (
    <div
      ref={shellRef}
      data-board-shell
      className={shellClass}
      style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div
        ref={rootRef}
        id="issue-workspace-canvas-surface"
        className={`absolute inset-0 touch-none overflow-hidden select-none ${
          crosshairTool ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"
        }`}
        style={{
          backgroundColor: "#F4F4F5",
          backgroundImage: `radial-gradient(circle at ${gridDot}px ${gridDot}px, rgba(161,161,170,0.35) ${gridDot}px, transparent 0)`,
          backgroundSize: `${gridPitch}px ${gridPitch}px`,
          backgroundPosition: `${viewPan.x}px ${viewPan.y}px`,
          WebkitTouchCallout: "none",
          WebkitUserSelect: "none",
          userSelect: "none",
        }}
        onContextMenu={(event) => event.preventDefault()}
        onPointerDownCapture={stopViewMotion}
        onWheelCapture={stopViewMotion}
        onPointerDown={onCanvasPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        <div
          className="absolute left-0 top-0 origin-top-left will-change-transform"
          style={{ transform: `translate(${viewPan.x}px, ${viewPan.y}px) scale(${zoom})` }}
        >
          <svg
            className="pointer-events-none absolute left-0 top-0 overflow-visible"
            width={8000}
            height={6000}
            aria-hidden
          >
            <defs>
              <marker
                id="issue-board-arrowhead"
                markerWidth="8"
                markerHeight="8"
                refX="6"
                refY="3"
                orient="auto"
              >
                <path d="M0,0 L6,3 L0,6 Z" fill="#52525B" />
              </marker>
            </defs>
            {arrows.map((arrow) => {
              let start: { x: number; y: number } | null = null;
              let end: { x: number; y: number } | null = null;
              if (isConnectorArrow(arrow)) {
                const from = nodeMap.get(arrow.fromId);
                const to = nodeMap.get(arrow.toId);
                if (!from || !to) return null;
                start = edgePoint(from, to);
                end = edgePoint(to, from);
              } else if (isFreeformArrow(arrow)) {
                start = { x: arrow.x1, y: arrow.y1 };
                end = { x: arrow.x2, y: arrow.y2 };
              } else {
                return null;
              }
              const selected = selectedIds.includes(arrow.id);
              return (
                <g key={arrow.id}>
                  <line
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    pathLength={1}
                    className="moni-line-draw"
                    stroke={arrow.color}
                    strokeWidth={selected ? 3.5 : 2.5}
                    markerEnd="url(#issue-board-arrowhead)"
                    opacity={selected ? 1 : 0.95}
                  />
                  {selected ? (
                    <line
                      x1={start.x}
                      y1={start.y}
                      x2={end.x}
                      y2={end.y}
                      stroke={SELECTION_YELLOW}
                      strokeWidth={6}
                      opacity={0.35}
                    />
                  ) : null}
                  <line
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="transparent"
                    strokeWidth={16}
                    className="pointer-events-auto cursor-pointer"
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      setSelectedId(arrow.id);
                    }}
                  />
                </g>
              );
            })}
            {pens.map((pen) => {
              const selected = selectedIds.includes(pen.id);
              return (
                <g key={pen.id}>
                  {selected ? (
                    <path
                      d={penToPath(pen.points)}
                      fill="none"
                      stroke={SELECTION_YELLOW}
                      strokeWidth={pen.width + 4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={0.45}
                    />
                  ) : null}
                <path
                  d={penToPath(pen.points)}
                  fill="none"
                  stroke={pen.color}
                  strokeWidth={pen.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={pen.opacity ?? 1}
                  className="pointer-events-auto"
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    if (!canEdit) {
                      setSelectedId(pen.id);
                      return;
                    }
                    const ids =
                      selectedIds.includes(pen.id) && selectedIds.length > 1 ? selectedIds : [pen.id];
                    if (!(selectedIds.includes(pen.id) && selectedIds.length > 1)) setSelectedIds([pen.id]);
                    const origins: Record<string, { x: number; y: number }> = {};
                    const penOrigins: Record<string, Array<{ x: number; y: number }>> = {};
                    for (const id of ids) {
                      const n = nodeMap.get(id);
                      if (n) origins[id] = { x: n.x, y: n.y };
                      const p = board.items.find((item): item is BoardPen => item.kind === "pen" && item.id === id);
                      if (p) penOrigins[id] = p.points.map((pt) => ({ ...pt }));
                    }
                    dragRef.current = {
                      kind: "move",
                      id: pen.id,
                      ids,
                      startX: event.clientX,
                      startY: event.clientY,
                      origins,
                      penOrigins,
                      moved: false,
                    };
                    (event.currentTarget as SVGElement).setPointerCapture?.(event.pointerId);
                  }}
                />
                </g>
              );
            })}
            {drawPenPreview ? (
              <path
                d={penToPath(drawPenPreview.points)}
                fill="none"
                stroke={penEraser ? "#A1A1AA" : penColor}
                strokeWidth={penEraser ? 14 : 3}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={penEraser ? 0.45 : 1}
              />
            ) : null}
            {drawArrowPreview ? (
              <line
                x1={drawArrowPreview.startX}
                y1={drawArrowPreview.startY}
                x2={drawArrowPreview.curX}
                y2={drawArrowPreview.curY}
                stroke="#52525B"
                strokeWidth={2.5}
                strokeDasharray="6 4"
                markerEnd="url(#issue-board-arrowhead)"
              />
            ) : null}
            {drawShapePreview ? (
              (() => {
                const rect = normalizeRect(
                  drawShapePreview.startX,
                  drawShapePreview.startY,
                  drawShapePreview.curX,
                  drawShapePreview.curY,
                );
                return (
                  <g transform={`translate(${rect.x}, ${rect.y})`}>
                    <ShapeGeometry
                      shape={drawShapePreview.shape}
                      color={shapeColor}
                      w={Math.max(1, rect.w)}
                      h={Math.max(1, rect.h)}
                      dashed
                    />
                  </g>
                );
              })()
            ) : null}
            {marqueePreview ? (
              (() => {
                const rect = normalizeRect(
                  marqueePreview.startX,
                  marqueePreview.startY,
                  marqueePreview.curX,
                  marqueePreview.curY,
                );
                return (
                  <rect
                    x={rect.x}
                    y={rect.y}
                    width={rect.w}
                    height={rect.h}
                    fill="rgba(37,99,235,0.10)"
                    stroke="#2563EB"
                    strokeWidth={1}
                    strokeDasharray="4 3"
                  />
                );
              })()
            ) : null}
          </svg>

          {sortedNodes.map((node) => {
            const selected = selectedIds.includes(node.id) || connectFromId === node.id;
            const zSafe = Math.max(0.05, zoom);
            const selectionStyle = selected
              ? {
                  boxShadow: `0 0 0 ${2.5 / zSafe}px ${SELECTION_YELLOW}, 0 0 0 ${7 / zSafe}px ${SELECTION_YELLOW}33, 0 12px 28px rgba(0,0,0,0.12)`,
                }
              : node.kind === "shape" || node.kind === "text"
                ? {}
                : { boxShadow: "0 1px 2px rgba(0,0,0,0.06), 0 6px 18px rgba(0,0,0,0.08)" };
            const handles = renderResizeHandles(node, selected);

            if (node.kind === "sheet") {
              const colors = SHEET_COLORS[node.color];
              const style = {
                fontSize: node.fontSize ?? 14,
                color: node.textColor ?? "#1A1A1A",
                textAlign: (node.align ?? "center") as TextAlign,
              };
              const justify =
                node.valign === "top" ? "justify-start" : node.valign === "bottom" ? "justify-end" : "justify-center";
              return (
                <div
                  key={node.id}
                  data-board-node
                  className={`moni-pop-in absolute flex flex-col select-none rounded-xl transition-shadow duration-200 ${selected ? "overflow-visible" : "overflow-hidden"}`}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: node.w,
                    height: node.h,
                    zIndex: node.z,
                    backgroundColor: colors.bg,
                    border: `1px solid ${colors.border}`,
                    WebkitUserSelect: "none",
                    WebkitTouchCallout: "none",
                    ...selectionStyle,
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                  onDoubleClick={(event) => {
                    event.stopPropagation();
                    if (!canEdit) return;
                    setSelectedIds([node.id]);
                    setHandlesVisible(true);
                  }}
                  onPointerDown={(event) => onNodePointerDown(event, node)}
                >
                  <div
                    className={`relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl px-2.5 py-2 leading-relaxed whitespace-pre-wrap ${justify}`}
                    style={{
                      fontSize: style.fontSize,
                      color: style.color,
                      textAlign: style.textAlign,
                    }}
                  >
                    <span className="w-full shrink-0 select-none">
                      {node.overlays?.some((o) => o.kind === "text" && o.text.trim())
                        ? ""
                        : node.text.trim()}
                    </span>
                    {(node.overlays?.length ?? 0) > 0 ? (
                      <div className="pointer-events-none absolute inset-0">
                        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                          {node.overlays!.map((ov) => {
                            if (ov.kind === "pen") {
                              return (
                                <path
                                  key={ov.id}
                                  d={penToPath(ov.points)}
                                  fill="none"
                                  stroke={ov.color}
                                  strokeWidth={ov.width}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  vectorEffect="non-scaling-stroke"
                                />
                              );
                            }
                            if (ov.kind === "shape") {
                              return (
                                <g key={ov.id} transform={`translate(${ov.x}, ${ov.y})`}>
                                  <ShapeGeometry
                                    shape={ov.shape}
                                    color={ov.color}
                                    fill={ov.fill}
                                    w={ov.w}
                                    h={ov.h}
                                    hairline
                                  />
                                </g>
                              );
                            }
                            return null;
                          })}
                        </svg>
                        {node.overlays!.map((ov) => {
                          if (ov.kind === "text") {
                            // カード編集と同じ見た目（基準幅に対する相対サイズ）
                            const previewScale = node.w / SHEET_TEXT_REF_WIDTH;
                            const previewFontPx = Math.max(6, ov.fontSize * previewScale);
                            const hasRich = Boolean(ov.html);
                            return (
                              <div
                                key={ov.id}
                                className="absolute select-none overflow-hidden whitespace-pre-wrap px-1"
                                style={{
                                  left: `${ov.x}%`,
                                  top: `${ov.y}%`,
                                  width: `${ov.w}%`,
                                  height: `${ov.h}%`,
                                  color: ov.textColor,
                                  textAlign: ov.align,
                                  fontSize: previewFontPx,
                                  lineHeight: SHEET_OVERLAY_TEXT_LINE_HEIGHT,
                                  fontWeight: hasRich ? undefined : ov.bold ? 700 : 400,
                                  fontStyle: hasRich ? undefined : ov.italic ? "italic" : "normal",
                                  textDecoration: hasRich ? undefined : ov.underline ? "underline" : "none",
                                  WebkitUserSelect: "none",
                                  WebkitTouchCallout: "none",
                                  userSelect: "none",
                                }}
                                {...(hasRich
                                  ? {
                                      dangerouslySetInnerHTML: {
                                        __html: mapRichHtmlFontSizes(richHtmlForTextBox(ov), previewScale),
                                      },
                                    }
                                  : {})}
                              >
                                {!hasRich ? ov.text : null}
                              </div>
                            );
                          }
                          if (ov.kind === "image") {
                            return (
                              <div
                                key={ov.id}
                                className="absolute overflow-hidden"
                                style={{
                                  left: `${ov.x}%`,
                                  top: `${ov.y}%`,
                                  width: `${ov.w}%`,
                                  height: `${ov.h}%`,
                                }}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={ov.url} alt="" className="h-full w-full object-cover" draggable={false} />
                              </div>
                            );
                          }
                          return null;
                        })}
                      </div>
                    ) : null}
                  </div>
                  {handles}
                </div>
              );
            }

            if (node.kind === "text") {
              const editing = editingTextId === node.id;
              const hasRich = Boolean(node.html);
              const textStyle: CSSProperties = {
                color: node.textColor,
                textAlign: node.align,
                fontSize: node.fontSize,
                fontWeight: hasRich ? undefined : node.bold ? 700 : 400,
                fontStyle: hasRich ? undefined : node.italic ? "italic" : "normal",
                textDecoration: hasRich ? undefined : node.underline ? "underline" : "none",
              };
              return (
                <div
                  key={node.id}
                  data-board-node
                  className={`absolute select-none ${selected || editing ? "overflow-visible" : "overflow-hidden"}`}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: node.w,
                    height: node.h,
                    zIndex: node.z,
                    border:
                      editing || selected
                        ? `${1.5 / zSafe}px solid ${SELECTION_YELLOW}`
                        : "1px solid rgba(0,0,0,0.28)",
                    background: "transparent",
                    WebkitUserSelect: editing ? "text" : "none",
                    WebkitTouchCallout: "none",
                    userSelect: editing ? "text" : "none",
                    ...selectionStyle,
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                  onPointerDown={(event) => onNodePointerDown(event, node)}
                  onDoubleClick={(event) => {
                    event.stopPropagation();
                    if (!canEdit) return;
                    setSelectedIds([node.id]);
                    setHandlesVisible(false);
                    beginWorkspaceTextEdit(node.id);
                  }}
                >
                  {editing && canEdit ? (
                      <div
                        ref={textEditRef}
                        data-board-ui
                        contentEditable
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        data-form-type="other"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        suppressContentEditableWarning
                        role="textbox"
                        aria-multiline
                        onInput={() => {
                          const el = textEditRef.current;
                          if (!el) return;
                          const html = sanitizeRichHtml(el.innerHTML);
                          const text = plainTextFromRichHtml(html);
                          updateItem(node.id, { text, html });
                          setWorkspaceInlineFormat(queryInlineFormatState());
                        }}
                        onBlur={() => {
                          window.setTimeout(() => {
                            if (!editingTextIdRef.current) return;
                            const active = document.activeElement as HTMLElement | null;
                            if (active === textEditRef.current) return;
                            if (active?.closest("[data-text-format-bar]")) return;
                            if (
                              workspaceFormatBarGuarding() ||
                              workspaceKeyboardOpenRef.current ||
                              keyboardStillCovering()
                            ) {
                              keepWorkspaceTextFocus();
                            }
                          }, 40);
                        }}
                        className="h-full w-full bg-transparent px-1 py-0.5 outline-none"
                        style={textStyle}
                        onPointerDown={(e) => e.stopPropagation()}
                      />
                  ) : (
                    <div
                      className="h-full w-full select-none whitespace-pre-wrap px-1 py-0.5"
                      style={{
                        ...textStyle,
                        WebkitUserSelect: "none",
                        WebkitTouchCallout: "none",
                        userSelect: "none",
                      }}
                      {...(hasRich
                        ? { dangerouslySetInnerHTML: { __html: richHtmlForTextBox(node) } }
                        : {})}
                    >
                      {!hasRich
                        ? node.text || <span className="text-zinc-400">{tx("テキスト", "Text")}</span>
                        : null}
                    </div>
                  )}
                  {!editing ? handles : null}
                </div>
              );
            }

            if (node.kind === "shape") {
              return (
                <div
                  key={node.id}
                  data-board-node
                  className={`moni-pop-in absolute select-none ${selected ? "overflow-visible" : "overflow-hidden"}`}
                  style={{
                    left: node.x,
                    top: node.y,
                    width: node.w,
                    height: node.h,
                    zIndex: node.z,
                    WebkitUserSelect: "none",
                    WebkitTouchCallout: "none",
                    ...selectionStyle,
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                  onDoubleClick={(event) => {
                    event.stopPropagation();
                    if (!canEdit) return;
                    setSelectedIds([node.id]);
                    setHandlesVisible(true);
                  }}
                  onPointerDown={(event) => onNodePointerDown(event, node)}
                >
                  <svg width={node.w} height={node.h} className="overflow-visible">
                    <ShapeGeometry shape={node.shape} color={node.color} fill={node.fill} w={node.w} h={node.h} />
                  </svg>
                  {handles}
                </div>
              );
            }

            const image = node as BoardImage;
            const cropping = cropImageId === node.id;
            const sourceCrop = image.crop ?? FULL_CROP;
            const draft = cropping && cropDraft ? cropDraft : FULL_CROP;
            const sourceImgStyle: CSSProperties = {
              width: `${100 / Math.max(0.08, sourceCrop.w)}%`,
              height: `${100 / Math.max(0.08, sourceCrop.h)}%`,
              left: `${(-sourceCrop.x / Math.max(0.08, sourceCrop.w)) * 100}%`,
              top: `${(-sourceCrop.y / Math.max(0.08, sourceCrop.h)) * 100}%`,
              maxWidth: "none",
            };
            return (
              <div
                key={node.id}
                data-board-node
                className={`moni-pop-in absolute select-none rounded-xl bg-white transition-shadow duration-200 ${
                  selected || cropping ? "overflow-visible" : "overflow-hidden"
                }`}
                style={{
                  left: node.x,
                  top: node.y,
                  width: node.w,
                  height: node.h,
                  zIndex: node.z,
                  border: cropping ? `${1.5 / zSafe}px solid #2563EB` : "1px solid #D4D4D8",
                  WebkitUserSelect: "none",
                  WebkitTouchCallout: "none",
                  ...selectionStyle,
                }}
                onContextMenu={(event) => event.preventDefault()}
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  if (!canEdit) return;
                  setSelectedIds([node.id]);
                  setHandlesVisible(true);
                }}
                onPointerDown={(event) => {
                  if (cropping) {
                    event.stopPropagation();
                    return;
                  }
                  onNodePointerDown(event, node);
                }}
              >
                <div className={`relative h-full w-full ${cropping ? "overflow-visible" : "overflow-hidden rounded-xl"}`}>
                  {cropping ? (
                    <>
                      {/* いま見えている写真を基準に切り取り。確定後は枠もこの形になる */}
                      <div className="absolute inset-0 overflow-hidden rounded-sm">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={image.url}
                          alt=""
                          className="pointer-events-none absolute select-none opacity-35"
                          draggable={false}
                          style={sourceImgStyle}
                        />
                        <div
                          className="absolute overflow-hidden"
                          style={{
                            left: `${draft.x * 100}%`,
                            top: `${draft.y * 100}%`,
                            width: `${draft.w * 100}%`,
                            height: `${draft.h * 100}%`,
                            boxShadow: "0 0 0 9999px rgba(0,0,0,0.35)",
                            outline: `${1.5 / Math.max(0.05, zoom)}px dashed #2563EB`,
                            outlineOffset: 0,
                          }}
                          onPointerDown={(event) => beginCropAdjust(event, node.id, "move", draft)}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={image.url}
                            alt=""
                            className="pointer-events-none absolute select-none"
                            draggable={false}
                            style={{
                              width: `${100 / Math.max(0.08, sourceCrop.w * draft.w)}%`,
                              height: `${100 / Math.max(0.08, sourceCrop.h * draft.h)}%`,
                              left: `${(-(sourceCrop.x + draft.x * sourceCrop.w) / Math.max(0.08, sourceCrop.w * draft.w)) * 100}%`,
                              top: `${(-(sourceCrop.y + draft.y * sourceCrop.h) / Math.max(0.08, sourceCrop.h * draft.h)) * 100}%`,
                              maxWidth: "none",
                            }}
                          />
                        </div>
                      </div>
                      {handlesForNode(zoom, node.w, node.h).map((handle) => {
                        const left = handle.includes("w")
                          ? draft.x
                          : handle.includes("e")
                            ? draft.x + draft.w
                            : draft.x + draft.w / 2;
                        const top = handle.includes("n")
                          ? draft.y
                          : handle.includes("s")
                            ? draft.y + draft.h
                            : draft.y + draft.h / 2;
                        const cropHandle = handleMetrics(zoom, node.w, node.h);
                        return (
                          <div
                            key={handle}
                            role="button"
                            tabIndex={0}
                            data-board-ui
                            aria-label={tx("切り取り枠", "Crop frame")}
                            className="absolute z-30 flex items-center justify-center"
                            style={{
                              left: `${left * 100}%`,
                              top: `${top * 100}%`,
                              width: cropHandle.layout,
                              height: cropHandle.layout,
                              marginLeft: -cropHandle.halfLayout,
                              marginTop: -cropHandle.halfLayout,
                              transform: `scale(${cropHandle.invZoom})`,
                              transformOrigin: "center center",
                              cursor: handleCursor(handle),
                              touchAction: "none",
                            }}
                            onPointerDown={(event) => beginCropAdjust(event, node.id, handle, draft)}
                          >
                            <HandleKnob zoom={zoom} nodeW={node.w} nodeH={node.h} color="#2563EB" />
                          </div>
                        );
                      })}
                    </>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={image.url}
                      alt=""
                      className="pointer-events-none absolute select-none"
                      draggable={false}
                      style={
                        image.crop
                          ? sourceImgStyle
                          : { inset: 0, width: "100%", height: "100%", objectFit: "cover" }
                      }
                    />
                  )}
                </div>
                {!cropping ? handles : null}
              </div>
            );
          })}
        </div>
      </div>

      {toolbarMounted
        ? createPortal(
            <>
              {/* 戻るは画面左上に固定 */}
              {toolbarStart ? (
                <div
                  className={`moni-fade-in pointer-events-none fixed left-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[500] transition-opacity duration-200 ${
                    toolbarHidden ? "pointer-events-none opacity-0" : "opacity-100"
                  }`}
                >
                  <div
                    className="moni-board-no-native-select pointer-events-auto select-none"
                    data-board-ui
                    style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none", userSelect: "none" }}
                  >
                    {toolbarStart}
                  </div>
                </div>
              ) : null}

              {/* ドキュメント同様：右上に Undo / Redo */}
              {canEdit ? (
                <div
                  className={`moni-fade-in pointer-events-none fixed right-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[500] transition-opacity duration-200 ${
                    toolbarHidden ? "pointer-events-none opacity-0" : "opacity-100"
                  }`}
                >
                  <div
                    data-board-ui
                    className="moni-board-no-native-select pointer-events-auto flex select-none items-center gap-0.5 rounded-full bg-white p-1 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
                    style={{ WebkitUserSelect: "none", WebkitTouchCallout: "none", userSelect: "none" }}
                  >
                    <button
                      type="button"
                      title={tx("元に戻す", "Undo")}
                      aria-label={tx("元に戻す", "Undo")}
                      disabled={!canUndo}
                      onClick={undoBoard}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full text-zinc-800 transition active:scale-95 disabled:opacity-35"
                    >
                      <Undo2 className="h-5 w-5" strokeWidth={2.25} />
                    </button>
                    <button
                      type="button"
                      title={tx("やり直し", "Redo")}
                      aria-label={tx("やり直し", "Redo")}
                      disabled={!canRedo}
                      onClick={redoBoard}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full text-zinc-800 transition active:scale-95 disabled:opacity-35"
                    >
                      <Redo2 className="h-5 w-5" strokeWidth={2.25} />
                    </button>
                    <button
                      type="button"
                      title={tx("全体を見る", "See everything")}
                      aria-label={tx("全体を見る", "See everything")}
                      disabled={board.items.length === 0}
                      onClick={showAll}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full text-zinc-800 transition active:scale-95 disabled:opacity-35"
                    >
                      <Maximize className="h-5 w-5" strokeWidth={2.25} />
                    </button>
                  </div>
                </div>
              ) : null}

              {/* キーボードが開いた瞬間に直上へ（追従スライドなし） */}
              {showWorkspaceFormatBar
                ? createPortal(
                    <div className="pointer-events-none" style={keyboard.dockStyle}>
                      <SlidesTextFormatBar
                        fontSize={editingTextBox!.fontSize}
                        textColor={editingTextBox!.textColor}
                        align={editingTextBox!.align}
                        bold={workspaceInlineFormat.bold}
                        italic={workspaceInlineFormat.italic}
                        underline={workspaceInlineFormat.underline}
                        tx={tx}
                        onChange={(patch) => {
                          const { textColor: _ignoreColor, ...boxPatch } = patch;
                          void _ignoreColor;
                          updateItem(editingTextBox!.id, boxPatch);
                        }}
                        onInlineFormat={(command, value) => {
                          rememberWorkspaceSelection();
                          touchWorkspaceFormatBar();
                          restoreWorkspaceSelection();
                          applyInlineFormat(command, value);
                          rememberWorkspaceSelection();
                          const el = textEditRef.current;
                          if (el) {
                            const html = sanitizeRichHtml(el.innerHTML);
                            const text = plainTextFromRichHtml(html);
                            // 色はインラインのみ。ボックス全体の textColor は変えない
                            updateItem(editingTextBox!.id, { text, html });
                          }
                          setWorkspaceInlineFormat(queryInlineFormatState());
                          window.requestAnimationFrame(() => {
                            keepWorkspaceTextFocus();
                            restoreWorkspaceSelection();
                          });
                        }}
                        onKeepFocus={() => {
                          keepWorkspaceTextFocus();
                          restoreWorkspaceSelection();
                        }}
                        onInteract={() => {
                          rememberWorkspaceSelection();
                          touchWorkspaceFormatBar();
                          restoreWorkspaceSelection();
                        }}
                      />
                    </div>,
                    document.body,
                  )
                : null}

              <div className="pointer-events-none fixed inset-0 z-[490] flex items-center justify-center pb-10">
                <AnimatePresence>
                  {board.items.length === 0 && canEdit && tool === "navigate" && !plusMenuOpen && !toolbarHidden ? (
                    <BoardEmptyStart
                      key="start"
                      onStart={() => {
                        const center = clientToWorld(window.innerWidth / 2, window.innerHeight / 2 - 20);
                        placeSheetAt(center.x, center.y);
                      }}
                    />
                  ) : null}
                  {canEdit && !toolbarHidden && !editingTextId && (tool === "sheet" || tool === "text" || tool === "shape") ? (
                    // 置く場所を待っている間、置かれるものの影を真ん中で息づかせる
                    <motion.span
                      key="ghost"
                      aria-hidden
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: reduceMotion ? 0 : 0.2 }}
                    >
                      <span
                        className="moni-breathe flex h-24 w-32 items-center justify-center rounded-2xl border-2 border-dashed border-zinc-400 text-zinc-500"
                        style={{ backgroundColor: tool === "sheet" ? `${SHEET_COLORS[sheetColor].bg}99` : undefined }}
                      >
                        <Plus className="h-6 w-6" strokeWidth={2.25} />
                      </span>
                    </motion.span>
                  ) : null}
                </AnimatePresence>
              </div>

              {/* 下のフローティング操作バー */}
              <div
                className={`pointer-events-none fixed inset-x-0 bottom-0 z-[500] flex flex-col items-center gap-2 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] transition-transform duration-200 ease-out ${
                  toolbarHidden || editingTextId ? "translate-y-[120%]" : "translate-y-0"
                }`}
              >
                {/* 画面には出さず、読み上げでだけ次の操作を伝える */}
                <p className="sr-only" aria-live="polite">
                  {canEdit ? toolHint : null}
                </p>

                {tool === "sheet" && canEdit ? (
                  <div
                    data-board-ui
                    className="moni-rise-in pointer-events-auto flex items-center gap-1.5 rounded-full bg-white/90 ring-1 ring-black/5 backdrop-blur-xl px-3 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.12)]"
                  >
                    {SHEET_COLOR_ORDER.map((color) => (
                      <button
                        key={color}
                        type="button"
                        title={locale === "en" ? SHEET_COLORS[color].labelEn : SHEET_COLORS[color].labelJa}
                        onClick={() => pickSheetColor(color)}
                        className={`h-9 w-9 rounded-full border-2 shadow-sm transition active:scale-95 ${
                          sheetColor === color ? "scale-110 border-zinc-900" : "border-white"
                        }`}
                        style={{ backgroundColor: SHEET_COLORS[color].bg }}
                        aria-label={locale === "en" ? SHEET_COLORS[color].labelEn : SHEET_COLORS[color].labelJa}
                      />
                    ))}
                  </div>
                ) : null}

                {tool === "shape" && canEdit && shapePickerOpen ? (
                  <div
                    data-board-ui
                    className="moni-rise-in pointer-events-auto flex flex-col items-center gap-2 rounded-2xl bg-white/90 ring-1 ring-black/5 backdrop-blur-xl px-3 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.12)]"
                  >
                    <div className="flex items-center gap-1">
                      {(
                        [
                          ["rect", Square, tx("四角", "Rect")],
                          ["circle", Circle, tx("円", "Circle")],
                          ["triangle", Triangle, tx("三角", "Triangle")],
                          ["line", Minus, tx("線", "Line")],
                        ] as const
                      ).map(([kind, Icon, label]) => (
                        <button
                          key={kind}
                          type="button"
                          title={label}
                          onClick={() => setShapeKind(kind)}
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-full ${
                            shapeKind === kind ? "bg-zinc-100 text-zinc-950" : "text-zinc-600"
                          }`}
                          aria-label={label}
                        >
                          <Icon className="h-5 w-5" />
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {SHAPE_COLORS.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => setShapeColor(color)}
                          className={`h-7 w-7 rounded-full border-2 ${
                            shapeColor === color ? "scale-110 border-zinc-900" : "border-zinc-200"
                          }`}
                          style={{ backgroundColor: color }}
                          aria-label={tx("図形色", "Shape color")}
                        />
                      ))}
                    </div>
                  </div>
                ) : null}

                {tool === "pen" && canEdit ? (
                  <div
                    data-board-ui
                    className="moni-rise-in pointer-events-auto flex items-center gap-1.5 rounded-full bg-white/90 ring-1 ring-black/5 backdrop-blur-xl px-3 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.12)]"
                  >
                    {SHAPE_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => {
                          setPenEraser(false);
                          setPenColor(color);
                        }}
                        className={`h-7 w-7 rounded-full border-2 ${
                          !penEraser && penColor === color ? "scale-110 border-zinc-900" : "border-zinc-200"
                        }`}
                        style={{ backgroundColor: color }}
                        aria-label={tx("ペン色", "Pen color")}
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() => setPenEraser(true)}
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-full border-2 ${
                        penEraser ? "scale-110 border-zinc-900 bg-zinc-100 text-zinc-900" : "border-zinc-200 text-zinc-600"
                      }`}
                      aria-label={tx("消しゴム", "Eraser")}
                      title={tx("消しゴム", "Eraser")}
                    >
                      <Eraser className="h-4 w-4" strokeWidth={2.25} />
                    </button>
                  </div>
                ) : null}

                <div className="moni-rise-in pointer-events-auto flex items-center gap-2">
                  {showInsertBar ? (
                    <motion.div
                      layout={!reduceMotion}
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      data-board-ui
                      style={{ borderRadius: 26 }}
                      className="relative flex items-center overflow-hidden bg-white/90 p-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_10px_30px_rgba(0,0,0,0.14)] ring-1 ring-black/5 backdrop-blur-xl"
                    >
                      {insertFanOpen ? (
                        <motion.div key="insert" layout="position" className="flex items-center gap-0.5">
                          <PillIconButton
                            active={false}
                            label={tx("戻る", "Back")}
                            icon={ChevronLeft}
                            disabled={!canEdit}
                            onClick={() => {
                              setPlusMenuOpen(false);
                              setShapePickerOpen(false);
                              selectTool("navigate");
                            }}
                          />
                          <PillIconButton
                            active={tool === "sheet"}
                            label={tx("カード", "Card")}
                            icon={StickyNote}
                            disabled={!canEdit}
                            onClick={() => canEdit && selectTool(tool === "sheet" ? "navigate" : "sheet")}
                          />
                          <PillIconButton
                            active={tool === "text"}
                            label={tx("テキスト", "Text")}
                            icon={Type}
                            disabled={!canEdit}
                            onClick={() => canEdit && selectTool(tool === "text" ? "navigate" : "text")}
                          />
                          <PillIconButton
                            active={tool === "shape"}
                            label={tx("図形", "Shape")}
                            icon={Shapes}
                            disabled={!canEdit}
                            onClick={() => {
                              if (!canEdit) return;
                              if (tool === "shape") {
                                selectTool("navigate");
                                setShapePickerOpen(false);
                              } else {
                                selectTool("shape");
                                setShapePickerOpen(true);
                              }
                            }}
                          />
                          <PillIconButton
                            active={tool === "arrow"}
                            label={tx("矢印", "Arrow")}
                            icon={ArrowUpRight}
                            disabled={!canEdit}
                            onClick={() => {
                              if (!canEdit) return;
                              selectTool(tool === "arrow" ? "navigate" : "arrow");
                            }}
                          />
                        </motion.div>
                      ) : (
                        <motion.div key="main" layout="position" className="flex items-center gap-0.5">
                          <PillIconButton
                            active={tool === "select"}
                            label={tx("選択", "Select")}
                            icon={MousePointer2}
                            disabled={!canEdit}
                            onClick={() => canEdit && selectTool(tool === "select" ? "navigate" : "select")}
                          />
                          <PillIconButton
                            active={tool === "pen"}
                            label={tx("手書き", "Pen")}
                            icon={PenLine}
                            disabled={!canEdit}
                            onClick={() => canEdit && selectTool(tool === "pen" ? "navigate" : "pen")}
                          />
                          <PillIconButton
                            active={false}
                            label={uploading ? tx("追加中", "Adding") : tx("写真", "Photo")}
                            icon={ImageIcon}
                            disabled={!canEdit || Boolean(uploading)}
                            onClick={() => {
                              if (!canEdit) return;
                              setPlusMenuOpen(false);
                              selectTool("navigate");
                              onRequestPhoto();
                            }}
                          />
                          <PillIconButton
                            active={false}
                            label={tx("挿入", "Insert")}
                            icon={Plus}
                            disabled={!canEdit}
                            onClick={() => {
                              if (!canEdit) return;
                              selectTool("navigate");
                              setPlusMenuOpen(true);
                            }}
                          />
                        </motion.div>
                      )}
                    </motion.div>
                  ) : selectedImage && canEdit ? (
                    <div
                      data-board-ui
                      className="flex items-center gap-0.5 rounded-[22px] bg-white p-1.5 shadow-[0_8px_28px_rgba(0,0,0,0.14)]"
                    >
                      <PillIconButton
                        active={Boolean(cropImageId)}
                        label={tx("切り取り", "Crop")}
                        icon={Crop}
                        onClick={() => {
                          // いま見えている写真全体を基準に切り取り（確定時に枠も合わせる）
                          cropDraftRef.current = FULL_CROP;
                          setCropDraft(FULL_CROP);
                          setCropImageId(selectedImage.id);
                          setHandlesVisible(false);
                        }}
                      />
                    </div>
                  ) : null}

                  <AnimatePresence>
                    {selectedIds.length > 0 && canEdit ? (
                      <motion.button
                        key="delete"
                        layout={reduceMotion ? false : "position"}
                        initial={{ opacity: 0, scale: 0.6 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 480, damping: 28 }}
                        type="button"
                        data-board-ui
                        onClick={deleteSelected}
                        className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-rose-600 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_10px_30px_rgba(0,0,0,0.14)] ring-1 ring-black/5 backdrop-blur-xl"
                        aria-label={tx("削除", "Delete")}
                      >
                        <Trash2 className="h-6 w-6" strokeWidth={2.25} />
                      </motion.button>
                    ) : null}
                  </AnimatePresence>
                </div>
              </div>
            </>,
            document.body,
          )
        : null}

      {toolbarMounted && openSheet
        ? createPortal(
            <SheetFullscreenEditor
              sheet={openSheet}
              canEdit={canEdit}
              uploading={uploading}
              tx={tx}
              onClose={closeOpenSheet}
              onPatch={patchOpenSheet}
            />,
            document.body,
          )
        : null}

    </div>
  );
}

type SheetEditTool = "text" | "shape" | "pen" | "photo";

function SheetFullscreenEditor({
  sheet,
  canEdit,
  uploading,
  tx,
  onClose,
  onPatch,
}: {
  sheet: BoardSheet;
  canEdit: boolean;
  uploading?: boolean;
  tx: (ja: string, en: string) => string;
  onClose: () => void;
  onPatch: (patch: Partial<BoardSheet>) => void;
}) {
  const colors = SHEET_COLORS[sheet.color];
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const sheetRatio = useMemo(() => {
    const w = sheet.w > 0 ? sheet.w : DEFAULT_SHEET_W;
    const h = sheet.h > 0 ? sheet.h : DEFAULT_SHEET_H;
    return Math.min(2.4, Math.max(0.45, w / h));
  }, [sheet.w, sheet.h]);
  const [cardSize, setCardSize] = useState({ w: 0, h: 0 });
  const cardSizeRef = useRef(cardSize);
  cardSizeRef.current = cardSize;
  /** 作業スペースと同じ：translate + scale で好きな位置を拡大・パン */
  const [cardZoom, setCardZoom] = useState(1);
  const cardZoomRef = useRef(1);
  cardZoomRef.current = cardZoom;
  const [sheetPan, setSheetPan] = useState({ x: 0, y: 0 });
  const sheetPanRef = useRef(sheetPan);
  sheetPanRef.current = sheetPan;
  const sheetPinchRef = useRef<{
    dist: number;
    zoom: number;
    panX: number;
    panY: number;
    midX: number;
    midY: number;
  } | null>(null);
  const sheetPanDragRef = useRef<{
    startX: number;
    startY: number;
    panX: number;
    panY: number;
  } | null>(null);
  const sheetPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  /** ピンチでスナップ位置まで縮めたか（このまま縮め続けるとカードを閉じる） */
  const sheetPinchSnappedRef = useRef(false);
  /** スナップが起きた瞬間の指の距離（ここよりさらに縮まったら閉じる） */
  const sheetPinchSnapDistRef = useRef(0);
  /** スナップ時だけ transform に短いトランジションを入れて「クイッ」と見せる */
  const [sheetSnapPulse, setSheetSnapPulse] = useState(false);
  const sheetSnapPulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  function triggerSheetSnapPulse() {
    setSheetSnapPulse(true);
    if (sheetSnapPulseTimerRef.current) clearTimeout(sheetSnapPulseTimerRef.current);
    sheetSnapPulseTimerRef.current = setTimeout(() => {
      setSheetSnapPulse(false);
      sheetSnapPulseTimerRef.current = null;
    }, SHEET_CARD_SNAP_PULSE_MS);
  }
  useEffect(() => {
    return () => {
      if (sheetSnapPulseTimerRef.current) clearTimeout(sheetSnapPulseTimerRef.current);
    };
  }, []);
  /** null = 何も選ばない（初期・同じボタン再押しで解除） */
  const [editTool, setEditTool] = useState<SheetEditTool | null>(null);
  const [shapeKind, setShapeKind] = useState<BoardShapeKind>("rect");
  const [shapeColor, setShapeColor] = useState<string>(SHAPE_COLORS[0]!);
  const [penColor, setPenColor] = useState("#1A1A1A");
  const [penEraser, setPenEraser] = useState(false);
  const [selectedOverlayIds, setSelectedOverlayIds] = useState<string[]>([]);
  const selectedOverlayId = selectedOverlayIds[0] ?? null;
  const [editingOverlayId, setEditingOverlayId] = useState<string | null>(null);
  const [overlayHandlesVisible, setOverlayHandlesVisible] = useState(false);
  const overlayTextRef = useRef<HTMLDivElement | null>(null);
  const [overlayInlineFormat, setOverlayInlineFormat] = useState({
    bold: false,
    italic: false,
    underline: false,
  });
  const keyboard = useVisualKeyboard();
  const { shell: workspaceCoverStyle, shadow: workspaceShadowStyle } = useFullscreenCoverStyles();
  useWorkspaceDocumentBackdrop(true);
  const overlayDrag = useRef<
    | { kind: "shape"; startX: number; startY: number; curX: number; curY: number }
    | { kind: "pen"; points: Array<{ x: number; y: number }> }
    | {
        kind: "move-overlay";
        id: string;
        startX: number;
        startY: number;
        origX: number;
        origY: number;
        moved: boolean;
      }
    | {
        kind: "resize-overlay";
        id: string;
        handle: ResizeHandle;
        startX: number;
        startY: number;
        origX: number;
        origY: number;
        origW: number;
        origH: number;
      }
    | null
  >(null);
  const [overlayTick, setOverlayTick] = useState(0);
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);
  const lastOverlayTap = useRef<{ id: string; t: number; x: number; y: number } | null>(null);
  const overlayLongPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const overlayLongPressFiredRef = useRef(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const overlays = sheet.overlays ?? [];
  const overlaysRef = useRef(overlays);
  overlaysRef.current = overlays;
  const selectedOverlay = overlays.find((o) => o.id === selectedOverlayId) ?? null;

  /**
   * 書式バーは編集開始と同時に出す（ドキュメント／作業スペースと同じ）。
   * 完了判定（閉じ）だけ、実機キーボードの VV 覆いを見て行う。
   */
  const overlayKeyboardOpenRef = useRef(keyboard.open);
  overlayKeyboardOpenRef.current = keyboard.open;
  const [, setViewportCovered] = useState(0);
  const editingOverlayText = (() => {
    if (!editingOverlayId) return null;
    const ov = overlays.find((o) => o.id === editingOverlayId);
    return ov && ov.kind === "text" ? ov : null;
  })();
  const showOverlayFormatBar = Boolean(canEdit && editingOverlayText);
  /** 挿入ツールは書式バーと排他。完了ボタンは編集中も残し、すぐ戻れるようにする */
  const showSheetChrome = !showOverlayFormatBar;

  const editingOverlayIdRef = useRef<string | null>(null);
  editingOverlayIdRef.current = editingOverlayId;

  const placeTextDblTapArmedUntilRef = useRef(0);
  const keyboardWasOpenForPlaceRef = useRef(false);

  const overlayCaretPointRef = useRef<{ x: number; y: number } | null>(null);
  const overlayComposingRef = useRef(false);
  const [overlayDraftEmpty, setOverlayDraftEmpty] = useState(true);

  function overlayTextScale() {
    return sheetOverlayTextScale(cardSizeRef.current.w);
  }

  function overlayDisplayHtml(ov: Extract<SheetOverlay, { kind: "text" }>) {
    return mapRichHtmlFontSizes(richHtmlForTextBox(ov), overlayTextScale());
  }

  function beginOverlayTextEdit(id: string, caret?: { x: number; y: number }) {
    // 配置／編集開始の直後に残った 1 打目でダブルタップ判定しない
    lastTap.current = null;
    overlayCaretPointRef.current = caret ?? null;
    overlayComposingRef.current = false;
    const current = overlaysRef.current.find((o) => o.id === id);
    setOverlayDraftEmpty(!(current && current.kind === "text" && current.text.trim()));
    setEditingOverlayId(id);
    // 編集開始直後、実機キーボードが開き切るまでの一瞬の viewport のチラつきで
    // （空文字のまま）即終了→削除されてしまわないようガードする
    touchOverlayFormatBar();
  }

  function keepOverlayTextFocus() {
    const el = overlayTextRef.current;
    if (!el) return;
    // 既にフォーカス中の focus() は iOS でキーボードが一瞬消える
    if (document.activeElement === el) return;
    el.focus({ preventScroll: true });
  }

  /** 書式バーで選択が消える前に退避 */
  const overlaySavedRangeRef = useRef<Range | null>(null);
  function rememberOverlaySelection() {
    rememberEditorSelection(overlaySavedRangeRef);
  }
  function restoreOverlaySelection() {
    restoreEditorSelection(overlaySavedRangeRef);
  }

  /** 書式バー連打中にキーボード誤閉じ → バー消滅を防ぐ */
  const overlayFormatBarGuardRef = useRef(0);
  const overlayFormatBarPointerDownRef = useRef(false);
  const overlayFormatBarFlushTimerRef = useRef<number | null>(null);
  /** サイズ／配置／色は DOM に即反映し、React 更新は指を離してから（再レンダーでキーボードが消えるのを防ぐ） */
  const pendingOverlayStyleRef = useRef<Partial<{ fontSize: number; align: TextAlign; textColor: string }>>({});
  const pendingOverlayHtmlRef = useRef<{ text: string; html: string } | null>(null);
  function touchOverlayFormatBar() {
    overlayFormatBarGuardRef.current = Date.now();
    holdVisualKeyboardOpen(FORMAT_BAR_GUARD_MS);
    keepOverlayTextFocus();
    // 連打継続中は flush を先送り
    if (overlayFormatBarFlushTimerRef.current != null) {
      window.clearTimeout(overlayFormatBarFlushTimerRef.current);
      overlayFormatBarFlushTimerRef.current = null;
    }
  }
  function overlayFormatBarGuarding() {
    return (
      overlayFormatBarPointerDownRef.current ||
      Date.now() - overlayFormatBarGuardRef.current < FORMAT_BAR_GUARD_MS
    );
  }
  function applyOverlayStyleDom(patch: Partial<{ fontSize: number; align: TextAlign; textColor: string }>) {
    const el = overlayTextRef.current;
    if (!el) return;
    if (typeof patch.fontSize === "number") {
      el.style.fontSize = `${sheetOverlayFontPx(patch.fontSize, cardSizeRef.current.w)}px`;
    }
    if (patch.align) el.style.textAlign = patch.align;
    // 文字色は選択／次入力のインライン span のみ。コンテナ全体色は触らない
  }
  function flushPendingOverlayEdits() {
    const id = editingOverlayIdRef.current;
    const pendingStyle = pendingOverlayStyleRef.current;
    const pendingHtml = pendingOverlayHtmlRef.current;
    pendingOverlayStyleRef.current = {};
    pendingOverlayHtmlRef.current = null;
    if (!id) return;
    if (Object.keys(pendingStyle).length === 0 && !pendingHtml) return;
    const next = overlaysRef.current.map((o) => {
      if (o.id !== id) return o;
      return {
        ...o,
        ...pendingStyle,
        ...(pendingHtml ?? {}),
      } as SheetOverlay;
    });
    onPatch({ overlays: next.length > 0 ? next : undefined });
  }

  useLayoutEffect(() => {
    if (!editingOverlayId) return;
    const el = overlayTextRef.current;
    if (!el) return;
    const ov = overlaysRef.current.find((o) => o.id === editingOverlayId);
    el.innerHTML =
      ov && ov.kind === "text"
        ? mapRichHtmlFontSizes(richHtmlForTextBox(ov), sheetOverlayTextScale(cardSizeRef.current.w))
        : "";
    el.style.fontSize = `${sheetOverlayFontPx(
      ov && ov.kind === "text" ? ov.fontSize : SHEET_OVERLAY_DEFAULT_FONT_SIZE,
      cardSizeRef.current.w,
    )}px`;
    el.focus({ preventScroll: true });
    const caret = overlayCaretPointRef.current;
    overlayCaretPointRef.current = null;
    if (caret) placeCaretFromClientPoint(el, caret.x, caret.y);
    else placeCaretAtEnd(el);
    setOverlayInlineFormat(queryInlineFormatState());
  }, [editingOverlayId]);

  useEffect(() => {
    if (!editingOverlayId) return;
    const sync = () => {
      setOverlayInlineFormat(queryInlineFormatState());
      const sel = window.getSelection();
      const el = overlayTextRef.current;
      if (sel && el && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
        rememberOverlaySelection();
      }
    };
    document.addEventListener("selectionchange", sync);
    return () => document.removeEventListener("selectionchange", sync);
  }, [editingOverlayId]);

  function finishOverlayTextEdit() {
    if (overlayFormatBarFlushTimerRef.current != null) {
      window.clearTimeout(overlayFormatBarFlushTimerRef.current);
      overlayFormatBarFlushTimerRef.current = null;
    }
    const editingEl = overlayTextRef.current;
    const editingId = editingOverlayIdRef.current;
    if (editingEl && editingId) {
      const scale = overlayTextScale();
      const logicalHtml = scale === 1 ? editingEl.innerHTML : mapRichHtmlFontSizes(editingEl.innerHTML, 1 / scale);
      const html = sanitizeRichHtml(logicalHtml);
      const text = plainTextFromRichHtml(html);
      const next = overlaysRef.current.map((o) =>
        o.id === editingId && o.kind === "text" ? { ...o, text, html } : o,
      );
      overlaysRef.current = next;
      onPatch({ overlays: next.length > 0 ? next : undefined });
    }
    flushPendingOverlayEdits();
    clearVisualKeyboardHold();
    overlayFormatBarPointerDownRef.current = false;
    overlayFormatBarGuardRef.current = 0;
    const id = editingOverlayIdRef.current;
    setEditingOverlayId(null);
    lastTap.current = null;
    placeTextDblTapArmedUntilRef.current = Date.now() + PLACE_TEXT_DBLTAP_IGNORE_AFTER_KB_MS;
    overlayTextRef.current?.blur();
    if (!id) return;
    const ov = overlaysRef.current.find((o) => o.id === id);
    if (ov?.kind === "text" && !ov.text.trim()) {
      const next = overlaysRef.current.filter((o) => o.id !== id);
      onPatch({ overlays: next.length > 0 ? next : undefined });
      setSelectedOverlayIds((ids) => ids.filter((x) => x !== id));
      setOverlayHandlesVisible(false);
    }
  }

  /** 編集中・キーボード表示中・下降直後は「置く」ダブルタップを無効化 */
  function placeTextDblTapAllowed() {
    if (editingOverlayId || keyboard.open) return false;
    if (Date.now() < placeTextDblTapArmedUntilRef.current) return false;
    return true;
  }

  function deleteSelectedOverlays() {
    if (!canEdit || selectedOverlayIds.length === 0) return;
    const drop = new Set(selectedOverlayIds);
    const next = overlaysRef.current.filter((o) => !drop.has(o.id));
    setOverlays(next);
    setSelectedOverlayIds([]);
    setOverlayHandlesVisible(false);
    if (editingOverlayId && drop.has(editingOverlayId)) setEditingOverlayId(null);
  }

  // 編集終了後、iOS がレイアウトビューポートを短いまま残して下に空白ができるのを直す
  const prevEditingOverlayIdRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevEditingOverlayIdRef.current;
    prevEditingOverlayIdRef.current = editingOverlayId;
    if (!prev || editingOverlayId) return;
    const timers = REPAIR_VIEWPORT_AFTER_EDIT_MS.map((ms) =>
      window.setTimeout(() => {
        if (!editingOverlayIdRef.current) repairIosLayoutViewport();
      }, ms),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [editingOverlayId]);

  // ドキュメントと同じ判定：キーボードが一度開いてから閉じたら編集終了。
  // （下の VV 判定はガード中に閉じられると取りこぼすことがあるため、こちらで確実に拾う）
  const docLikeKeyboardOpen = useVirtualKeyboardOpen(120);
  const docLikeKbSeenOpenRef = useRef(false);
  useEffect(() => {
    if (!editingOverlayId) {
      docLikeKbSeenOpenRef.current = false;
      return;
    }
    if (docLikeKeyboardOpen) {
      docLikeKbSeenOpenRef.current = true;
      return;
    }
    if (!docLikeKbSeenOpenRef.current) return;
    const timer = window.setTimeout(() => {
      if (!editingOverlayIdRef.current) return;
      if (overlayFormatBarPointerDownRef.current) return;
      docLikeKbSeenOpenRef.current = false;
      setViewportCovered(0);
      finishOverlayTextEdit();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [docLikeKeyboardOpen, editingOverlayId]);

  // iOS キーボード閉じボタンはフォーカスを残す。VV の覆いが減り始めた瞬間に終了。
  const overlayKeyboardWasOpenRef = useRef(false);
  const overlayKbPeakCoveredRef = useRef(0);
  /** 連打中の covered≤48 チラつきを「本当の閉じ」と誤認しないための持続タイマー */
  const mashGoneSinceRef = useRef<number | null>(null);
  useEffect(() => {
    if (keyboard.open) {
      keyboardWasOpenForPlaceRef.current = true;
      lastTap.current = null;
    } else if (keyboardWasOpenForPlaceRef.current) {
      keyboardWasOpenForPlaceRef.current = false;
      lastTap.current = null;
      placeTextDblTapArmedUntilRef.current = Date.now() + PLACE_TEXT_DBLTAP_IGNORE_AFTER_KB_MS;
    }
  }, [keyboard.open]);
  useEffect(() => {
    if (!editingOverlayId) {
      overlayKeyboardWasOpenRef.current = false;
      overlayKbPeakCoveredRef.current = 0;
      mashGoneSinceRef.current = null;
      setViewportCovered(0);
      return;
    }
    if (keyboard.open) {
      overlayKeyboardWasOpenRef.current = true;
      mashGoneSinceRef.current = null;
      return;
    }
    if (!overlayKeyboardWasOpenRef.current) return;
    // 連打中の open チラつきは無視（フォーカス復帰）。本当の閉じは VV 側の持続判定に任せる
    if (overlayFormatBarPointerDownRef.current || overlayFormatBarGuarding()) {
      overlayKeyboardWasOpenRef.current = true;
      holdVisualKeyboardOpen(FORMAT_BAR_GUARD_MS);
      keepOverlayTextFocus();
      return;
    }
    // ガード外で open=false → 即終了
    clearVisualKeyboardHold();
    overlayKeyboardWasOpenRef.current = false;
    overlayKbPeakCoveredRef.current = 0;
    mashGoneSinceRef.current = null;
    finishOverlayTextEdit();
  }, [keyboard.open, editingOverlayId]);

  // visualViewport: 表示は live covered。連打中の一瞬の covered=0 では終了もバー消滅もしない。
  useEffect(() => {
    if (!editingOverlayId) return;
    const vv = window.visualViewport;
    if (!vv) return;
    let mashGoneTimer: number | null = null;
    const coveredPx = () =>
      Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    const endEditNow = () => {
      if (!editingOverlayIdRef.current) return;
      if (mashGoneTimer != null) {
        window.clearTimeout(mashGoneTimer);
        mashGoneTimer = null;
      }
      mashGoneSinceRef.current = null;
      clearVisualKeyboardHold();
      overlayFormatBarPointerDownRef.current = false;
      overlayFormatBarGuardRef.current = 0;
      overlayKeyboardWasOpenRef.current = false;
      overlayKbPeakCoveredRef.current = 0;
      setViewportCovered(0);
      finishOverlayTextEdit();
    };
    const onViewport = () => {
      if (!editingOverlayIdRef.current) return;
      const covered = coveredPx();
      const mashGuarding =
        overlayFormatBarPointerDownRef.current || overlayFormatBarGuarding();

      if (covered > overlayKbPeakCoveredRef.current) {
        overlayKbPeakCoveredRef.current = covered;
      }
      const peak = overlayKbPeakCoveredRef.current;

      if (mashGuarding) {
        if (peak > 80) overlayKeyboardWasOpenRef.current = true;
        holdVisualKeyboardOpen(FORMAT_BAR_GUARD_MS);
        // 連打中: バーをアンマウントしない（covered の一瞬低下でキーボードが死ぬ）
        if (covered > 48) {
          mashGoneSinceRef.current = null;
          if (mashGoneTimer != null) {
            window.clearTimeout(mashGoneTimer);
            mashGoneTimer = null;
          }
          setViewportCovered(covered);
          if (covered > 80) {
            overlayKbPeakCoveredRef.current = Math.max(peak, covered);
          }
        } else if (peak > 80) {
          // 一瞬の 0 は無視。閉じボタンなら低 covered が続くので遅延終了
          // （キーボードが一度も開いていない＝まだ上昇中なら閉じ判定しない）
          if (mashGoneSinceRef.current == null) {
            mashGoneSinceRef.current = Date.now();
          }
          if (mashGoneTimer == null) {
            mashGoneTimer = window.setTimeout(() => {
              mashGoneTimer = null;
              if (!editingOverlayIdRef.current) return;
              if (coveredPx() > 48) {
                mashGoneSinceRef.current = null;
                return;
              }
              // 持続して消えている → 本当の閉じ（表示も落とす）
              setViewportCovered(0);
              endEditNow();
            }, 220);
          }
        }
        return;
      }

      // ガード外: live covered でバー／完了を即切替
      mashGoneSinceRef.current = null;
      if (mashGoneTimer != null) {
        window.clearTimeout(mashGoneTimer);
        mashGoneTimer = null;
      }
      setViewportCovered(covered);

      if (overlayKeyboardWasOpenRef.current && covered <= 48) {
        endEditNow();
        return;
      }

      const dismissing = peak >= 120 && covered <= peak - 40;
      if (overlayKeyboardWasOpenRef.current && dismissing) {
        endEditNow();
        return;
      }
      if (covered > 80) overlayKeyboardWasOpenRef.current = true;
    };
    onViewport();
    vv.addEventListener("resize", onViewport);
    vv.addEventListener("scroll", onViewport);
    return () => {
      vv.removeEventListener("resize", onViewport);
      vv.removeEventListener("scroll", onViewport);
      if (mashGoneTimer != null) window.clearTimeout(mashGoneTimer);
    };
  }, [editingOverlayId]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = () => {
      // 編集中にカード寸法が変わると iOS がフォーカス中キーボードを切る
      if (editingOverlayIdRef.current) return;
      // 拡大中は基準サイズを凍結
      if (cardZoomRef.current > 1.01) return;
      // 画面に収まる基準サイズ（zoom=1）
      const maxW = Math.max(0, stage.clientWidth - 24);
      const maxH = Math.max(0, stage.clientHeight - 24);
      if (maxW < 2 || maxH < 2) return;
      let nextW = maxW;
      let nextH = nextW / sheetRatio;
      if (nextH > maxH) {
        nextH = maxH;
        nextW = nextH * sheetRatio;
      }
      const w = Math.floor(nextW);
      const h = Math.round(w / sheetRatio);
      setCardSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    window.addEventListener("orientationchange", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("orientationchange", update);
    };
  }, [sheetRatio]);

  // 用紙を開いた／フィットしたときはカードを画面中央へ
  useEffect(() => {
    if (cardSize.w <= 0 || cardSize.h <= 0) return;
    if (cardZoomRef.current > 1.01) return;
    if (editingOverlayIdRef.current) return;
    const stage = stageRef.current;
    if (!stage) return;
    setSheetPan({
      x: (stage.clientWidth - cardSize.w) / 2,
      y: (stage.clientHeight - cardSize.h) / 2,
    });
  }, [cardSize.w, cardSize.h]);

  /**
   * キーボードでテキストが隠れたら、見えるまでカードを上へ一度だけずらす。
   * 連打で transform をいじると iOS がキーボードを切るので settled 後に一回だけ。
   */
  const sheetKbLiftAppliedRef = useRef(0);
  useEffect(() => {
    if (!editingOverlayId) {
      if (sheetKbLiftAppliedRef.current !== 0) {
        const lift = sheetKbLiftAppliedRef.current;
        sheetKbLiftAppliedRef.current = 0;
        setSheetPan((p) => ({ ...p, y: p.y + lift }));
      }
      return;
    }
    if (!keyboard.open) {
      if (sheetKbLiftAppliedRef.current !== 0) {
        const lift = sheetKbLiftAppliedRef.current;
        sheetKbLiftAppliedRef.current = 0;
        setSheetPan((p) => ({ ...p, y: p.y + lift }));
      }
      return;
    }
    if (!keyboard.settled) return;
    if (sheetKbLiftAppliedRef.current !== 0) return;

    const el = overlayTextRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vv = window.visualViewport;
    const visibleBottom = vv ? visualViewportClientBottom() : window.innerHeight - keyboard.inset;
    // 書式バー分を空けて、打つ場所がキーボード／バーの上に来るようにする
    const formatBarH = 56;
    const margin = 12;
    const limitY = visibleBottom - formatBarH - margin;
    const overflow = rect.bottom - limitY;
    if (overflow <= 8) return;

    const lift = Math.ceil(overflow);
    sheetKbLiftAppliedRef.current = lift;
    holdVisualKeyboardOpen(FORMAT_BAR_GUARD_MS);
    setSheetPan((p) => ({ ...p, y: p.y - lift }));
    window.requestAnimationFrame(() => {
      keepOverlayTextFocus();
      window.requestAnimationFrame(() => keepOverlayTextFocus());
    });
  }, [editingOverlayId, keyboard.open, keyboard.settled, keyboard.inset]);

  function clampSheetZoom(z: number) {
    return Math.min(SHEET_CARD_MAX_ZOOM, Math.max(SHEET_CARD_MIN_ZOOM, z));
  }

  function applySheetView(nextZoom: number, nextPan: { x: number; y: number }) {
    const z = clampSheetZoom(nextZoom);
    setCardZoom(z);
    setSheetPan(nextPan);
  }

  function beginSheetPinch() {
    const pts = [...sheetPointersRef.current.values()];
    if (pts.length < 2) return;
    const midX = (pts[0]!.x + pts[1]!.x) / 2;
    const midY = (pts[0]!.y + pts[1]!.y) / 2;
    const rect = stageRef.current?.getBoundingClientRect();
    sheetPinchRef.current = {
      dist: Math.max(1, Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y)),
      zoom: cardZoomRef.current,
      panX: sheetPanRef.current.x,
      panY: sheetPanRef.current.y,
      midX: midX - (rect?.left ?? 0),
      midY: midY - (rect?.top ?? 0),
    };
    sheetPinchSnappedRef.current = false;
    sheetPanDragRef.current = null;
    overlayDrag.current = null;
  }

  /** ピンチ中心を基準にズーム（作業スペースと同じ） */
  function applySheetPinchZoom(
    pinch: NonNullable<typeof sheetPinchRef.current>,
    midX: number,
    midY: number,
    nextZoom: number,
  ) {
    const worldX = (pinch.midX - pinch.panX) / pinch.zoom;
    const worldY = (pinch.midY - pinch.panY) / pinch.zoom;
    applySheetView(nextZoom, {
      x: midX - worldX * nextZoom,
      y: midY - worldY * nextZoom,
    });
  }

  /**
   * カードを指で縮めていくと、ある程度の縮小率でクイッと止まって固定される（ロイロノート風）。
   * そこからさらに縮めようとする（指をもっと近づける）とカードの外の世界＝キャンバスへ戻る。
   * 逆に指を開き直せば普通にズームへ復帰する。
   */
  function updateSheetPinch() {
    const pinch = sheetPinchRef.current;
    const pts = [...sheetPointersRef.current.values()];
    if (!pinch || pts.length < 2) return;
    const rect = stageRef.current?.getBoundingClientRect();
    const midX = (pts[0]!.x + pts[1]!.x) / 2 - (rect?.left ?? 0);
    const midY = (pts[0]!.y + pts[1]!.y) / 2 - (rect?.top ?? 0);
    const dist = Math.max(1, Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y));

    if (sheetPinchSnappedRef.current) {
      const snapDist = Math.max(1, sheetPinchSnapDistRef.current);
      if (dist / snapDist < SHEET_CARD_EXIT_PINCH_RATIO) {
        // さらに縮め続けた → カードを閉じて外の世界（キャンバス）へ
        sheetPinchRef.current = null;
        sheetPinchSnappedRef.current = false;
        onClose();
        return;
      }
      if (dist < snapDist) {
        // スナップ位置のまま、クイッと止まった感触を保つ
        return;
      }
      // 指を開き直した → スナップ解除して通常ズームに復帰（この基準点から滑らかに続ける）
      sheetPinchSnappedRef.current = false;
      pinch.dist = dist;
      pinch.zoom = SHEET_CARD_SNAP_ZOOM;
      pinch.panX = sheetPanRef.current.x;
      pinch.panY = sheetPanRef.current.y;
      pinch.midX = midX;
      pinch.midY = midY;
      return;
    }

    const rawZoom = pinch.zoom * (dist / pinch.dist);
    if (rawZoom <= SHEET_CARD_SNAP_ZOOM) {
      sheetPinchSnappedRef.current = true;
      sheetPinchSnapDistRef.current = dist;
      triggerSheetSnapPulse();
      applySheetPinchZoom(pinch, midX, midY, SHEET_CARD_SNAP_ZOOM);
      return;
    }
    applySheetPinchZoom(pinch, midX, midY, clampSheetZoom(rawZoom));
  }

  /** capture でポインタを拾う（オーバーレイの stopPropagation でもピンチできるように） */
  function onStagePointerDownCapture(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    sheetPointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (editingOverlayIdRef.current) return;
    if (sheetPointersRef.current.size >= 2) beginSheetPinch();
  }

  function onStagePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    if (editingOverlayIdRef.current) return;
    if (sheetPointersRef.current.size >= 2 || sheetPinchRef.current) return;
    const target = event.target as HTMLElement;
    if (target.closest("[data-overlay-node]") || target.closest("[data-overlay-handle]")) return;
    // 挿入ツール未選択時は1本指でパン（作業スペースの掴んで移動）
    if (!editTool) {
      sheetPanDragRef.current = {
        startX: event.clientX,
        startY: event.clientY,
        panX: sheetPanRef.current.x,
        panY: sheetPanRef.current.y,
      };
    }
  }

  function onStagePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (sheetPointersRef.current.has(event.pointerId)) {
      sheetPointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    if (editingOverlayIdRef.current) return;
    if (sheetPinchRef.current && sheetPointersRef.current.size >= 2) {
      updateSheetPinch();
      return;
    }
    const drag = sheetPanDragRef.current;
    if (!drag || sheetPointersRef.current.size !== 1) return;
    applySheetView(cardZoomRef.current, {
      x: drag.panX + (event.clientX - drag.startX),
      y: drag.panY + (event.clientY - drag.startY),
    });
  }

  function onStagePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    sheetPointersRef.current.delete(event.pointerId);
    if (sheetPointersRef.current.size < 2) {
      sheetPinchRef.current = null;
      // 指を離したらスナップ状態はリセット（ズーム自体はスナップ位置に固定されたまま）
      sheetPinchSnappedRef.current = false;
    }
    if (sheetPointersRef.current.size === 0) sheetPanDragRef.current = null;
  }

  function onStageWheel(event: React.WheelEvent<HTMLDivElement>) {
    if (!(event.ctrlKey || event.metaKey)) return;
    if (editingOverlayIdRef.current) return;
    event.preventDefault();
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const midX = event.clientX - rect.left;
    const midY = event.clientY - rect.top;
    const z = cardZoomRef.current;
    const nextZoom = clampSheetZoom(z * (event.deltaY > 0 ? 0.92 : 1.08));
    const worldX = (midX - sheetPanRef.current.x) / z;
    const worldY = (midY - sheetPanRef.current.y) / z;
    applySheetView(nextZoom, {
      x: midX - worldX * nextZoom,
      y: midY - worldY * nextZoom,
    });
  }

  function setOverlays(next: SheetOverlay[]) {
    overlaysRef.current = next;
    onPatch({ overlays: next.length > 0 ? next : undefined });
  }

  function patchOverlay(id: string, patch: Partial<SheetOverlay>) {
    setOverlays(overlaysRef.current.map((o) => (o.id === id ? ({ ...o, ...patch } as SheetOverlay) : o)));
  }

  function growOverlayTextBox(id: string, contentPx: number) {
    const cardH = cardSizeRef.current.h;
    if (!(cardH > 0) || !(contentPx > 0)) return;
    const ov = overlaysRef.current.find((o) => o.id === id);
    if (!ov || ov.kind !== "text") return;
    const needed = Math.min(100 - ov.y, (contentPx / cardH) * 100 + 0.6);
    if (needed <= ov.h + 0.2) return;
    patchOverlay(id, { h: needed });
  }

  function commitOverlayEditorHtml(el: HTMLElement, id: string) {
    const scale = overlayTextScale();
    const logicalHtml = scale === 1 ? el.innerHTML : mapRichHtmlFontSizes(el.innerHTML, 1 / scale);
    const html = sanitizeRichHtml(logicalHtml);
    const text = plainTextFromRichHtml(html);
    const pendingStyle = pendingOverlayStyleRef.current;
    pendingOverlayStyleRef.current = {};
    pendingOverlayHtmlRef.current = null;
    patchOverlay(id, { text, html, ...pendingStyle });
    growOverlayTextBox(id, el.scrollHeight);
    setOverlayInlineFormat(queryInlineFormatState());
  }

  // はみ出した文字が見切れないよう、表示中の枠も中身の高さまで伸ばす
  useLayoutEffect(() => {
    if (cardSize.h <= 0) return;
    const root = cardRef.current;
    if (!root) return;
    let next = overlaysRef.current;
    let changed = false;
    for (const ov of next) {
      if (ov.kind !== "text" || !ov.text.trim()) continue;
      const body = root.querySelector(`[data-overlay-text-body="${ov.id}"]`);
      if (!(body instanceof HTMLElement)) continue;
      if (body.scrollHeight <= body.clientHeight + 2) continue;
      const needed = Math.min(100 - ov.y, (body.scrollHeight / cardSize.h) * 100 + 0.6);
      if (needed <= ov.h + 0.2) continue;
      next = next.map((item) => (item.id === ov.id ? { ...item, h: needed } : item));
      changed = true;
    }
    if (changed) setOverlays(next);
  }, [cardSize.h, cardSize.w, overlays, editingOverlayId]);

  function cardLocalPoint(clientX: number, clientY: number) {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect || cardSize.w <= 0) return { x: 0, y: 0 };
    return {
      x: ((clientX - rect.left) / rect.width) * 100,
      y: ((clientY - rect.top) / rect.height) * 100,
    };
  }

  function placeTextAt(xPct: number, yPct: number) {
    const id = newBoardId("ovt");
    const frame = defaultSheetOverlayTextFrame(cardSizeRef.current.w, cardSizeRef.current.h, {
      x: xPct,
      y: yPct,
    });
    const overlay: SheetOverlay = {
      id,
      kind: "text",
      x: frame.x,
      y: frame.y,
      w: frame.w,
      h: frame.h,
      text: "",
      fontSize: SHEET_OVERLAY_DEFAULT_FONT_SIZE,
      textColor: "#1A1A1A",
      align: "left",
    };
    setOverlays([...overlays, overlay]);
    setSelectedOverlayIds([id]);
    setOverlayHandlesVisible(false);
    // 1つ置いたら挿入ツールの選択を外す
    setEditTool(null);
    beginOverlayTextEdit(id);
  }

  function clearOverlayLongPress() {
    if (overlayLongPressTimer.current) {
      clearTimeout(overlayLongPressTimer.current);
      overlayLongPressTimer.current = null;
    }
  }

  type MovableSheetOverlay = Exclude<SheetOverlay, { kind: "pen" }>;

  /** 作業スペースと同じ：1タップ / ダブルタップ / 長押し */
  function beginOverlayPartPointer(
    event: ReactPointerEvent<Element>,
    ov: MovableSheetOverlay,
    clientX: number,
    clientY: number,
  ) {
    const pt = cardLocalPoint(clientX, clientY);
    setSelectedOverlayIds([ov.id]);
    setEditingOverlayId(null);
    overlayLongPressFiredRef.current = false;
    clearOverlayLongPress();
    overlayLongPressTimer.current = setTimeout(() => {
      overlayLongPressFiredRef.current = true;
      setOverlayHandlesVisible(true);
    }, 420);
    overlayDrag.current = {
      kind: "move-overlay",
      id: ov.id,
      startX: pt.x,
      startY: pt.y,
      origX: ov.x,
      origY: ov.y,
      moved: false,
    };
    (event.currentTarget as HTMLElement | SVGElement).setPointerCapture?.(event.pointerId);
  }

  function finishOverlayPartTap(ov: SheetOverlay, clientX: number, clientY: number) {
    if (overlayLongPressFiredRef.current) {
      setSelectedOverlayIds([ov.id]);
      setOverlayHandlesVisible(ov.kind !== "pen");
      overlayLongPressFiredRef.current = false;
      return;
    }
    const now = Date.now();
    const prev = lastOverlayTap.current;
    const isDouble =
      prev &&
      prev.id === ov.id &&
      now - prev.t < 380 &&
      Math.hypot(clientX - prev.x, clientY - prev.y) < 28;
    lastOverlayTap.current = { id: ov.id, t: now, x: clientX, y: clientY };

    if (ov.kind === "text") {
      // 動かさずタップしたら、すぐ文字を直せる
      setSelectedOverlayIds([ov.id]);
      setOverlayHandlesVisible(false);
      beginOverlayTextEdit(ov.id, { x: clientX, y: clientY });
      return;
    }

    if (isDouble) {
      // その他：ダブルタップで大きさ調整ハンドル
      setSelectedOverlayIds([ov.id]);
      setOverlayHandlesVisible(ov.kind !== "pen");
      return;
    }

    setSelectedOverlayIds([ov.id]);
    // 画像・図形・手書き：ワンタップは黄色選択のみ。ハンドルは長押し / ダブルタップ
    setOverlayHandlesVisible(false);
  }

  function onCardPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!canEdit || event.button !== 0) return;
    // ピンチ拡大中は図形描画などを開始しない
    if (sheetPointersRef.current.size > 1 || sheetPinchRef.current) return;
    const target = event.target as HTMLElement;
    if (target.closest("[data-overlay-node]") || target.closest("[data-overlay-handle]")) return;

    // 文字編集中はカード余白・背景タップを無視（キーボードを落とさない）
    if (editingOverlayId) return;

    const pt = cardLocalPoint(event.clientX, event.clientY);

    // 余白タップでリサイズモード解除
    clearOverlayLongPress();
    overlayLongPressFiredRef.current = false;

    // 文字ツール中は1タップで置いてすぐ書ける。何も選んでいないときは
    // パンと区別するため、これまで通りダブルタップで置く
    if (editTool === "text") {
      if (placeTextDblTapAllowed()) {
        event.preventDefault();
        placeTextAt(pt.x, pt.y);
      }
      lastTap.current = null;
      return;
    }

    if (!editTool) {
      const now = Date.now();
      const prev = lastTap.current;
      if (placeTextDblTapAllowed() && prev && now - prev.t < 450 && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 12) {
        // この指の後続の互換 mousedown が新しいテキストからフォーカスを奪わないように
        event.preventDefault();
        placeTextAt(pt.x, pt.y);
        lastTap.current = null;
        return;
      }
      if (placeTextDblTapAllowed()) {
        lastTap.current = { t: now, x: pt.x, y: pt.y };
      } else {
        lastTap.current = null;
      }
      setSelectedOverlayIds([]);
      setOverlayHandlesVisible(false);
      return;
    }

    if (editTool === "shape") {
      overlayDrag.current = { kind: "shape", startX: pt.x, startY: pt.y, curX: pt.x, curY: pt.y };
      setOverlayTick((n) => n + 1);
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      return;
    }

    if (editTool === "pen") {
      overlayDrag.current = { kind: "pen", points: [pt] };
      setOverlayTick((n) => n + 1);
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      return;
    }

    setSelectedOverlayIds([]);
    setOverlayHandlesVisible(false);
  }

  function onCardPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = overlayDrag.current;
    if (!drag) return;
    const pt = cardLocalPoint(event.clientX, event.clientY);
    if (drag.kind === "shape") {
      drag.curX = pt.x;
      drag.curY = pt.y;
      setOverlayTick((n) => n + 1);
      return;
    }
    if (drag.kind === "move-overlay") {
      const dx = pt.x - drag.startX;
      const dy = pt.y - drag.startY;
      if (Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4) {
        drag.moved = true;
        clearOverlayLongPress();
      }
      const ov = overlays.find((o) => o.id === drag.id);
      if (!ov || ov.kind === "pen") return;
      patchOverlay(drag.id, {
        x: Math.max(0, Math.min(100 - ov.w, drag.origX + dx)),
        y: Math.max(0, Math.min(100 - ov.h, drag.origY + dy)),
      } as Partial<SheetOverlay>);
      setOverlayTick((n) => n + 1);
      return;
    }
    if (drag.kind === "resize-overlay") {
      const dx = pt.x - drag.startX;
      const dy = pt.y - drag.startY;
      const min = 4;
      let x = drag.origX;
      let y = drag.origY;
      let w = drag.origW;
      let h = drag.origH;
      const handle = drag.handle;
      if (handle.includes("e")) w = drag.origW + dx;
      if (handle.includes("s")) h = drag.origH + dy;
      if (handle.includes("w")) {
        w = drag.origW - dx;
        x = drag.origX + dx;
      }
      if (handle.includes("n")) {
        h = drag.origH - dy;
        y = drag.origY + dy;
      }
      if (w < min) {
        if (handle.includes("w")) x = drag.origX + drag.origW - min;
        w = min;
      }
      if (h < min) {
        if (handle.includes("n")) y = drag.origY + drag.origH - min;
        h = min;
      }
      x = Math.min(100 - min, Math.max(0, x));
      y = Math.min(100 - min, Math.max(0, y));
      w = Math.min(100 - x, Math.max(min, w));
      h = Math.min(100 - y, Math.max(min, h));
      patchOverlay(drag.id, { x, y, w, h } as Partial<SheetOverlay>);
      setOverlayTick((n) => n + 1);
      return;
    }
    if (drag.kind === "pen") {
      const last = drag.points[drag.points.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 0.4) {
        drag.points.push(pt);
        setOverlayTick((n) => n + 1);
      }
    }
  }

  function onCardPointerUp(event?: ReactPointerEvent<HTMLDivElement>) {
    const drag = overlayDrag.current;
    overlayDrag.current = null;
    clearOverlayLongPress();
    if (!drag) {
      setOverlayTick((n) => n + 1);
      return;
    }
    if (drag.kind === "move-overlay") {
      if (!drag.moved) {
        const ov = overlaysRef.current.find((o) => o.id === drag.id);
        if (ov) {
          finishOverlayPartTap(ov, event?.clientX ?? 0, event?.clientY ?? 0);
        }
      }
      setOverlayTick((n) => n + 1);
      return;
    }
    if (drag.kind === "resize-overlay") {
      setOverlayTick((n) => n + 1);
      return;
    }
    if (drag.kind === "shape") {
      const x = Math.min(drag.startX, drag.curX);
      const y = Math.min(drag.startY, drag.curY);
      const w = Math.abs(drag.curX - drag.startX);
      const h = Math.abs(drag.curY - drag.startY);
      const tap = w < 2 && h < 2;
      const id = newBoardId("ovs");
      const overlay: SheetOverlay = {
        id,
        kind: "shape",
        shape: shapeKind,
        x: tap ? Math.max(0, drag.startX - 8) : x,
        y: tap ? Math.max(0, drag.startY - 8) : y,
        w: tap ? 16 : Math.max(4, w),
        h: tap ? 16 : Math.max(4, h),
        color: shapeColor,
      };
      setOverlays([...overlays, overlay]);
      setSelectedOverlayIds([id]);
      setOverlayHandlesVisible(true);
      // 1つ置いたら挿入ツールの選択を外す
      setEditTool(null);
      setOverlayTick((n) => n + 1);
      return;
    }
    if (drag.kind === "pen" && drag.points.length >= 2) {
      if (penEraser) {
        setOverlays(
          overlays.filter((o) => {
            if (o.kind !== "pen") return true;
            return !strokesNear(o.points, drag.points, 3.2);
          }),
        );
      } else {
        const id = newBoardId("ovp");
        setOverlays([
          ...overlays,
          { id, kind: "pen", points: drag.points, color: penColor, width: 2.2 },
        ]);
      }
      // 描いた直後は選択しない（黄色フラッシュ防止）
    }
    setOverlayTick((n) => n + 1);
  }

  void overlayTick;
  const shapePreview = overlayDrag.current?.kind === "shape" ? overlayDrag.current : null;
  const penPreview = overlayDrag.current?.kind === "pen" ? overlayDrag.current : null;

  function renderOverlayResizeHandles(ov: Extract<SheetOverlay, { kind: "text" | "image" | "shape" }>) {
    if (!canEdit || !overlayHandlesVisible || selectedOverlayIds.length !== 1 || selectedOverlayId !== ov.id) {
      return null;
    }
    const ovW = cardSize.w > 0 ? (ov.w / 100) * cardSize.w : 120;
    const ovH = cardSize.h > 0 ? (ov.h / 100) * cardSize.h : 80;
    return handlesForNode(cardZoom, ovW, ovH).map((handle) => (
      <button
        key={handle}
        type="button"
        data-overlay-handle
        data-board-ui
        aria-label={tx("サイズ変更", "Resize")}
        style={{ ...handleStyle(handle, cardZoom, ovW, ovH), cursor: handleCursor(handle) }}
        onPointerDown={(event) => {
          if (!canEdit || event.button !== 0) return;
          event.stopPropagation();
          const pt = cardLocalPoint(event.clientX, event.clientY);
          overlayDrag.current = {
            kind: "resize-overlay",
            id: ov.id,
            handle,
            startX: pt.x,
            startY: pt.y,
            origX: ov.x,
            origY: ov.y,
            origW: ov.w,
            origH: ov.h,
          };
          (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        }}
      >
        <HandleKnob zoom={cardZoom} nodeW={ovW} nodeH={ovH} />
      </button>
    ));
  }

  // iOS は fixed + bottom:0 が visualViewport に追従して縮み、キーボード下にジャンルが透ける。
  // bottom は使わず、VV 基準の高さ＋影レイヤーで隙間を塞ぐ（lvh だけだと縮んだまま残ることがある）。
  const workspaceDots = {
    backgroundImage: "radial-gradient(circle, #a1a1aa 1px, transparent 1px)",
    backgroundSize: "18px 18px",
  };

  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed left-0 right-0 top-0 z-[599] bg-zinc-200"
        style={{ ...workspaceShadowStyle, ...workspaceDots }}
      />
      <div
        data-board-ui
        className="moni-fade-in fixed left-0 right-0 top-0 z-[600] flex flex-col bg-zinc-200"
        style={workspaceCoverStyle}
        role="dialog"
        aria-modal="true"
        aria-label={tx("用紙を編集", "Edit sheet")}
      >
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-70" style={workspaceDots} />

      {/*
        作業スペースと同じ：translate + scale で指の位置を中心に拡大・パン。
        開いたときは中央。キーボード時はテキストが見えるまで上へずらす。
        完了／挿入は fixed ポータル。
      */}
      <div
        ref={stageRef}
        className="absolute inset-0 z-10 touch-none overflow-hidden overscroll-none"
        style={{ touchAction: "none" }}
        onPointerDownCapture={onStagePointerDownCapture}
        onPointerDown={onStagePointerDown}
        onPointerMove={onStagePointerMove}
        onPointerUp={onStagePointerUp}
        onPointerCancel={onStagePointerUp}
        onWheel={onStageWheel}
      >
            <div
              className="absolute left-0 top-0 origin-top-left will-change-transform"
              style={{
                width: cardSize.w > 0 ? cardSize.w : undefined,
                height: cardSize.h > 0 ? cardSize.h : undefined,
                transform: `translate(${sheetPan.x}px, ${sheetPan.y}px) scale(${cardZoom})`,
                // スナップした瞬間だけ短いトランジションで「クイッ」と止まる感触を出す
                transition: sheetSnapPulse ? `transform ${SHEET_CARD_SNAP_PULSE_MS}ms cubic-bezier(0.34, 1.56, 0.64, 1)` : "none",
                visibility: cardSize.w > 0 ? "visible" : "hidden",
              }}
            >
            <div
              ref={cardRef}
              data-sheet-card
              className="relative h-full w-full touch-none select-none overflow-visible rounded-2xl"
              style={{
                boxSizing: "border-box",
                WebkitUserSelect: "none",
                WebkitTouchCallout: "none",
                userSelect: "none",
              }}
              onPointerDown={onCardPointerDown}
              onPointerMove={onCardPointerMove}
              onPointerUp={(e) => onCardPointerUp(e)}
              onPointerCancel={(e) => onCardPointerUp(e)}
              onContextMenu={(e) => e.preventDefault()}
            >
              {/* 角丸は内側クリップで常に効かせる（編集中 overflow-visible でも角が消えない） */}
              <div
                className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
                style={{
                  backgroundColor: colors.bg,
                  border: `1px solid ${colors.border}`,
                  boxShadow: "2px 3px 0 rgba(0,0,0,0.08), 0 18px 40px rgba(0,0,0,0.14)",
                }}
                aria-hidden
              />
              <div className="pointer-events-none absolute inset-0 overflow-visible rounded-2xl">
                <svg className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
                  {overlays.map((ov) => {
                    if (ov.kind === "pen") {
                      const selected = selectedOverlayIds.includes(ov.id);
                      return (
                        <g key={ov.id}>
                          {selected ? (
                            <path
                              d={penToPath(ov.points)}
                              fill="none"
                              stroke={SELECTION_YELLOW}
                              strokeWidth={ov.width + 1.5}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              vectorEffect="non-scaling-stroke"
                              opacity={0.4}
                              strokeDasharray="2.5 2"
                            />
                          ) : null}
                          <path
                            d={penToPath(ov.points)}
                            fill="none"
                            stroke={ov.color}
                            strokeWidth={ov.width}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            vectorEffect="non-scaling-stroke"
                            className="pointer-events-auto"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              setSelectedOverlayIds([ov.id]);
                              setOverlayHandlesVisible(false);
                              setEditingOverlayId(null);
                            }}
                          />
                        </g>
                      );
                    }
                    if (ov.kind === "shape") {
                      return (
                        <g
                          key={ov.id}
                          transform={`translate(${ov.x}, ${ov.y})`}
                          className="pointer-events-auto"
                          data-overlay-node
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            beginOverlayPartPointer(e, ov, e.clientX, e.clientY);
                          }}
                        >
                          <ShapeGeometry
                            shape={ov.shape}
                            color={ov.color}
                            fill={ov.fill}
                            w={ov.w}
                            h={ov.h}
                            hairline
                          />
                        </g>
                      );
                    }
                    return null;
                  })}
                  {shapePreview ? (
                    <g
                      transform={`translate(${Math.min(shapePreview.startX, shapePreview.curX)}, ${Math.min(shapePreview.startY, shapePreview.curY)})`}
                    >
                      <ShapeGeometry
                        shape={shapeKind}
                        color={shapeColor}
                        w={Math.max(0.5, Math.abs(shapePreview.curX - shapePreview.startX))}
                        h={Math.max(0.5, Math.abs(shapePreview.curY - shapePreview.startY))}
                        dashed
                        hairline
                      />
                    </g>
                  ) : null}
                  {penPreview ? (
                    <path
                      d={penToPath(penPreview.points)}
                      fill="none"
                      stroke={penEraser ? "#F4F4F5" : penColor}
                      strokeWidth={penEraser ? 4 : 2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                      opacity={penEraser ? 0.55 : 1}
                    />
                  ) : null}
                </svg>

                {overlays.map((ov) => {
                  if (ov.kind === "shape") {
                    const selected = selectedOverlayIds.includes(ov.id);
                    if (!selected) return null;
                    return (
                      <div
                        key={`shape-handles-${ov.id}`}
                        className="pointer-events-none absolute"
                        style={{
                          left: `${ov.x}%`,
                          top: `${ov.y}%`,
                          width: `${ov.w}%`,
                          height: `${ov.h}%`,
                          // 作業スペースの図形と同じ黄色いリング
                          boxShadow: `0 0 0 ${3 / Math.max(0.05, cardZoom)}px ${SELECTION_YELLOW}, 0 0 0 ${6 / Math.max(0.05, cardZoom)}px ${SELECTION_YELLOW}40`,
                          borderRadius: 2,
                        }}
                      >
                        {/* 選択中はリングが SVG 図形の上に乗るので、ここから移動を開始する */}
                        <div
                          data-overlay-node
                          className="pointer-events-auto absolute inset-0 overflow-visible"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            beginOverlayPartPointer(e, ov, e.clientX, e.clientY);
                          }}
                        >
                          {renderOverlayResizeHandles(ov)}
                        </div>
                      </div>
                    );
                  }
                  if (ov.kind !== "text" && ov.kind !== "image") return null;
                  const selected = selectedOverlayIds.includes(ov.id);
                  if (ov.kind === "image") {
                    return (
                      <div
                        key={ov.id}
                        data-overlay-node
                        className={`pointer-events-auto absolute ${selected ? "overflow-visible" : "overflow-hidden"}`}
                        style={{
                          left: `${ov.x}%`,
                          top: `${ov.y}%`,
                          width: `${ov.w}%`,
                          height: `${ov.h}%`,
                          outline: selected
                            ? `${2 / Math.max(0.05, cardZoom)}px solid ${SELECTION_YELLOW}`
                            : undefined,
                          outlineOffset: 1 / Math.max(0.05, cardZoom),
                          borderRadius: 4,
                          WebkitTouchCallout: "none",
                          userSelect: "none",
                        }}
                        onContextMenu={(e) => e.preventDefault()}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          beginOverlayPartPointer(e, ov, e.clientX, e.clientY);
                        }}
                      >
                        <div className="h-full w-full overflow-hidden rounded">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={ov.url} alt="" className="h-full w-full object-cover" draggable={false} />
                        </div>
                        {renderOverlayResizeHandles(ov)}
                      </div>
                    );
                  }
                  const editing = editingOverlayId === ov.id;
                  // 書式バー連打中は pending を優先（親再レンダーで DOM 直書きが戻らないように）
                  const pendingStyle = editing ? pendingOverlayStyleRef.current : {};
                  const displayFontSize = pendingStyle.fontSize ?? ov.fontSize;
                  const displayAlign = pendingStyle.align ?? ov.align;
                  const displayColor = pendingStyle.textColor ?? ov.textColor;
                  const fontPx = sheetOverlayFontPx(displayFontSize, cardSize.w);
                  const hasRich = Boolean(ov.html);
                  const textStyle: CSSProperties = {
                    color: displayColor,
                    textAlign: displayAlign,
                    fontSize: fontPx,
                    lineHeight: SHEET_OVERLAY_TEXT_LINE_HEIGHT,
                    fontWeight: hasRich ? undefined : ov.bold ? 700 : 400,
                    fontStyle: hasRich ? undefined : ov.italic ? "italic" : "normal",
                    textDecoration: hasRich ? undefined : ov.underline ? "underline" : "none",
                  };
                  return (
                    <div key={ov.id} className="pointer-events-none absolute inset-0 overflow-visible">
                      <div
                        data-overlay-node
                        className={`pointer-events-auto absolute ${selected || editing ? "overflow-visible" : "overflow-hidden"} relative`}
                        style={{
                          left: `${ov.x}%`,
                          top: `${ov.y}%`,
                          width: `${ov.w}%`,
                          height: `${ov.h}%`,
                          border:
                            editing || selected
                              ? `${2 / Math.max(0.05, cardZoom)}px solid ${SELECTION_YELLOW}`
                              : "1px solid rgba(0,0,0,0.28)",
                          background: "transparent",
                          borderRadius: 4,
                          WebkitTouchCallout: "none",
                          WebkitUserSelect: editing ? "text" : "none",
                          userSelect: editing ? "text" : "none",
                        }}
                        onContextMenu={(e) => e.preventDefault()}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          if (editing) return;
                          beginOverlayPartPointer(e, ov, e.clientX, e.clientY);
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setSelectedOverlayIds([ov.id]);
                          setOverlayHandlesVisible(false);
                          beginOverlayTextEdit(ov.id, { x: e.clientX, y: e.clientY });
                        }}
                      >
                        {editing && canEdit && overlayDraftEmpty ? (
                          <span
                            aria-hidden
                            className="pointer-events-none absolute left-1.5 top-1 text-zinc-400"
                            style={{ fontSize: fontPx, lineHeight: SHEET_OVERLAY_TEXT_LINE_HEIGHT }}
                          >
                            {tx("文字を入力", "Type here")}
                          </span>
                        ) : null}
                        {editing && canEdit ? (
                          <div
                            ref={overlayTextRef}
                            data-overlay-text-body={ov.id}
                            contentEditable
                            autoCorrect="off"
                            autoCapitalize="off"
                            spellCheck={false}
                            lang="ja"
                            inputMode="text"
                            data-placeholder={tx("文字を入力", "Type here")}
                            data-form-type="other"
                            data-lpignore="true"
                            data-1p-ignore="true"
                            suppressContentEditableWarning
                            role="textbox"
                            aria-multiline
                            onCompositionStart={() => {
                              overlayComposingRef.current = true;
                              setOverlayDraftEmpty(false);
                            }}
                            onCompositionEnd={() => {
                              overlayComposingRef.current = false;
                              const el = overlayTextRef.current;
                              if (!el) return;
                              setOverlayDraftEmpty(!el.innerText.trim());
                              commitOverlayEditorHtml(el, ov.id);
                            }}
                            onInput={(event) => {
                              const el = overlayTextRef.current;
                              if (!el) return;
                              setOverlayDraftEmpty(!el.innerText.trim());
                              if (overlayComposingRef.current || event.nativeEvent.isComposing) {
                                growOverlayTextBox(ov.id, el.scrollHeight);
                                return;
                              }
                              commitOverlayEditorHtml(el, ov.id);
                            }}
                            onBlur={() => {
                              // 遅延なし。書式バー以外への blur は即編集終了。
                              // 連打中の一瞬 blur は必ず取り戻す（covered チラつきで finish しない）。
                              queueMicrotask(() => {
                                if (!editingOverlayIdRef.current) return;
                                const active = document.activeElement as HTMLElement | null;
                                if (active === overlayTextRef.current) return;
                                const onFormatBar = Boolean(
                                  active?.closest("[data-text-format-bar]"),
                                );
                                if (
                                  onFormatBar ||
                                  overlayFormatBarGuarding() ||
                                  visualKeyboardHoldOpenActive()
                                ) {
                                  holdVisualKeyboardOpen(FORMAT_BAR_GUARD_MS);
                                  keepOverlayTextFocus();
                                  return;
                                }
                                setViewportCovered(0);
                                finishOverlayTextEdit();
                              });
                            }}
                            className="sheet-overlay-text-editor h-full w-full whitespace-pre-wrap bg-transparent px-1.5 py-1 outline-none"
                            style={{ ...textStyle, touchAction: "manipulation", overflow: "hidden" }}
                            onPointerDown={(e) => e.stopPropagation()}
                          />
                        ) : (
                          <div
                            data-overlay-text-body={ov.id}
                            className="h-full w-full overflow-hidden whitespace-pre-wrap px-1.5 py-1"
                            style={textStyle}
                            {...(hasRich
                              ? { dangerouslySetInnerHTML: { __html: overlayDisplayHtml(ov) } }
                              : {})}
                          >
                            {!hasRich ? ov.text || <span className="text-zinc-400">{tx("テキスト", "Text")}</span> : null}
                          </div>
                        )}
                        {!editing ? renderOverlayResizeHandles(ov) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            </div>
      </div>

      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file || !canEdit) return;
          const reader = new FileReader();
          reader.onload = () => {
            const url = typeof reader.result === "string" ? reader.result : "";
            if (!url) return;
            void measureImageDisplaySize(url).then((size) => {
              const id = newBoardId("ovi");
              const wPct = 42;
              const hPct = Math.min(70, Math.max(12, (wPct * size.h) / Math.max(1, size.w)));
              setOverlays([
                ...overlays,
                {
                  id,
                  kind: "image",
                  x: Math.max(0, (100 - wPct) / 2),
                  y: Math.max(0, (100 - hPct) / 2),
                  w: wPct,
                  h: hPct,
                  url,
                },
              ]);
              setSelectedOverlayIds([id]);
              setOverlayHandlesVisible(true);
              setEditTool(null);
            });
          };
          reader.readAsDataURL(file);
        }}
      />

      {/* 完了は画面に固定。文字編集中も隠さない。挿入ツールだけ書式バー中はしまう */}
      {createPortal(
        <div
          className="pointer-events-none fixed inset-x-0 top-0 z-[650] flex flex-col pt-[max(0.75rem,env(safe-area-inset-top))]"
          data-board-ui
        >
          <div className="flex items-center justify-between gap-2 px-3 pb-1">
            <button
              type="button"
              onClick={() => {
                if (editingOverlayIdRef.current) finishOverlayTextEdit();
                onClose();
              }}
              className="pointer-events-auto inline-flex min-h-11 items-center gap-0.5 rounded-full bg-white px-3 text-sm font-semibold text-zinc-900 shadow-[0_8px_24px_rgba(0,0,0,0.12)] active:scale-95"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={2.25} />
              {tx("完了", "Done")}
            </button>
            {canEdit && showSheetChrome ? (
              <div className="pointer-events-auto flex items-center gap-2">
                <div className="flex items-center rounded-[20px] bg-white p-1 shadow-[0_8px_24px_rgba(0,0,0,0.12)]">
                  {(
                    [
                      { id: "text" as const, label: tx("文字", "Text") },
                      { id: "shape" as const, label: tx("図形", "Shape") },
                      { id: "photo" as const, label: tx("写真", "Photo") },
                      { id: "pen" as const, label: tx("手書き", "Pen") },
                    ]
                  ).map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      title={label}
                      aria-label={label}
                      disabled={id === "photo" && Boolean(uploading)}
                      onClick={() => {
                        if (id === "photo") {
                          photoInputRef.current?.click();
                          return;
                        }
                        setEditTool((prev) => (prev === id ? null : id));
                        setPenEraser(false);
                        setSelectedOverlayIds([]);
                        setOverlayHandlesVisible(false);
                      }}
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-full transition duration-200 active:scale-90 disabled:opacity-40 ${
                        editTool === id ? "bg-zinc-900 text-white" : "text-zinc-800"
                      }`}
                    >
                      {id === "text" ? <Type className="h-[18px] w-[18px]" strokeWidth={2.25} /> : null}
                      {id === "shape" ? <Shapes className="h-[18px] w-[18px]" strokeWidth={2.25} /> : null}
                      {id === "photo" ? <ImageIcon className="h-[18px] w-[18px]" strokeWidth={2.25} /> : null}
                      {id === "pen" ? <PenLine className="h-[18px] w-[18px]" strokeWidth={2.25} /> : null}
                    </button>
                  ))}
                </div>
                {selectedOverlayIds.length > 0 ? (
                  <button
                    type="button"
                    data-board-ui
                    onClick={deleteSelectedOverlays}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-rose-600 shadow-[0_8px_24px_rgba(0,0,0,0.12)] active:scale-95"
                    aria-label={tx("削除", "Delete")}
                  >
                    <Trash2 className="h-5 w-5" strokeWidth={2.25} />
                  </button>
                ) : null}
              </div>
            ) : (
              <span className="w-11" />
            )}
          </div>

          {canEdit && editTool === "shape" && showSheetChrome ? (
            <div className="flex justify-center px-3 pb-1">
              <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-white px-2 py-1 shadow-sm">
                {(
                  [
                    ["rect", Square],
                    ["circle", Circle],
                    ["triangle", Triangle],
                    ["line", Minus],
                  ] as const
                ).map(([kind, Icon]) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => setShapeKind(kind)}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${
                      shapeKind === kind ? "bg-zinc-100" : ""
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
                {SHAPE_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setShapeColor(color)}
                    className={`h-5 w-5 rounded-full border ${shapeColor === color ? "border-zinc-900" : "border-zinc-200"}`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {canEdit && editTool === "pen" && showSheetChrome ? (
            <div className="flex justify-center gap-1.5 px-3 pb-1">
              {SHAPE_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => {
                    setPenEraser(false);
                    setPenColor(color);
                  }}
                  className={`pointer-events-auto h-6 w-6 rounded-full border-2 ${
                    !penEraser && penColor === color ? "border-zinc-900" : "border-zinc-200"
                  }`}
                  style={{ backgroundColor: color }}
                  aria-label={tx("ペン色", "Pen color")}
                />
              ))}
              <button
                type="button"
                onClick={() => setPenEraser(true)}
                className={`pointer-events-auto inline-flex h-7 w-7 items-center justify-center rounded-full border-2 ${
                  penEraser ? "border-zinc-900 bg-zinc-100 text-zinc-900" : "border-zinc-200 text-zinc-600"
                }`}
                aria-label={tx("消しゴム", "Eraser")}
                title={tx("消しゴム", "Eraser")}
              >
                <Eraser className="h-3.5 w-3.5" strokeWidth={2.25} />
              </button>
            </div>
          ) : null}

          {canEdit && (editTool === "text" || !editTool) && showSheetChrome ? (
            <p className="sr-only" aria-live="polite">
              {editTool === "text"
                ? tx("カードをタップして文字を置く", "Tap the card to place text")
                : tx("「文字」を選んで、書きたい場所をタップ", "Choose Text, then tap where you want to write")}
            </p>
          ) : null}
        </div>,
        document.body,
      )}

      {/* 編集中は常に表示。iOS は bottom:0 でキーボード直上（transition なし） */}

      {showOverlayFormatBar && editingOverlayText
        ? createPortal(
            <div className="pointer-events-none" style={keyboard.dockStyle}>
              <SlidesTextFormatBar
                fontSize={editingOverlayText.fontSize}
                textColor={editingOverlayText.textColor}
                align={editingOverlayText.align}
                bold={overlayInlineFormat.bold}
                italic={overlayInlineFormat.italic}
                underline={overlayInlineFormat.underline}
                tx={tx}
                onChange={(patch) => {
                  overlayFormatBarPointerDownRef.current = true;
                  rememberOverlaySelection();
                  touchOverlayFormatBar();
                  restoreOverlaySelection();
                  // 未選択時のサイズ／配置。色・選択サイズは onInlineFormat
                  const { textColor: _ignoreColor, ...boxPatch } = patch;
                  void _ignoreColor;
                  applyOverlayStyleDom(boxPatch);
                  pendingOverlayStyleRef.current = {
                    ...pendingOverlayStyleRef.current,
                    ...boxPatch,
                  };
                  const sized = overlayTextRef.current;
                  if (sized) growOverlayTextBox(editingOverlayText.id, sized.scrollHeight);
                }}
                onInlineFormat={(command, value) => {
                  overlayFormatBarPointerDownRef.current = true;
                  rememberOverlaySelection();
                  touchOverlayFormatBar();
                  restoreOverlaySelection();
                  if (command === "fontSize" && value) {
                    const logical = Number(value);
                    const scaled = Number.isFinite(logical) ? logical * overlayTextScale() : Number(value);
                    applyInlineFormat(command, String(scaled));
                  } else {
                    applyInlineFormat(command, value);
                  }
                  rememberOverlaySelection();
                  const el = overlayTextRef.current;
                  if (el) {
                    const scale = overlayTextScale();
                    const logicalHtml = scale === 1 ? el.innerHTML : mapRichHtmlFontSizes(el.innerHTML, 1 / scale);
                    const html = sanitizeRichHtml(logicalHtml);
                    const text = plainTextFromRichHtml(html);
                    pendingOverlayHtmlRef.current = { text, html };
                    growOverlayTextBox(editingOverlayText.id, el.scrollHeight);
                    // foreColor / 選択 fontSize はインラインのみ（ボックス全体は変えない）
                  }
                  setOverlayInlineFormat(queryInlineFormatState());
                }}
                onKeepFocus={() => {
                  keepOverlayTextFocus();
                  restoreOverlaySelection();
                }}
                onInteract={() => {
                  overlayFormatBarPointerDownRef.current = true;
                  rememberOverlaySelection();
                  touchOverlayFormatBar();
                  restoreOverlaySelection();
                }}
                onInteractEnd={() => {
                  // 連打中は親へ flush しない（再レンダーで iOS キーボードが切れる）
                  touchOverlayFormatBar();
                  holdVisualKeyboardOpen(FORMAT_BAR_GUARD_MS);
                  if (overlayFormatBarFlushTimerRef.current != null) {
                    window.clearTimeout(overlayFormatBarFlushTimerRef.current);
                  }
                  overlayFormatBarFlushTimerRef.current = window.setTimeout(() => {
                    overlayFormatBarFlushTimerRef.current = null;
                    overlayFormatBarPointerDownRef.current = false;
                    flushPendingOverlayEdits();
                    keepOverlayTextFocus();
                  }, 420);
                }}
              />
            </div>,
            document.body,
          )
        : null}
      </div>
    </>
  );
}

/** ドキュメント（用紙モード）の書式バーと同じボタンの見た目 */
const FORMAT_BAR_BTN =
  "inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-md px-2 text-[15px] text-[#3c4043] transition hover:bg-[#f1f3f4]";
const FORMAT_BAR_BTN_ON = "bg-[#e8f0fe] text-[#174ea6]";

/** ドキュメント風：キーボード上に浮く横スクロール書式バー */
function SlidesTextFormatBar({
  fontSize,
  textColor,
  align,
  bold,
  italic,
  underline,
  tx,
  onChange,
  onInlineFormat,
  onKeepFocus,
  onInteract,
  onInteractEnd,
}: {
  fontSize: number;
  textColor: string;
  align: TextAlign;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  tx: (ja: string, en: string) => string;
  onChange: (
    patch: Partial<{
      fontSize: number;
      textColor: string;
      align: TextAlign;
    }>,
  ) => void;
  /** 選択範囲（またはこれから打つ文字）へのインライン装飾 */
  onInlineFormat?: (command: InlineFormatCommand, value?: string) => void;
  /** サイズ操作後にテキストエリアへフォーカスを戻す */
  onKeepFocus?: () => void;
  /** 連打中に編集終了しないためのガード更新 */
  onInteract?: () => void;
  onInteractEnd?: () => void;
}) {
  const [sizeEditing, setSizeEditing] = useState(false);
  const [sizeDraft, setSizeDraft] = useState(String(fontSize));
  const [colorOpen, setColorOpen] = useState(false);
  const [alignOpen, setAlignOpen] = useState(false);
  /** 親への連打更新を避けるため、表示用はローカルで持つ */
  const [localSize, setLocalSize] = useState(fontSize);
  const [localAlign, setLocalAlign] = useState(align);
  const [localColor, setLocalColor] = useState(textColor);
  const fontSizeRef = useRef(fontSize);
  fontSizeRef.current = localSize;
  const sizeRepeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const interactingRef = useRef(false);

  useEffect(() => {
    if (!interactingRef.current) {
      setLocalSize(fontSize);
      setLocalAlign(align);
      setLocalColor(textColor);
    }
  }, [fontSize, align, textColor]);

  useEffect(() => {
    if (!sizeEditing) setSizeDraft(String(localSize));
  }, [localSize, sizeEditing]);

  useEffect(
    () => () => {
      if (sizeRepeatRef.current) clearInterval(sizeRepeatRef.current);
    },
    [],
  );

  /** ボタンがフォーカスを奪ってキーボードが閉じるのを防ぐ */
  function keepEditingPointerDown(e: ReactPointerEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    interactingRef.current = true;
    onInteract?.();
    onKeepFocus?.();
  }

  function applySize(next: number) {
    fontSizeRef.current = next;
    setLocalSize(next);
    interactingRef.current = true;
    onInteract?.();
    // 選択中 → その範囲だけ。未選択 → ボックス全体
    if (onInlineFormat && editorHasTextSelection()) {
      onInlineFormat("fontSize", String(next));
    } else {
      onChange({ fontSize: next });
    }
    onKeepFocus?.();
  }

  function bumpSize(delta: number) {
    applySize(Math.min(96, Math.max(8, fontSizeRef.current + delta)));
  }

  function startSizeRepeat(delta: number) {
    if (sizeRepeatRef.current) clearInterval(sizeRepeatRef.current);
    bumpSize(delta);
    sizeRepeatRef.current = setInterval(() => bumpSize(delta), 90);
  }

  function stopSizeRepeat() {
    if (sizeRepeatRef.current) {
      clearInterval(sizeRepeatRef.current);
      sizeRepeatRef.current = null;
    }
    interactingRef.current = false;
    onInteractEnd?.();
    onKeepFocus?.();
  }

  function commitSize(raw: string) {
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n)) {
      setSizeDraft(String(localSize));
      setSizeEditing(false);
      onKeepFocus?.();
      return;
    }
    applySize(Math.min(96, Math.max(8, n)));
    setSizeEditing(false);
  }

  return (
    <div
      data-board-ui
      data-text-format-bar
      role="toolbar"
      aria-label={tx("文字の書式", "Text format")}
      // ドキュメント（用紙モード）と同じ、キーボード上に浮くカード型のバー
      className="pointer-events-auto mx-2 mb-2 overflow-hidden rounded-2xl border border-[#e3e6ea] bg-white shadow-[0_6px_24px_rgba(60,64,67,0.18)] sm:mx-auto sm:w-fit sm:max-w-[calc(100%-2rem)]"
      onPointerDown={(e) => {
        e.stopPropagation();
        const tag = (e.target as HTMLElement).tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA") e.preventDefault();
        onInteract?.();
        onKeepFocus?.();
      }}
      onPointerUp={() => onInteractEnd?.()}
      onPointerCancel={() => onInteractEnd?.()}
      onPointerLeave={(e) => {
        // バー外へドラッグで離した場合も解除
        if (e.buttons === 0) onInteractEnd?.();
      }}
      onTouchStart={(e) => {
        const tag = (e.target as HTMLElement).tagName;
        // iOS: touch でフォーカスが奪われるのを防ぐ
        if (tag !== "INPUT" && tag !== "TEXTAREA") e.preventDefault();
        onInteract?.();
        onKeepFocus?.();
      }}
      onTouchEnd={() => onInteractEnd?.()}
      onTouchCancel={() => onInteractEnd?.()}
    >
      {colorOpen ? (
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#e8eaed] px-2 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TEXT_COLOR_ORDER.map((color) => (
            <button
              key={color}
              type="button"
              onPointerDown={keepEditingPointerDown}
              onClick={() => {
                setLocalColor(color);
                interactingRef.current = true;
                if (onInlineFormat) {
                  onInlineFormat("foreColor", color);
                } else {
                  onChange({ textColor: color });
                }
                setColorOpen(false);
                interactingRef.current = false;
                onInteractEnd?.();
                window.requestAnimationFrame(() => onKeepFocus?.());
              }}
              className={`h-8 w-8 shrink-0 rounded-full border ${
                localColor.toLowerCase() === color.toLowerCase()
                  ? "border-[#1a73e8] ring-2 ring-[#1a73e8]/40"
                  : "border-[#dadce0]"
              }`}
              style={{ backgroundColor: color }}
              aria-label={tx("文字色", "Text color")}
            />
          ))}
        </div>
      ) : null}
      {alignOpen ? (
        <div className="flex items-center gap-0.5 border-b border-[#e8eaed] px-1.5 py-1">
          {(
            [
              ["left", AlignLeft, tx("左揃え", "Left")],
              ["center", AlignCenter, tx("中央揃え", "Center")],
              ["right", AlignRight, tx("右揃え", "Right")],
            ] as const
          ).map(([value, Icon, label]) => (
            <button
              key={value}
              type="button"
              title={label}
              onPointerDown={keepEditingPointerDown}
              onClick={() => {
                setLocalAlign(value);
                interactingRef.current = true;
                onChange({ align: value });
                interactingRef.current = false;
                setAlignOpen(false);
                onInteractEnd?.();
                window.requestAnimationFrame(() => onKeepFocus?.());
              }}
              className={`${FORMAT_BAR_BTN} ${localAlign === value ? FORMAT_BAR_BTN_ON : ""}`}
              aria-label={label}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>
      ) : null}
      <div className="flex items-center gap-0.5 overflow-x-auto px-1.5 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button
          type="button"
          onPointerDown={keepEditingPointerDown}
          onClick={() => {
            onInlineFormat?.("bold");
            window.requestAnimationFrame(() => onKeepFocus?.());
          }}
          className={`${FORMAT_BAR_BTN} ${bold ? FORMAT_BAR_BTN_ON : ""}`}
          aria-label={tx("太字", "Bold")}
        >
          <Bold className="h-4 w-4" strokeWidth={2.5} />
        </button>
        <button
          type="button"
          onPointerDown={keepEditingPointerDown}
          onClick={() => {
            onInlineFormat?.("italic");
            window.requestAnimationFrame(() => onKeepFocus?.());
          }}
          className={`${FORMAT_BAR_BTN} ${italic ? FORMAT_BAR_BTN_ON : ""}`}
          aria-label={tx("斜体", "Italic")}
        >
          <Italic className="h-4 w-4" strokeWidth={2.25} />
        </button>
        <button
          type="button"
          onPointerDown={keepEditingPointerDown}
          onClick={() => {
            onInlineFormat?.("underline");
            window.requestAnimationFrame(() => onKeepFocus?.());
          }}
          className={`${FORMAT_BAR_BTN} ${underline ? FORMAT_BAR_BTN_ON : ""}`}
          aria-label={tx("下線", "Underline")}
        >
          <Underline className="h-4 w-4" strokeWidth={2.25} />
        </button>

        <span className="mx-0.5 h-5 w-px shrink-0 bg-[#dadce0]" aria-hidden />

        <button
          type="button"
          onPointerDown={keepEditingPointerDown}
          onClick={() => {
            setColorOpen((v) => !v);
            setAlignOpen(false);
          }}
          className={`${FORMAT_BAR_BTN} flex-col ${colorOpen ? FORMAT_BAR_BTN_ON : ""}`}
          aria-label={tx("文字色", "Text color")}
        >
          <span className="text-[15px] font-semibold leading-none">A</span>
          <span className="mt-0.5 h-[3px] w-4 rounded-sm" style={{ backgroundColor: localColor }} />
        </button>

        {/* 文字色と配置のあいだ：− 数値 ＋ */}
        <div className="mx-0.5 flex shrink-0 items-center gap-1">
          <button
            type="button"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#dadce0] text-[#3c4043] active:bg-[#f1f3f4]"
            aria-label={tx("小さく", "Smaller")}
            onPointerDown={(e) => {
              keepEditingPointerDown(e);
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              startSizeRepeat(-1);
            }}
            onPointerUp={stopSizeRepeat}
            onPointerCancel={stopSizeRepeat}
            onLostPointerCapture={stopSizeRepeat}
            onClick={(e) => e.preventDefault()}
          >
            <Minus className="h-3.5 w-3.5" strokeWidth={2.5} />
          </button>
          {sizeEditing && !onKeepFocus ? (
            <input
              autoFocus
              inputMode="numeric"
              value={sizeDraft}
              onChange={(e) => setSizeDraft(e.target.value.replace(/[^\d]/g, ""))}
              onBlur={() => commitSize(sizeDraft)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitSize(sizeDraft);
                if (e.key === "Escape") {
                  setSizeDraft(String(localSize));
                  setSizeEditing(false);
                }
              }}
              className="h-8 w-10 rounded bg-zinc-100 text-center text-[14px] font-semibold text-zinc-900 outline-none"
            />
          ) : (
            <button
              type="button"
              onPointerDown={keepEditingPointerDown}
              onClick={() => {
                // キーボード維持モードでは数値入力を開かず、フォーカスを奪わない
                if (onKeepFocus) return;
                setSizeDraft(String(localSize));
                setSizeEditing(true);
              }}
              className="inline-flex h-8 min-w-[1.75rem] items-center justify-center px-0.5 text-[14px] font-semibold tabular-nums text-[#202124]"
            >
              {localSize}
            </button>
          )}
          <button
            type="button"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#dadce0] text-[#3c4043] active:bg-[#f1f3f4]"
            aria-label={tx("大きく", "Larger")}
            onPointerDown={(e) => {
              keepEditingPointerDown(e);
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              startSizeRepeat(1);
            }}
            onPointerUp={stopSizeRepeat}
            onPointerCancel={stopSizeRepeat}
            onLostPointerCapture={stopSizeRepeat}
            onClick={(e) => e.preventDefault()}
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
          </button>
        </div>

        <button
          type="button"
          title={tx("配置", "Align")}
          onPointerDown={keepEditingPointerDown}
          onClick={() => {
            setAlignOpen((v) => !v);
            setColorOpen(false);
          }}
          className={`${FORMAT_BAR_BTN} ${alignOpen ? FORMAT_BAR_BTN_ON : ""}`}
          aria-label={tx("配置", "Align")}
        >
          {localAlign === "center" ? (
            <AlignCenter className="h-4 w-4" />
          ) : localAlign === "right" ? (
            <AlignRight className="h-4 w-4" />
          ) : (
            <AlignLeft className="h-4 w-4" />
          )}
        </button>
      </div>
    </div>
  );
}

function PillIconButton({
  active,
  label,
  onClick,
  icon: Icon,
  disabled,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  icon: LucideIcon;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      data-board-ui
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`relative inline-flex h-12 w-[52px] items-center justify-center rounded-[20px] transition duration-200 active:scale-90 disabled:opacity-40 ${
        active ? "text-white" : "text-zinc-800 hover:bg-zinc-900/5"
      }`}
      aria-label={label}
    >
      {active ? (
        // 選んだ道具へ、黒い面がすべって移る
        <motion.span
          layoutId="board-active-tool"
          transition={{ type: "spring", stiffness: 480, damping: 36 }}
          className="absolute inset-0 rounded-[20px] bg-zinc-900"
          aria-hidden
        />
      ) : null}
      <Icon className="relative h-[22px] w-[22px]" aria-hidden strokeWidth={2} />
    </button>
  );
}

/** 写真アップロード後にキャンバスへ載せるヘルパー（元画像の縦横比を維持） */
export async function appendImageToBoard(
  board: IssueWorkspaceBoard,
  url: string,
  at?: { x: number; y: number },
): Promise<IssueWorkspaceBoard> {
  const size = await measureImageDisplaySize(url);
  const image: BoardImage = {
    id: newBoardId("img"),
    kind: "image",
    x: at?.x ?? 120 + (board.items.length % 4) * 24,
    y: at?.y ?? 120 + (board.items.length % 4) * 24,
    w: size.w,
    h: size.h,
    url,
    z: nextZ(board.items),
  };
  return { v: 1, items: [...board.items, image] };
}
