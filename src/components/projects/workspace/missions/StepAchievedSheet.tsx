"use client";

import { useEffect, type ReactNode } from "react";
import { Flag, Flame, Star } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { MISSION_BTN_WHITE } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { burstCelebration, prefersReducedMotion } from "@/lib/ui/confetti";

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

type Props = {
  kind: "step" | "side" | "waypoint";
  title: string;
  /** ロードマップ全体の進み（概要の％と同じ数え方） */
  projectPct: { before: number; after: number };
  streakDays: number;
  /** 完成予定日まで。決めていない・過ぎているときは null */
  goal: { daysLeft: number; dateLabel: string } | null;
  /** 次に取り組むステップ */
  nextTitle: string | null;
  canDecideNext: boolean;
  /** この区間のステップが残っていないとき、次の中間地点に着いたか聞ける */
  waypointTitle: string | null;
  onNext: () => void;
  onReachWaypoint: () => void;
  onClose: () => void;
  /** 次のステップがまだないとき、ここまでをドキュメントにまとめる */
  onSummarize?: () => void;
  summaryBusy?: boolean;
  summaryError?: string;
};

/** ステップ（または中間地点）を達成したとき。ここでロードマップが進む */
export function StepAchievedSheet({
  kind,
  title,
  projectPct,
  streakDays,
  goal,
  nextTitle,
  canDecideNext,
  waypointTitle,
  onNext,
  onReachWaypoint,
  onClose,
  onSummarize,
  summaryBusy,
  summaryError,
}: Props) {
  const { tx } = useI18n();
  const Icon = kind === "waypoint" ? Flag : Star;
  const hasNext = Boolean(nextTitle) || canDecideNext;

  useEffect(() => {
    if (!prefersReducedMotion()) burstCelebration();
  }, []);

  return (
    <MissionSheet labelledBy="step-achieved-title" onClose={onClose} className="text-center">
      <span className="mx-auto mb-6 mt-7 flex h-[76px] w-[76px] items-center justify-center rounded-full bg-[#FF9600] text-white shadow-[0_6px_0_#D97706] outline-[5px] outline-offset-[5px] outline-[#FFD84D] outline-solid">
        <Icon className="h-9 w-9 fill-current" strokeWidth={2.4} aria-hidden />
      </span>
      <h2 id="step-achieved-title" className="text-[24px] font-black text-[#202124]">
        {kind === "waypoint" ? tx("中間地点に着いた！", "You reached the waypoint!") : tx("ステップ達成！", "Step achieved!")}
      </h2>
      <p className="mt-1 line-clamp-2 text-[13px] text-[#5f6368]">「{title}」</p>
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
                {tx("いい調子", "Keep going")}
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
      {nextTitle ? (
        <p className="mb-4 line-clamp-2 text-[14px] text-[#5f6368]">
          {tx("次は ", "Next: ")}
          <b className="text-[#202124]">{nextTitle}</b>
        </p>
      ) : null}
      <DuoButton fullWidth onClick={hasNext ? onNext : onClose}>
        {nextTitle
          ? tx("次のステップへ", "To the next step")
          : canDecideNext
            ? tx("次のステップを決める", "Decide the next step")
            : tx("とじる", "Close")}
      </DuoButton>
      {onSummarize && !nextTitle ? (
        <button
          type="button"
          disabled={summaryBusy}
          onClick={onSummarize}
          className={`${MISSION_BTN_WHITE} mt-3.5 min-h-[50px] w-full !whitespace-normal rounded-2xl px-4 py-2 text-[14px] leading-snug shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-[4px] disabled:opacity-50`}
        >
          {summaryBusy
            ? tx("用意しています…", "Getting it ready…")
            : tx("ここまでをドキュメントにまとめる", "Write up what you did")}
        </button>
      ) : null}
      {summaryError ? <p className="mt-2 text-[12px] text-[#c5221f]">{summaryError}</p> : null}
      {waypointTitle ? (
        <button
          type="button"
          onClick={onReachWaypoint}
          className={`${MISSION_BTN_WHITE} mt-3.5 min-h-[50px] w-full !whitespace-normal rounded-2xl px-4 py-2 text-[14px] leading-snug shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-[4px]`}
        >
          <Flag className="h-4 w-4 shrink-0" strokeWidth={2.6} aria-hidden />
          <span className="line-clamp-2">{tx(`中間地点「${waypointTitle}」に着いたかも`, `Maybe we reached “${waypointTitle}”`)}</span>
        </button>
      ) : null}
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
    </MissionSheet>
  );
}
