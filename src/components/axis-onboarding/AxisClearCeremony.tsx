"use client";

import { motion, useReducedMotion } from "framer-motion";
import { RoadmapPathNode } from "@/components/projects/workspace/roadmap/RoadmapPathNode";
import { AXIS_MASU_META, type AxisMasuId, type AxisOnboardingState } from "@/lib/axis-onboarding/types";

type Props = {
  state: AxisOnboardingState;
  clearingMasu: AxisMasuId;
  onDone: () => void;
};

/**
 * プロジェクト機能の RoadmapPathNode を読み取り再利用したクリア演出。
 * プロジェクト本体のロジックは変更しない。
 */
export function AxisClearCeremony({ state, clearingMasu, onDone }: Props) {
  const reduceMotion = useReducedMotion();
  const allDone = [1, 2, 3, 4].every((id) => state.masu[id as AxisMasuId].status === "cleared");
  const holdMs = reduceMotion ? 400 : allDone ? 1500 : 600;

  return (
    <button
      type="button"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 px-4"
      onClick={onDone}
      aria-label="スキップして次へ"
    >
      <motion.div
        className="w-full max-w-[360px] rounded-2xl bg-[var(--why-bg,#F8F8F5)] px-5 py-8"
        initial={reduceMotion ? false : { opacity: 0, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.6 }}
        onAnimationComplete={() => {
          window.setTimeout(onDone, holdMs + (reduceMotion ? 0 : 1400));
        }}
      >
        <p className="text-center text-[12px] font-medium text-[var(--why-muted,#6B7280)]">
          ロードマップに刻みます
        </p>
        <div className="mt-6 flex flex-col items-center gap-5">
          {AXIS_MASU_META.map((m) => {
            const progress = state.masu[m.id];
            const cleared = progress.status === "cleared";
            const isClearing = m.id === clearingMasu;
            const nextGlow =
              !allDone &&
              m.id === ((clearingMasu + 1) as AxisMasuId) &&
              progress.status !== "locked";
            return (
              <div key={m.id} className="flex flex-col items-center">
                <motion.div
                  initial={
                    reduceMotion || !isClearing
                      ? false
                      : { scale: 0.85, opacity: 0.5 }
                  }
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: reduceMotion ? 0 : 0.8 }}
                >
                  <RoadmapPathNode
                    tone={cleared || isClearing ? "done" : nextGlow ? "active" : "upcoming"}
                    sparkle={Boolean(nextGlow && !reduceMotion)}
                    aria-label={m.title}
                  >
                    <span className="px-1 text-center text-[10px] font-bold leading-tight text-white">
                      {cleared || isClearing ? progress.markLabel?.slice(0, 6) || m.id : m.id}
                    </span>
                  </RoadmapPathNode>
                </motion.div>
                <p className="mt-2 text-[12px] text-[var(--why-muted,#6B7280)]">{m.title}</p>
                {isClearing && progress.markLabel ? (
                  <p className="mt-1 max-w-[14rem] text-center text-[13px] font-medium text-[var(--why-text,#1E2430)]">
                    {progress.markLabel}
                    {state.why?.isDraft && m.id === 1 ? "（仮）" : ""}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
        <p className="mt-6 text-center text-[11px] text-[var(--why-muted,#6B7280)]">
          タップでスキップ
        </p>
      </motion.div>
    </button>
  );
}
