"use client";

import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  progress: number;
  onBack?: () => void;
  onPause?: () => void;
  /** オープニング序盤など、クロムを隠す */
  hideChrome?: boolean;
  children: ReactNode;
  footer?: ReactNode;
};

export function WhyShell({
  progress,
  onBack,
  onPause,
  hideChrome,
  children,
  footer,
}: Props) {
  return (
    <div className="relative flex h-[100dvh] flex-col overflow-hidden bg-[#fafaf8] text-zinc-900">
      {!hideChrome ? (
        <>
          <div
            className="absolute inset-x-0 top-0 z-30 h-[2px] bg-zinc-200/80"
            aria-hidden
          >
            <div
              className="h-full bg-zinc-800 transition-[width] duration-500 ease-out motion-reduce:transition-none"
              style={{ width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` }}
            />
          </div>

          <header
            className="relative z-20 flex shrink-0 items-center justify-between px-3 pb-1 pt-[max(0.55rem,env(safe-area-inset-top))]"
          >
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                aria-label="戻る"
                className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-full text-zinc-700 hover:bg-zinc-100/80"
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
                className="min-h-12 rounded-full px-3 text-[13px] font-medium text-zinc-500 hover:bg-zinc-100/80 hover:text-zinc-700"
              >
                ひと休みする
              </button>
            ) : (
              <span className="min-h-12 min-w-12" />
            )}
          </header>
        </>
      ) : null}

      <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden px-5">
        {children}
      </div>

      {footer ? (
        <div className="relative z-20 shrink-0 border-t border-zinc-100/80 bg-[#fafaf8] px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          {footer}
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
      className="mx-auto flex min-h-12 w-full max-w-sm items-center justify-center rounded-full bg-[var(--startup-accent)] px-6 text-[15px] font-semibold text-white transition enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400 disabled:opacity-100"
    >
      {label}
    </button>
  );
}

export function WhyQuestionTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="font-[family-name:var(--font-noto-serif-jp),var(--font-display),serif] text-[1.65rem] font-medium leading-[1.35] tracking-tight text-zinc-900 sm:text-[1.85rem]">
      {children}
    </h1>
  );
}
