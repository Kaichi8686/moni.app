"use client";

import { Flag } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  open: boolean;
  waypointTitle: string;
  /** このまま向かう */
  onKeep: () => void;
  /** 見直す */
  onReview: () => void;
};

/**
 * ステップ達成直後（2ステップごと）に出す1問。
 * AIは使わず決まった文言。デフォルトは「このまま向かう」の1タップ。
 */
export function RoadmapWaypointCheckDialog({ open, waypointTitle, onKeep, onReview }: Props) {
  const { tx } = useI18n();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[220] flex items-end justify-center sm:items-center" role="presentation">
      <button
        type="button"
        className="absolute inset-0 border-0 bg-black/40"
        aria-label={tx("このまま向かう", "Keep going")}
        onClick={onKeep}
      />
      <div
        className="relative z-10 w-full max-w-lg rounded-t-2xl bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5 shadow-[0_-12px_40px_rgba(0,0,0,0.15)] sm:mx-4 sm:rounded-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="roadmap-waypoint-check-title"
      >
        <p className="text-[13px] font-semibold text-orange-600">{tx("おつかれさま！", "Nice work!")}</p>
        <h2 id="roadmap-waypoint-check-title" className="mt-1 text-[17px] font-semibold leading-snug text-zinc-950">
          {tx("中間地点に、まだ向かってる？", "Still heading to your waypoint?")}
        </h2>
        <div className="mt-3 flex items-start gap-2.5 border-y border-zinc-100 py-3">
          <Flag className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" aria-hidden />
          <p className="text-[14px] font-medium leading-relaxed text-zinc-800">{waypointTitle}</p>
        </div>
        <div className="mt-4 space-y-2">
          <button
            type="button"
            onClick={onKeep}
            autoFocus
            className="min-h-[46px] w-full rounded-xl bg-orange-500 text-[15px] font-semibold text-white transition hover:bg-orange-600 active:scale-[0.98] active:brightness-[0.85]"
          >
            {tx("このまま向かう", "Keep going")}
          </button>
          <button
            type="button"
            onClick={onReview}
            className="min-h-[46px] w-full rounded-xl text-[15px] font-semibold text-zinc-600 transition hover:bg-zinc-50 active:scale-[0.98] active:brightness-[0.85]"
          >
            {tx("見直す", "Review")}
          </button>
        </div>
      </div>
    </div>
  );
}
