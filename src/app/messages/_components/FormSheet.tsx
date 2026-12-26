"use client";

import type { ReactNode } from "react";
import { ChevronLeft, X } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MISSION_CHIP_OFF, MISSION_CHIP_ON } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** iPhone の日付欄は枠より広がることがあるので、標準の見た目を外して幅を枠に合わせる */
const DATE_FIT =
  "[&:is([type=date],[type=datetime-local])]:min-h-11 [&:is([type=date],[type=datetime-local])]:appearance-none [&::-webkit-date-and-time-value]:text-left";

export const FIELD_CLASS =
  `${DATE_FIT} block min-w-0 max-w-full w-full rounded-xl bg-zinc-100 px-3.5 py-2.5 text-base text-zinc-900 outline-none placeholder:text-zinc-400 focus-visible:ring-2 focus-visible:ring-[#FF9600]`;

type SheetProps = {
  title: string;
  submitLabel: string;
  canSubmit: boolean;
  busy?: boolean;
  error?: string;
  /** 送信ボタンの下に出す、もう1つの選択肢 */
  secondary?: { label: string; disabled: boolean; onClick: () => void };
  /** 前の画面があるときだけ、戻るボタンを出す */
  onBack?: () => void;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
};

/** 縦のスクロールと拡大だけを許し、横には動かさない */
const VERTICAL_ONLY = "[touch-action:pan-y_pinch-zoom]";

/** 下から出る入力シート。送信ボタンは常に見える位置に固定する */
export function FormSheet({ title, submitLabel, canSubmit, busy, error, secondary, onBack, onClose, onSubmit, children }: SheetProps) {
  const { tx } = useI18n();
  return (
    <div
      className={`fixed inset-0 z-[80] flex items-end justify-center overflow-hidden bg-black/40 sm:items-center ${VERTICAL_ONLY}`}
      onClick={onClose}
      role="presentation"
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (canSubmit && !busy) onSubmit();
        }}
        className="flex max-h-[90%] w-full max-w-lg flex-col rounded-t-2xl bg-white sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-center justify-between py-2 pl-4 pr-2">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="-ml-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-zinc-900 active:bg-zinc-100"
              aria-label={tx("戻る", "Back")}
            >
              <ChevronLeft className="h-6 w-6" strokeWidth={1.75} />
            </button>
          ) : null}
          <h2 className="min-w-0 flex-1 truncate text-lg font-bold text-zinc-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-full text-zinc-500 active:bg-zinc-100"
            aria-label={tx("閉じる", "Close")}
          >
            <X className="h-6 w-6" strokeWidth={1.75} />
          </button>
        </div>
        <div className={`min-h-0 flex-1 space-y-5 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pb-4 pt-1 ${VERTICAL_ONLY}`}>{children}</div>
        <div className="shrink-0 border-t border-zinc-100 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          {error ? (
            <p role="alert" className="mb-2 text-sm text-red-600">
              {error}
            </p>
          ) : null}
          <DuoButton type="submit" fullWidth className="mb-1" disabled={!canSubmit || busy}>
            {busy ? tx("送信中…", "Sending…") : submitLabel}
          </DuoButton>
          {secondary ? (
            <button
              type="button"
              disabled={secondary.disabled || busy}
              onClick={secondary.onClick}
              className="mt-1 h-11 w-full rounded-xl text-[15px] font-semibold text-[#C76F00] active:bg-zinc-100 disabled:text-zinc-400"
            >
              {secondary.label}
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-zinc-900">{label}</legend>
      {children}
    </fieldset>
  );
}

/** 色はミッションタブの選択チップとそろえる */
type ChipsProps = {
  options: ReadonlyArray<{ value: string; label: string; icon?: ReactNode }>;
  selected: readonly string[];
  onToggle: (value: string) => void;
};

export function Chips({ options, selected, onToggle }: ChipsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = selected.includes(o.value);
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(o.value)}
            className={`inline-flex h-10 max-w-full select-none items-center gap-1.5 rounded-[11px] px-3.5 text-sm transition active:scale-[0.98] ${
              on ? MISSION_CHIP_ON : MISSION_CHIP_OFF
            }`}
          >
            {o.icon}
            <span className="truncate">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
