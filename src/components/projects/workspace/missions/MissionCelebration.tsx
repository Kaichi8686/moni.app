"use client";

import { useEffect, useState } from "react";
import { Check, Flame } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionPips } from "@/components/projects/workspace/missions/MissionPips";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { burstCelebration, prefersReducedMotion } from "@/lib/ui/confetti";

type Props = {
  missionTitle: string;
  /** このミッションが進めたステップ。ステップ未設定なら null */
  step: { title: string; mark: string } | null;
  done: number;
  total: number;
  streakDays: number;
  /** まだ残っているとき「つぎをえらぶ」（どれからやるかは自分で決める） */
  hasNext: boolean;
  /** 全部クリアして「ここまでをふり返る」へ進めるとき */
  onCheckStep?: () => void;
  onNext: () => void;
  onClose: () => void;
};

/** ミッションをクリアしたとき。道を1歩進めて「何のためにやったか」を見せる */
export function MissionCelebration({
  missionTitle,
  step,
  done,
  total,
  streakDays,
  hasNext,
  onCheckStep,
  onNext,
  onClose,
}: Props) {
  const { tx } = useI18n();
  const [shownDone, setShownDone] = useState(Math.max(0, done - 1));
  const remaining = Math.max(0, total - done);
  const primary = onCheckStep
    ? { label: tx("ここまでをふり返る", "Look back so far"), run: onCheckStep }
    : hasNext
      ? { label: tx("つぎをえらぶ", "Pick the next one"), run: onNext }
      : { label: tx("とじる", "Close"), run: onClose };

  useEffect(() => {
    if (!prefersReducedMotion()) burstCelebration();
  }, []);

  useEffect(() => {
    // 少し遅らせて、1マス進むのを見せる
    const grow = window.setTimeout(() => setShownDone(done), 380);
    return () => window.clearTimeout(grow);
  }, [done]);

  return (
    <MissionSheet labelledBy="mission-clear-title" onClose={onClose} className="text-center">
      <span className="mx-auto mb-6 mt-7 flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#FF9600] text-white shadow-[0_6px_0_#D97706] outline-[5px] outline-offset-[5px] outline-[#FFD84D] outline-solid">
        <Check className="h-10 w-10" strokeWidth={3.4} aria-hidden />
      </span>
      <h2 id="mission-clear-title" className="text-[24px] font-black text-[#202124]">
        {step ? tx("ナイス！1歩すすんだ", "Nice! One step closer") : tx("ナイス！クリア！", "Nice! Mission clear!")}
      </h2>
      <p className="mt-1 line-clamp-2 text-[13px] text-[#5f6368]">「{missionTitle}」</p>
      {step && total > 0 ? (
        <>
          <div className="mt-5 flex items-center">
            <MissionPips done={shownDone} total={total} showMe highlight={shownDone === done} />
            <span
              className={`inline-flex h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-full px-1 text-[17px] font-extrabold tabular-nums transition-colors duration-300 ${
                shownDone >= total
                  ? "bg-[#FF9600] text-white shadow-[0_4px_0_#D97706]"
                  : "bg-white text-[#C76F00] shadow-[inset_0_0_0_2.5px_#FF9600]"
              }`}
              aria-hidden
            >
              {step.mark}
            </span>
          </div>
          <p className="mt-4 line-clamp-2 text-[14px] leading-relaxed text-[#5f6368]">
            {tx(`「${step.title}」まで`, `Until “${step.title}”`)}
          </p>
          <p className="text-[24px] font-black tabular-nums text-[#202124]">
            {remaining > 0
              ? tx(`あと${remaining}つ`, `${remaining} to go`)
              : tx("ミッションは全部クリア！", "All missions clear!")}
          </p>
        </>
      ) : null}
      {streakDays > 1 ? (
        <p className="mt-2 inline-flex items-center gap-1 text-[12px] font-bold text-[#C76F00]">
          <Flame className="h-3.5 w-3.5" aria-hidden />
          {tx(`${streakDays}日つづけて進めてる`, `${streakDays}-day streak`)}
        </p>
      ) : null}
      <DuoButton fullWidth className="mt-5" onClick={primary.run}>
        {primary.label}
      </DuoButton>
      {onCheckStep || hasNext ? (
        <button
          type="button"
          onClick={onClose}
          className="mt-2.5 min-h-11 w-full text-[14px] font-semibold text-[#5f6368] active:opacity-60"
        >
          {tx("とじる", "Close")}
        </button>
      ) : (
        <div className="h-3" />
      )}
    </MissionSheet>
  );
}
