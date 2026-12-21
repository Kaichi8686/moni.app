"use client";

import { createPortal } from "react-dom";
import type { CSSProperties, ReactNode } from "react";

const sheetVars = {
  "--why-bg": "#F8F8F5",
  "--why-text": "#1E2430",
  "--why-muted": "#6B7280",
  "--why-line": "#E5E2D9",
  "--why-accent": "#EE7430",
  "--why-surface": "#FFFFFF",
  "--why-disabled-bg": "#D4D0C8",
  "--why-disabled-fg": "#8A857A",
} as CSSProperties;

type Props = {
  open: boolean;
  position: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
};

/** 下から開く回答シート。マス②〜④でも再利用する前提 */
export function SlotSheet({ open, position, title, onClose, children, footer }: Props) {
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="why-sheet-root fixed inset-0 z-[90] flex items-end justify-center" style={sheetVars}>
      <style>{`
        @media (prefers-color-scheme: dark) {
          .why-sheet-root {
            --why-bg: #14161C !important;
            --why-text: #F2F0EA !important;
            --why-muted: #9CA3AF !important;
            --why-line: #2A2E38 !important;
            --why-surface: #1C1F28 !important;
            --why-disabled-bg: #3A3E48 !important;
            --why-disabled-fg: #8B909A !important;
          }
        }
      `}</style>
      <button
        type="button"
        aria-label="ボードに戻る"
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 flex max-h-[92dvh] w-full max-w-[520px] flex-col rounded-t-2xl bg-[var(--why-bg,#F8F8F5)] pb-[max(0.75rem,env(safe-area-inset-bottom))] text-[var(--why-text)]"
      >
        <div className="flex items-center justify-between px-5 pt-3">
          <p className="text-[12px] text-[var(--why-muted)]">{position}</p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 px-2 text-[13px] text-[var(--why-muted)]"
          >
            閉じる
          </button>
        </div>
        {title ? (
          <h2 className="px-5 font-[family-name:var(--font-noto-serif-jp),serif] text-[20px] leading-snug text-[var(--why-text)]">
            {title}
          </h2>
        ) : null}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">{children}</div>
        {footer ? <div className="px-5 pt-2">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
