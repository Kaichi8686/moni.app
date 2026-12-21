"use client";

import type { WhyOption } from "@/lib/why/types";

type Props = {
  options: WhyOption[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  multi?: boolean;
  maxSelect?: number;
  /** pair 用の大きめ2列グリッド */
  variant?: "list" | "grid";
  /** 問い画面向け。既定の16pxは変えない */
  labelSize?: "md" | "lg";
};

/** カードではなく区切り線付きの大きな行（または pair グリッド） */
export function WhyOptionList({
  options,
  selectedIds,
  onToggle,
  multi = false,
  maxSelect,
  variant = "list",
  labelSize = "md",
}: Props) {
  if (variant === "grid") {
    return (
      <ul className="grid grid-cols-2 gap-3">
        {options.map((opt) => {
          const selected = selectedIds.includes(opt.id);
          return (
            <li key={opt.id}>
              <button
                type="button"
                onClick={() => onToggle(opt.id)}
                className={`flex min-h-12 w-full items-center justify-center rounded-xl border px-3 py-4 text-center font-[family-name:var(--font-noto-serif-jp),serif] text-[20px] font-medium leading-snug transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)] ${
                  selected
                    ? "border-[var(--why-accent)] bg-[var(--why-surface)] text-[var(--why-text)]"
                    : "border-[var(--why-line)] bg-transparent text-[var(--why-text)] hover:bg-[var(--why-surface)]"
                }`}
              >
                {opt.label}
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <ul className="w-full">
      {options.map((opt, index) => {
        const selected = selectedIds.includes(opt.id);
        const atMax =
          multi &&
          typeof maxSelect === "number" &&
          !selected &&
          selectedIds.length >= maxSelect;
        const isLast = index === options.length - 1;

        return (
          <li key={opt.id}>
            <button
              type="button"
              disabled={atMax}
              onClick={() => onToggle(opt.id)}
              className={`flex min-h-12 w-full items-start gap-3 border-t border-[var(--why-line)] px-1 py-3.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--why-accent)] disabled:opacity-40 ${
                isLast ? "border-b border-[var(--why-line)]" : ""
              } ${selected ? "bg-[var(--why-surface)]/60" : "bg-transparent"}`}
            >
              <span
                aria-hidden
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                  selected
                    ? "border-[var(--why-accent)] bg-[var(--why-accent)]"
                    : "border-[var(--why-line)] bg-transparent"
                }`}
              >
                {selected ? (
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--why-bg)]" />
                ) : null}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={`block font-[family-name:var(--font-noto-jp),sans-serif] font-medium leading-snug text-[var(--why-text)] ${
                    labelSize === "lg" ? "text-[17px]" : "text-[16px]"
                  }`}
                >
                  {opt.label}
                </span>
                {opt.scene ? (
                  <span className="mt-1 block text-[13px] leading-snug text-[var(--why-muted)]">
                    {opt.scene}
                  </span>
                ) : null}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
