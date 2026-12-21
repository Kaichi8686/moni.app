"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  open: boolean;
  goal?: string;
  stepTitle?: string;
  unfinishedIssueCount?: number;
  busy?: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
};

/** 達成確認。下からスライドするシート。 */
export function RoadmapAchieveConfirmDialog({
  open,
  goal,
  stepTitle,
  unfinishedIssueCount = 0,
  busy,
  error,
  onCancel,
  onConfirm,
}: Props) {
  const { tx } = useI18n();
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setClosing(false);
      setVisible(true);
      return;
    }
    if (!open && visible) {
      setClosing(true);
      const t = window.setTimeout(() => {
        setVisible(false);
        setClosing(false);
      }, 220);
      return () => window.clearTimeout(t);
    }
  }, [open, visible]);

  if (!visible) return null;

  const goalText = (goal ?? "").trim();
  const hasOpenIssues = unfinishedIssueCount > 0;
  const locked = Boolean(busy);

  function requestClose() {
    if (locked) return;
    onCancel();
  }

  return (
    <div
      className={`fixed inset-0 z-[200] flex items-end justify-center ${
        closing ? "roadmap-phase-sheet-root-out" : "roadmap-phase-sheet-root-in"
      }`}
      role="presentation"
    >
      <button
        type="button"
        className={`absolute inset-0 border-0 bg-black/40 ${
          closing ? "roadmap-phase-sheet-backdrop-out" : "roadmap-phase-sheet-backdrop-in"
        }`}
        aria-label={tx("閉じる", "Close")}
        onClick={requestClose}
      />
      <div
        className={`relative z-10 flex w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-[0_-12px_40px_rgba(0,0,0,0.15)] sm:mx-4 sm:mb-4 sm:rounded-2xl ${
          closing ? "roadmap-phase-sheet-panel-out" : "roadmap-phase-sheet-panel-in"
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="roadmap-achieve-confirm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-zinc-200 sm:hidden" aria-hidden />
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-zinc-100 px-4 py-3">
          <div className="min-w-0">
            <h2 id="roadmap-achieve-confirm-title" className="text-sm font-bold text-zinc-900">
              {tx("本当に達成してよいですか？", "Mark this as achieved?")}
            </h2>
            {stepTitle ? (
              <p className="mt-0.5 truncate text-[12px] font-medium text-zinc-500">{stepTitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-40"
            onClick={requestClose}
            disabled={locked}
            aria-label={tx("閉じる", "Close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 px-4 py-4">
          <div className="rounded-xl border border-orange-100 bg-orange-50/70 px-3 py-2.5">
            <p className="text-[11px] font-bold text-orange-900">
              {tx("この到達状態の目印", "How you’ll know it’s done")}
            </p>
            {goalText ? (
              <p className="mt-1 whitespace-pre-wrap text-sm font-semibold leading-relaxed text-zinc-900">
                {goalText}
              </p>
            ) : (
              <p className="mt-1 text-sm text-zinc-400">
                {tx("目印はまだ書かれていません", "No marker set yet")}
              </p>
            )}
          </div>

          {hasOpenIssues ? (
            <p
              className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm font-semibold leading-relaxed text-amber-900"
              role="status"
            >
              {tx(
                `この中間地点のミッションがまだ ${unfinishedIssueCount} 件終わっていません。それでも達成してよいですか？`,
                `${unfinishedIssueCount} issue${unfinishedIssueCount === 1 ? "" : "s"} on this waypoint are still unfinished. Mark as achieved anyway?`,
              )}
            </p>
          ) : (
            <p className="text-sm leading-relaxed text-zinc-600">
              {tx(
                "達成するとこの中間地点が進みます。内容を確認してから進めてください。",
                "Confirming will advance this waypoint. Double-check before continuing.",
              )}
            </p>
          )}

          {error ? (
            <p
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-center text-[12px] text-rose-800"
              role="alert"
            >
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 gap-2 border-t border-zinc-100 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            disabled={locked}
            onClick={requestClose}
            className="min-h-[44px] flex-1 rounded-xl border border-zinc-200 bg-white text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            {tx("キャンセル", "Cancel")}
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => void onConfirm()}
            className={`min-h-[44px] flex-1 rounded-xl text-sm font-semibold text-white disabled:opacity-50 ${
              hasOpenIssues ? "bg-amber-600 hover:bg-amber-700" : "bg-orange-500 hover:bg-orange-600"
            }`}
          >
            {busy ? tx("反映中…", "Updating…") : tx("達成する", "Achieve")}
          </button>
        </div>
      </div>
    </div>
  );
}
