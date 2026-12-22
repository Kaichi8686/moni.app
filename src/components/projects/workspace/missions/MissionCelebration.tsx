"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Flame } from "lucide-react";
import { MissionProgressBar } from "@/components/projects/workspace/missions/MissionProgressBar";
import { MISSION_BTN_OUTLINE, MISSION_BTN_PRIMARY } from "@/components/projects/workspace/missions/missionStyles";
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

/** クリアしたとき下から出るシート */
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
    const grow = window.setTimeout(() => setShownDone(done), 320);
    return () => window.clearTimeout(grow);
  }, [done]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // ボタン操作のあとにだけ出すので、常にクライアント側で描画される
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[400]" role="dialog" aria-modal aria-labelledby="mission-clear-title">
      <button
        type="button"
        className={`absolute inset-0 bg-zinc-900/35 transition-opacity duration-200 ${entered ? "opacity-100" : "opacity-0"}`}
        aria-label={tx("閉じる", "Close")}
        onClick={onClose}
      />
      <div
        className={`absolute inset-x-0 bottom-0 mx-auto w-full max-w-xl rounded-t-[24px] bg-white px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2.5 text-center transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          entered ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="mx-auto h-[5px] w-9 rounded-full bg-zinc-200" aria-hidden />
        <span className="mx-auto mb-3 mt-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#FF9600] text-white ring-8 ring-[#FFF3E0]">
          <Check className="h-8 w-8" strokeWidth={3} aria-hidden />
        </span>
        <h2 id="mission-clear-title" className="text-[22px] font-black text-[#202124]">
          {allClear ? tx("ステップクリア！", "Step clear!") : tx("ナイス！クリア！", "Nice! Mission clear!")}
        </h2>
        <p className="mt-1 line-clamp-2 text-[13px] text-[#5f6368]">「{missionTitle}」</p>
        {total > 0 ? (
          <div className="mb-1 mt-[18px] text-left">
            <MissionProgressBar done={shownDone} total={total} />
          </div>
        ) : null}
        {streakDays >= 2 ? (
          <p className="mt-3 inline-flex items-center gap-1 text-[12px] text-[#E07F00]">
            <Flame className="h-3.5 w-3.5" aria-hidden />
            {tx(`${streakDays}日つづけて進めてる`, `${streakDays}-day streak`)}
          </p>
        ) : null}
        <div className="mt-[18px] flex flex-col gap-2">
          {hasNext ? (
            <button type="button" onClick={onNext} className={`${MISSION_BTN_PRIMARY} min-h-12 w-full text-[15px]`}>
              {tx("次のミッションへ", "Next mission")}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className={`${hasNext ? MISSION_BTN_OUTLINE : MISSION_BTN_PRIMARY} min-h-12 w-full text-[14px]`}
          >
            {tx("とじる", "Close")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
