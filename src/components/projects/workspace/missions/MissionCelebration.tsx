"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, Flame } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionProgressBar } from "@/components/projects/workspace/missions/MissionProgressBar";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { burstCelebration } from "@/lib/ui/confetti";

type Props = {
  missionTitle: string;
  done: number;
  total: number;
  /** プロジェクト全体の進み（％）。before はこのミッションをクリアする前 */
  projectPct: { before: number; after: number };
  streakDays: number;
  /** 完成予定日まで。決めていない・過ぎているときは null */
  goal: { daysLeft: number; dateLabel: string } | null;
  /** 次のミッションがあるとき「次のミッションへ」 */
  hasNext: boolean;
  onNext: () => void;
  onClose: () => void;
};

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}

function Stat({ label, value, unit, note }: { label: string; value: number; unit: string; note: ReactNode }) {
  return (
    <div className="min-w-0 flex-1 border-l border-[#eceef0] pl-3 first:border-l-0 first:pl-0">
      <dt className="whitespace-nowrap text-[11px] text-[#5f6368]">{label}</dt>
      <dd className="text-[26px] font-extrabold leading-[1.3] tabular-nums text-[#202124]">
        {value}
        <span className="ml-0.5 text-[13px]">{unit}</span>
      </dd>
      <dd className="flex items-center gap-1 whitespace-nowrap text-[11px] text-[#C76F00]">{note}</dd>
    </div>
  );
}

/** クリアしたとき下から出るシート */
export function MissionCelebration({
  missionTitle,
  done,
  total,
  projectPct,
  streakDays,
  goal,
  hasNext,
  onNext,
  onClose,
}: Props) {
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
    // 少し遅らせてマスが埋まるのを見せる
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
        className={`absolute inset-0 bg-zinc-900/40 transition-opacity duration-200 ${entered ? "opacity-100" : "opacity-0"}`}
        aria-label={tx("閉じる", "Close")}
        onClick={onClose}
      />
      <div
        className={`absolute inset-x-0 bottom-0 mx-auto max-h-[94dvh] w-full max-w-xl overflow-y-auto rounded-t-[26px] bg-white px-[18px] pb-[max(1rem,env(safe-area-inset-bottom))] pt-2.5 text-center transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          entered ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="mx-auto h-[5px] w-9 rounded-full bg-zinc-200" aria-hidden />
        <span className="mx-auto mb-6 mt-7 flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#FF9600] text-white shadow-[0_6px_0_#D97706] outline-[5px] outline-offset-[5px] outline-[#FFD84D] outline-solid">
          <Check className="h-10 w-10" strokeWidth={3.4} aria-hidden />
        </span>
        <h2 id="mission-clear-title" className="text-[24px] font-black text-[#202124]">
          {allClear ? tx("ステップクリア！", "Step clear!") : tx("ナイス！クリア！", "Nice! Mission clear!")}
        </h2>
        <p className="mt-1 line-clamp-2 text-[13px] text-[#5f6368]">「{missionTitle}」</p>
        {total > 0 ? (
          <MissionProgressBar done={shownDone} total={total} highlight={shownDone === done} className="mt-5" />
        ) : null}
        <dl className="my-5 flex border-y border-[#eceef0] py-3.5 text-left">
          <Stat
            label={tx("プロジェクト全体", "Whole project")}
            value={projectPct.after}
            unit="%"
            note={
              projectPct.after > projectPct.before
                ? tx(`${projectPct.before}% から前進`, `Up from ${projectPct.before}%`)
                : tx("また一歩前進", "One step closer")
            }
          />
          {streakDays > 0 ? (
            <Stat
              label={tx("つづけて進めてる", "Streak")}
              value={streakDays}
              unit={tx("日", streakDays === 1 ? "day" : "days")}
              note={
                <>
                  <Flame className="h-3 w-3 shrink-0" aria-hidden />
                  {tx("今日も達成", "Done today")}
                </>
              }
            />
          ) : null}
          {goal ? (
            <Stat
              label={tx("完成まで", "To the goal")}
              value={goal.daysLeft}
              unit={tx("日", goal.daysLeft === 1 ? "day" : "days")}
              note={tx(`${goal.dateLabel} 予定`, `Due ${goal.dateLabel}`)}
            />
          ) : null}
        </dl>
        <DuoButton fullWidth onClick={hasNext ? onNext : onClose}>
          {hasNext ? tx("次のミッションへ", "Next mission") : tx("とじる", "Close")}
        </DuoButton>
        {hasNext ? (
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
      </div>
    </div>,
    document.body,
  );
}
