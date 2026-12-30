"use client";

import { useEffect, useRef } from "react";
import { FlagDot, GoalDot, NowDot, StartDot } from "@/components/projects/workspace/roadmap/RoadmapTwoLevelTrack";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  waypoints: readonly { id: string; title: string; completed: boolean }[];
  activeSegment: number;
  /** 選んでいる区間。null なら色を付けない（中間地点の編集中） */
  selected: number | null;
  onSelectSection: (index: number) => void;
  /** 未設定なら押せない */
  onOpenWaypoint?: (index: number) => void;
  onOpenGoal?: () => void;
};

/**
 * 編集画面の上に出す横の道。概要と同じ印で、スタート・中間地点・ゴールを全部並べる。
 * あいだを押すとその区間へ、旗とゴールを押すとその編集へ。多いときは横に送れる。
 */
export function RoadmapEditTrack({
  waypoints,
  activeSegment,
  selected,
  onSelectSection,
  onOpenWaypoint,
  onOpenGoal,
}: Props) {
  const { tx } = useI18n();
  const scrollRef = useRef<HTMLDivElement>(null);
  const sectionCount = waypoints.length + 1;
  const left = (place: number) => `${(place / sectionCount) * 100}%`;

  useEffect(() => {
    const box = scrollRef.current;
    if (!box || selected === null) return;
    const track = box.scrollWidth;
    box.scrollTo({ left: ((selected + 0.5) / sectionCount) * track - box.clientWidth / 2, behavior: "smooth" });
  }, [sectionCount, selected]);

  const placeName = (place: number) =>
    place === 0
      ? tx("スタート", "Start")
      : place === sectionCount
        ? tx("ゴール", "Goal")
        : tx(`中間地点${place}`, `Waypoint ${place}`);

  return (
    <div ref={scrollRef} className="overflow-x-auto [scrollbar-width:none]">
      <div className="px-6 pb-1 pt-2" style={{ minWidth: sectionCount * 56 + 48 }}>
        <div className="relative h-[60px]">
          {Array.from({ length: sectionCount }, (_, k) => {
            const isSelected = selected === k;
            return (
              <button
                key={`section-${k}`}
                type="button"
                aria-pressed={isSelected}
                aria-label={tx(
                  `${placeName(k)}から${placeName(k + 1)}の区間を選ぶ`,
                  `Choose the section from ${placeName(k)} to ${placeName(k + 1)}`,
                )}
                onClick={() => onSelectSection(k)}
                className="absolute top-0 flex h-11 items-center focus-visible:outline-2 focus-visible:outline-[#FF9600]"
                style={{ left: left(k), width: `${100 / sectionCount}%` }}
              >
                {isSelected ? <span className="absolute inset-x-0 h-5 bg-[#FFE0B2]" aria-hidden /> : null}
                {k < activeSegment ? (
                  <span className="relative h-[3px] w-full bg-[#FF9600]" aria-hidden />
                ) : (
                  <span className="relative w-full border-t-[3px] border-dotted border-[#BDC1C6]" aria-hidden />
                )}
                {k === activeSegment ? (
                  <span className="absolute left-1/2 -translate-x-1/2" aria-hidden>
                    <NowDot size={20} />
                  </span>
                ) : null}
              </button>
            );
          })}

          {Array.from({ length: sectionCount + 1 }, (_, place) => {
            const isGoal = place === sectionCount;
            const waypoint = waypoints[place - 1];
            const dot =
              place === 0 ? (
                <StartDot />
              ) : isGoal ? (
                <GoalDot status={activeSegment === waypoints.length ? "current" : "upcoming"} />
              ) : (
                <FlagDot
                  size={28}
                  status={waypoint?.completed ? "done" : place - 1 === activeSegment ? "current" : "upcoming"}
                />
              );
            const open = place === 0 ? undefined : isGoal ? onOpenGoal : onOpenWaypoint && (() => onOpenWaypoint(place - 1));
            return (
              <span
                key={`place-${place}`}
                className="absolute top-0 flex -translate-x-1/2 flex-col items-center"
                style={{ left: left(place) }}
              >
                {open ? (
                  <button
                    type="button"
                    onClick={open}
                    aria-label={tx(`${placeName(place)}を編集`, `Edit ${placeName(place)}`)}
                    className="flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[#FF9600]"
                  >
                    {dot}
                  </button>
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center">{dot}</span>
                )}
                <span className="pointer-events-none -mt-1 whitespace-nowrap text-[11px] text-[#5F6368]" aria-hidden>
                  {placeName(place)}
                </span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
