"use client";

import { Check } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  missionTitle: string;
  heading: string;
  note: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
};

/** ミッション提出前の確認。提出は取り消せないので、必ずここを通す。 */
export function MissionSubmitConfirmDialog({
  missionTitle,
  heading,
  note,
  confirmLabel,
  onCancel,
  onConfirm,
}: Props) {
  const { tx } = useI18n();
  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-zinc-900/40 p-5">
      <div
        role="alertdialog"
        aria-modal
        aria-labelledby="mission-confirm-title"
        aria-describedby="mission-confirm-note"
        className="w-full max-w-sm rounded-[24px] bg-white px-5 pb-5 pt-7 text-center shadow-[0_20px_40px_-12px_rgba(0,0,0,0.3)]"
      >
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FF9600] text-white ring-8 ring-[#FFF3E0]">
          <Check className="h-7 w-7" strokeWidth={3} aria-hidden />
        </span>
        <h2 id="mission-confirm-title" className="mt-5 text-[18px] font-black text-[#202124]">
          {heading}
        </h2>
        <p className="mt-1 line-clamp-2 text-[14px] font-medium text-[#202124]">「{missionTitle}」</p>
        <p id="mission-confirm-note" className="mt-2 text-[12px] text-[#5f6368]">
          {note}
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <DuoButton fullWidth onClick={onConfirm}>
            {confirmLabel}
          </DuoButton>
          <button
            type="button"
            onClick={onCancel}
            className="mt-1 min-h-11 w-full text-[14px] font-semibold text-[#5f6368] active:opacity-60"
          >
            {tx("やめる", "Cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
