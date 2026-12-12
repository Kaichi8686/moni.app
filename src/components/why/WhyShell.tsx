"use client";

import { ChevronLeft } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

type Props = {
  progress: number;
  onBack?: () => void;
  onPause?: () => void;
  hideChrome?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  /** 「これまでの選択」など、次へボタン上の補助 */
  footerNote?: ReactNode;
};

export function WhyShell({
  progress,
  onBack,
  onPause,
  hideChrome,
  children,
  footer,
  footerNote,
}: Props) {
  const rootStyle = {
    "--why-bg": "#F8F8F5",
    "--why-text": "#1E2430",
    "--why-muted": "#6B7280",
    "--why-line": "#E5E2D9",
    "--why-accent": "#EE7430",
    "--why-surface": "#FFFFFF",
    "--why-disabled-bg": "#D4D0C8",
    "--why-disabled-fg": "#8A857A",
    backgroundColor: "var(--why-bg)",
    color: "var(--why-text)",
  } as CSSProperties;

  return (
    <div className="why-root relative flex h-[100dvh] flex-col overflow-hidden" style={rootStyle}>
      <style>{`
        .why-root { color-scheme: light dark; }
        @media (prefers-color-scheme: dark) {
          .why-root {
            --why-bg: #14161C !important;
            --why-text: #F2F0EA !important;
            --why-muted: #9CA3AF !important;
            --why-line: #2A2E38 !important;
            --why-accent: #EE7430 !important;
            --why-surface: #1C1F28 !important;
            --why-disabled-bg: #3A3E48 !important;
            --why-disabled-fg: #8B909A !important;
          }
        }
      `}</style>

      {!hideChrome ? (
        <>
          <div className="absolute inset-x-0 top-0 z-30 h-[2px] bg-[var(--why-line)]" aria-hidden>
            <div
              className="h-full bg-[var(--why-text)] transition-[width] duration-500 ease-out motion-reduce:transition-none"
              style={{ width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` }}
            />
          </div>

          <header className="relative z-20 mx-auto flex w-full max-w-[520px] shrink-0 items-center justify-between px-6 pb-1 pt-[max(0.55rem,env(safe-area-inset-top))]">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label="戻る"
                className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-full text-[var(--why-text)] hover:bg-[var(--why-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)]"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={2} />
              </button>
            ) : (
              <span className="min-h-12 min-w-12" />
            )}
            {onPause ? (
              <button
                type="button"
                onClick={onPause}
                className="min-h-12 rounded-full px-3 text-[13px] font-medium text-[var(--why-muted)] hover:bg-[var(--why-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)]"
              >
                ひと休みする
              </button>
            ) : (
              <span className="min-h-12 min-w-12" />
            )}
          </header>
        </>
      ) : (
        <div className="absolute inset-x-0 top-0 z-30 h-[2px] bg-[var(--why-line)]" aria-hidden>
          <div
            className="h-full bg-[var(--why-text)] transition-[width] duration-500 ease-out motion-reduce:transition-none"
            style={{ width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` }}
          />
        </div>
      )}

      <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-[520px] flex-1 flex-col overflow-hidden px-6">
        {children}
      </div>

      {footer || footerNote ? (
        <div className="relative z-20 shrink-0 border-t border-[var(--why-line)] bg-[var(--why-bg)] px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto w-full max-w-[520px]">
            {footerNote}
            {footer}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function WhyPrimaryButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="mx-auto flex min-h-12 w-full items-center justify-center rounded-full px-6 text-[15px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)] enabled:active:scale-[0.99] disabled:cursor-not-allowed"
      style={{
        backgroundColor: disabled ? "var(--why-disabled-bg)" : "var(--why-accent)",
        color: disabled ? "var(--why-disabled-fg)" : "#FFFFFF",
      }}
    >
      {label}
    </button>
  );
}

export function WhyQuestionTitle({ children }: { children: ReactNode }) {
  return (
    <h1
      className="text-center font-[family-name:var(--font-noto-serif-jp),serif] font-medium text-[var(--why-text)]"
      style={{
        fontSize: "clamp(24px, 6vw, 30px)",
        lineHeight: 1.6,
        textWrap: "balance",
      }}
    >
      {children}
    </h1>
  );
}
