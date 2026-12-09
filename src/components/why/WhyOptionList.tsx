"use client";

import type { WhyOption } from "@/lib/why/types";

type Props = {
  options: WhyOption[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  multi?: boolean;
  maxSelect?: number;
};

/** カードではなく区切り線付きの大きな行。タップで左にマーク */
export function WhyOptionList({
  options,
  selectedIds,
  onToggle,
  multi = false,
  maxSelect,
}: Props) {
  return (
    <ul className="w-full divide-y divide-zinc-200/90 border-y border-zinc-200/90">
      {options.map((opt) => {
        const selected = selectedIds.includes(opt.id);
        const atMax =
          multi &&
          typeof maxSelect === "number" &&
          !selected &&
          selectedIds.length >= maxSelect;

        return (
          <li key={opt.id}>
            <button
              type="button"
              disabled={atMax}
              onClick={() => onToggle(opt.id)}
              className={`flex min-h-12 w-full items-center gap-3 px-1 py-3.5 text-left transition-colors disabled:opacity-40 ${
                selected ? "bg-[#fafaf8]" : "bg-transparent hover:bg-zinc-50/80"
              }`}
            >
              <span
                aria-hidden
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[12px] ${
                  selected
                    ? "border-[var(--startup-accent)] bg-[var(--startup-accent)] text-white"
                    : "border-zinc-300 text-transparent"
                }`}
              >
                {selected ? "✓" : "·"}
              </span>
              <span
                className={`font-[family-name:var(--font-noto-jp),sans-serif] text-[16px] leading-snug tracking-tight ${
                  selected ? "font-semibold text-zinc-900" : "font-medium text-zinc-700"
                }`}
              >
                {opt.label}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
