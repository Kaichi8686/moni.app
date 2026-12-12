"use client";

import { Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  /**
   * main: 近視野ステップと最初の中間地点のあいだ（文言とボタンあり）
   * compact: 中間地点どうし・最終地点の手前（線だけ）
   */
  variant?: "main" | "compact";
  /** 未完了の近視野があと何枠空いているか */
  slotsLeft?: number;
  /** 指定があるときだけ「次の一歩を決める」を出す */
  onAddNext?: () => void;
  addDisabled?: boolean;
  /** 中間地点がまだないときだけ「中間地点を決める」を出す */
  onDecideWaypoint?: () => void;
};

/**
 * 中間地点までの道は自由。
 * 決まった道は描かず、歩いた跡（オレンジの線）が先に行くほど薄くなる。
 * 番号レールは RoadmapStepList と同じ w-11 の中央に合わせる。
 */
export function RoadmapTrailSegment({
  variant = "main",
  slotsLeft = 0,
  onAddNext,
  addDisabled = false,
  onDecideWaypoint,
}: Props) {
  const { tx } = useI18n();

  const rail = (
    <div className="flex w-11 shrink-0 flex-col items-center" aria-hidden>
      <span className="block w-[3px] rounded-full bg-orange-400" style={{ height: variant === "main" ? 30 : 14, opacity: 0.55 }} />
      <span className="mt-1 block w-[3px] rounded-full bg-orange-400" style={{ height: 16, opacity: 0.3 }} />
      <span className="mt-1 block w-[3px] rounded-full bg-orange-400" style={{ height: 12, opacity: 0.16 }} />
      {variant === "main" ? (
        <span className="mt-1 block w-[3px] rounded-full bg-orange-400" style={{ height: 10, opacity: 0.08 }} />
      ) : null}
    </div>
  );

  if (variant === "compact") {
    return <div className="flex gap-3 py-1">{rail}</div>;
  }

  const canAdd = Boolean(onAddNext) && slotsLeft > 0;

  return (
    <div className="flex gap-3 py-2">
      {rail}
      <div className="min-w-0 flex-1 py-2">
        <p className="text-[15px] font-semibold text-zinc-800">
          {tx("道は、歩いたあとにできる", "The path appears as you walk it")}
        </p>
        <p className="mt-0.5 text-[12px] leading-relaxed text-zinc-500">
          {tx(
            "中間地点まで、どの道を通ってもいい。終わったステップが道として残っていく。",
            "Any route to the waypoint is fine. Finished steps stay behind as your path.",
          )}
        </p>
        {onAddNext ? (
          canAdd ? (
            <button
              type="button"
              onClick={onAddNext}
              disabled={addDisabled}
              className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-full border-[1.5px] border-orange-500 px-4 text-[14px] font-semibold text-orange-600 transition hover:bg-orange-50 active:scale-[0.98] active:brightness-[0.85] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden />
              {tx("次の一歩を決める", "Decide the next step")}
            </button>
          ) : (
            <p className="mt-3 text-[12px] leading-relaxed text-zinc-500">
              {tx(
                "いまのステップが2つあります。次の一歩は、どちらかが終わったら決められます。",
                "You have 2 open steps. You can decide the next one after finishing one.",
              )}
            </p>
          )
        ) : null}
        {onDecideWaypoint ? (
          <button
            type="button"
            onClick={onDecideWaypoint}
            disabled={addDisabled}
            className="mt-3 flex w-full items-center justify-between border-t border-zinc-100 pt-3 text-left transition active:scale-[0.98] active:brightness-[0.85] disabled:opacity-50"
          >
            <span>
              <span className="block text-[14px] font-semibold text-orange-700">
                {tx("中間地点を決める", "Set a waypoint")}
              </span>
              <span className="mt-0.5 block text-[12px] text-zinc-500">
                {tx("ゴールの手前に、目印を1つ置こう", "Place one marker before the goal")}
              </span>
            </span>
            <span className="text-orange-500" aria-hidden>
              ›
            </span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
