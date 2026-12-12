"use client";

import { useEffect, useState } from "react";
import { Flag, History, MapPin, RefreshCw, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { PhaseStatus } from "@/lib/roadmap/types";

type Props = {
  open: boolean;
  index: number;
  title: string;
  goal?: string;
  status: PhaseStatus;
  onClose: () => void;
  /** いま向かっている中間地点か */
  isActive?: boolean;
  /** 書き直す前の文（新しい順） */
  history?: string[];
  /** 指定があるとき「見直す」を出す（未達成のみ） */
  onReview?: () => void;
  /** 指定があるとき「達成する」を出す（いま向かっている中間地点のみ） */
  onAchieve?: () => void;
};

/** 中間地点を開いたときのシート。概要・前の目印・見直す・達成する。 */
export function RoadmapWaypointPeekSheet({
  open,
  index,
  title,
  goal,
  status,
  onClose,
  isActive = false,
  history = [],
  onReview,
  onAchieve,
}: Props) {
  const { tx } = useI18n();
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const done = status === "completed";
  const goalText = (goal ?? "").trim();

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
        onClick={onClose}
      />
      <div
        className={`relative z-10 flex w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-[0_-12px_40px_rgba(0,0,0,0.15)] sm:mx-4 sm:mb-4 sm:rounded-2xl ${
          closing ? "roadmap-phase-sheet-panel-out" : "roadmap-phase-sheet-panel-in"
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="roadmap-waypoint-peek-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-zinc-200 sm:hidden" aria-hidden />
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-zinc-100 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wide text-zinc-400">
              {tx(`中間地点 ${index + 1}`, `Waypoint ${index + 1}`)}
            </p>
            <h2 id="roadmap-waypoint-peek-title" className="mt-0.5 text-sm font-bold text-zinc-900">
              {isActive && !done
                ? tx("いま向かっている中間地点", "The waypoint you’re heading to")
                : tx("中間地点の概要", "Waypoint overview")}
            </h2>
          </div>
          <button
            type="button"
            className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100"
            onClick={onClose}
            aria-label={tx("閉じる", "Close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 px-4 py-4">
          <div className="flex items-start gap-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 px-3.5 py-3">
            <span
              className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                done ? "bg-orange-500 text-white" : "bg-white text-zinc-600 ring-1 ring-zinc-200"
              }`}
            >
              {done ? <Flag className="h-4 w-4" aria-hidden /> : <MapPin className="h-4 w-4" aria-hidden />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold leading-snug text-zinc-950">{title}</p>
              <p className="mt-1 text-[12px] font-medium text-zinc-500">
                {done
                  ? tx("達成済み", "Completed")
                  : isActive
                    ? tx("いま向かっている到達状態", "Where you’re heading now")
                    : tx("まだ先の到達状態", "A later arrival state")}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-orange-100 bg-orange-50/70 px-3 py-2.5">
            <p className="text-[11px] font-bold text-orange-900">
              {tx("到達の目印", "Arrival marker")}
            </p>
            {goalText ? (
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-zinc-900">{goalText}</p>
            ) : (
              <p className="mt-1 text-sm text-zinc-400">
                {tx("目印はまだ書かれていません", "No marker set yet")}
              </p>
            )}
          </div>

          {history.length > 0 ? (
            <div>
              <p className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-400">
                <History className="h-3.5 w-3.5" aria-hidden />
                {tx("前の目印", "Earlier waypoints")}
              </p>
              <ul className="mt-1">
                {history.map((h, i) => (
                  <li key={`${h}-${i}`} className="border-b border-zinc-100 py-2 text-[13px] leading-relaxed text-zinc-500 last:border-b-0">
                    {h}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <p className="text-[13px] leading-relaxed text-zinc-500">
            {done
              ? tx("この中間地点はすでに通過しています。", "You’ve already passed this waypoint.")
              : isActive
                ? tx(
                    "進めてみて違うと感じたら、いつでも見直せます。",
                    "If it stops feeling right as you go, you can review it anytime.",
                  )
                : tx(
                    "いまは手前の到達状態に集中。ここへ来たときにもう一度開けます。",
                    "Focus on the nearer state for now. You can open this again when you get here.",
                  )}
          </p>
        </div>

        <div className="space-y-2 border-t border-zinc-100 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {!done && isActive && onAchieve ? (
            <button
              type="button"
              onClick={onAchieve}
              className="min-h-[44px] w-full rounded-xl bg-orange-500 text-sm font-semibold text-white transition hover:bg-orange-600 active:scale-[0.98] active:brightness-[0.85]"
            >
              {tx("この中間地点を達成する", "Mark this waypoint achieved")}
            </button>
          ) : null}
          {!done && onReview ? (
            <button
              type="button"
              onClick={onReview}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-orange-200 text-sm font-semibold text-orange-700 transition hover:bg-orange-50 active:scale-[0.98] active:brightness-[0.85]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden />
              {tx("見直す", "Review")}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-xl bg-zinc-100 text-sm font-semibold text-zinc-700"
          >
            {tx("とじる", "Close")}
          </button>
        </div>
      </div>
    </div>
  );
}
