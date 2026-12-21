"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { IdeaStreakBadge } from "@/components/idea-garden/IdeaStreakBadge";
import { MissionProgressBar } from "@/components/projects/workspace/missions/MissionProgressBar";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { burstCelebration } from "@/lib/ui/confetti";

type Props = {
  missionTitle: string;
  done: number;
  total: number;
  streakDays: number;
  /** 次のミッションがあるとき「次のミッションへ」 */
  hasNext: boolean;
  onNext: () => void;
  onClose: () => void;
};

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

export function MissionCelebration({ missionTitle, done, total, streakDays, hasNext, onNext, onClose }: Props) {
  const { tx } = useI18n();
  const [entered, setEntered] = useState(false);
  const [shownDone, setShownDone] = useState(Math.max(0, done - 1));
  const allClear = total > 0 && done >= total;

  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true));
    if (!prefersReducedMotion()) burstCelebration();
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    // 少し遅らせてバーが伸びるのを見せる
    const grow = window.setTimeout(() => setShownDone(done), 260);
    return () => window.clearTimeout(grow);
  }, [done]);

  // ボタン操作のあとにだけ出すので、常にクライアント側で描画される
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[400] flex items-center justify-center p-5" role="dialog" aria-modal aria-labelledby="mission-clear-title">
      <button
        type="button"
        className={`absolute inset-0 bg-zinc-900/40 transition-opacity duration-200 ${entered ? "opacity-100" : "opacity-0"}`}
        aria-label={tx("閉じる", "Close")}
        onClick={onClose}
      />
      <div
        className={`relative w-full max-w-sm rounded-[26px] bg-white px-5 pb-5 pt-7 text-center shadow-[0_20px_40px_-10px_rgba(0,0,0,0.35)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          entered ? "scale-100 opacity-100" : "scale-90 opacity-0"
        }`}
      >
        <span className="mx-auto flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#FF9600] text-white shadow-[0_6px_0_#D97706] ring-[6px] ring-[#FFD84D]/70 ring-offset-[3px]">
          <Check className="h-10 w-10" strokeWidth={3.5} aria-hidden />
        </span>
        <h2 id="mission-clear-title" className="mt-5 text-[24px] font-black text-zinc-900">
          {allClear ? tx("ステップクリア！", "Step clear!") : tx("ナイス！クリア！", "Nice! Mission clear!")}
        </h2>
        <p className="mt-1 line-clamp-2 text-[13px] font-bold text-zinc-500">「{missionTitle}」</p>
        {total > 0 ? (
          <div className="mt-4">
            <MissionProgressBar done={shownDone} total={total} />
          </div>
        ) : null}
        {streakDays >= 2 ? (
          <div className="mt-4 flex justify-center">
            <IdeaStreakBadge days={streakDays} />
          </div>
        ) : null}
        <div className="mt-5 flex flex-col gap-3">
          {hasNext ? (
            <DuoButton fullWidth onClick={onNext}>
              {tx("次のミッションへ", "Next mission")}
            </DuoButton>
          ) : null}
          <DuoButton fullWidth tone={hasNext ? "zinc" : "orange"} onClick={onClose}>
            {tx("とじる", "Close")}
          </DuoButton>
        </div>
      </div>
    </div>,
    document.body,
  );
}
