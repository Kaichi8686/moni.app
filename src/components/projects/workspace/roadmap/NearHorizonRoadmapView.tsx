"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Flag, MapPin } from "lucide-react";
import { RoadmapFogSegment } from "@/components/projects/workspace/roadmap/RoadmapFogSegment";
import {
  RoadmapStepList,
  type RoadmapStepListItem,
  type RoadmapStepListTask,
} from "@/components/projects/workspace/roadmap/RoadmapStepList";
import { ProjectGoalBanner } from "@/components/projects/workspace/ProjectGoalBanner";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { PhaseStatus } from "@/lib/roadmap/types";

export type NearHorizonWaypointItem = {
  id: string;
  title: string;
  goal?: string;
  status: PhaseStatus;
};

type Props = {
  nearSteps: RoadmapStepListItem[];
  waypoints: NearHorizonWaypointItem[];
  currentIndex: number;
  expandedIds: readonly string[];
  onToggle: (id: string) => void;
  onSelectTask?: (task: RoadmapStepListTask) => void;
  renderExpandedActions?: (step: RoadmapStepListItem) => ReactNode;
  emptyNearSteps?: ReactNode;
  showTasks?: boolean;
  emphasizeCurrent?: boolean;
  projectName: string;
  projectGoal: string;
  onGoalClick?: () => void;
  /** 下のゴールが画面に入ったとき true */
  onBottomGoalVisibilityChange?: (visible: boolean) => void;
  /** 未完了の先頭中間地点 */
  activeWaypointId?: string | null;
  /** 中間地点タップ（active / peek の振り分けは親） */
  onSelectWaypoint?: (waypoint: NearHorizonWaypointItem, index: number) => void;
};

function WaypointBeacon({
  waypoint,
  index,
  isActive,
  onSelect,
}: {
  waypoint: NearHorizonWaypointItem;
  index: number;
  isActive: boolean;
  onSelect?: (waypoint: NearHorizonWaypointItem, index: number) => void;
}) {
  const { tx } = useI18n();
  const done = waypoint.status === "completed";
  const interactive = Boolean(onSelect);

  const body = (
    <div className="flex items-start gap-3">
      <span
        className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          done
            ? "bg-orange-500 text-white"
            : isActive
              ? "bg-orange-100 text-orange-700"
              : "bg-zinc-100 text-zinc-600"
        }`}
      >
        {done ? <Flag className="h-4 w-4" aria-hidden /> : <MapPin className="h-4 w-4" aria-hidden />}
      </span>
      <div className="min-w-0 flex-1 text-left">
        <p className="text-[11px] font-semibold tracking-wide text-zinc-400">
          {tx(`中間地点 ${index + 1}`, `Waypoint ${index + 1}`)}
        </p>
        <p className="mt-0.5 text-[15px] font-semibold leading-snug text-zinc-950">{waypoint.title}</p>
        {waypoint.goal?.trim() ? (
          <p className="mt-1 text-[12px] leading-relaxed text-zinc-500">{waypoint.goal.trim()}</p>
        ) : null}
        {interactive ? (
          <p
            className={`mt-2 text-[12px] font-semibold ${
              isActive && !done ? "text-orange-600" : "text-zinc-400"
            }`}
          >
            {done
              ? tx("タップして概要を見る", "Tap to view overview")
              : isActive
                ? tx("タップして達成する", "Tap to mark achieved")
                : tx("タップして概要を見る", "Tap to view overview")}
          </p>
        ) : null}
      </div>
    </div>
  );

  const surface = `rounded-2xl border px-4 py-3.5 ${
    done
      ? "border-orange-200 bg-orange-50/70"
      : isActive
        ? "border-orange-200 bg-white shadow-sm transition hover:border-orange-300 hover:bg-orange-50/40"
        : "border-zinc-200 bg-white shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50"
  }`;

  if (interactive) {
    return (
      <button
        type="button"
        onClick={() => onSelect?.(waypoint, index)}
        className={`${surface} w-full text-left`}
        aria-label={
          isActive && !done
            ? tx(`中間地点「${waypoint.title}」を達成する`, `Achieve waypoint “${waypoint.title}”`)
            : tx(`中間地点「${waypoint.title}」の概要`, `Overview of waypoint “${waypoint.title}”`)
        }
      >
        {body}
      </button>
    );
  }

  return <div className={surface}>{body}</div>;
}

/**
 * 近視野2ステップ + 霧 + 中間地点(B) + 霧 + 下ゴール。
 * 上ゴールの表示制御は親が onBottomGoalVisibilityChange で行う。
 */
export function NearHorizonRoadmapView({
  nearSteps,
  waypoints,
  currentIndex,
  expandedIds,
  onToggle,
  onSelectTask,
  renderExpandedActions,
  emptyNearSteps,
  showTasks = true,
  emphasizeCurrent = true,
  projectName,
  projectGoal,
  onGoalClick,
  onBottomGoalVisibilityChange,
  activeWaypointId = null,
  onSelectWaypoint,
}: Props) {
  const { tx } = useI18n();
  const bottomGoalRef = useRef<HTMLDivElement>(null);
  const goalText = projectGoal.trim();

  useEffect(() => {
    const node = bottomGoalRef.current;
    if (!node || !goalText) {
      onBottomGoalVisibilityChange?.(false);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        onBottomGoalVisibilityChange?.(Boolean(entry?.isIntersecting));
      },
      { root: null, threshold: 0.35, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      onBottomGoalVisibilityChange?.(false);
    };
  }, [goalText, onBottomGoalVisibilityChange]);

  const showFogAfterNear = nearSteps.length > 0 || waypoints.length > 0 || Boolean(goalText);
  const fogBlocks = useMemo(() => {
    const blocks: ReactNode[] = [];
    if (waypoints.length === 0 && goalText) {
      blocks.push(<RoadmapFogSegment key="gap-to-goal" />);
      return blocks;
    }
    waypoints.forEach((wp, index) => {
      blocks.push(<RoadmapFogSegment key={`gap-before-${wp.id}-${index}`} />);
      blocks.push(
        <WaypointBeacon
          key={wp.id}
          waypoint={wp}
          index={index}
          isActive={activeWaypointId === wp.id}
          onSelect={onSelectWaypoint}
        />,
      );
    });
    if (goalText) {
      blocks.push(<RoadmapFogSegment key="gap-before-goal" />);
    }
    return blocks;
  }, [activeWaypointId, goalText, onSelectWaypoint, waypoints]);

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-2 text-[11px] font-semibold tracking-wide text-zinc-400">
          {tx("いま決める到達状態（最大2）", "Near-horizon states (up to 2)")}
        </p>
        <RoadmapStepList
          steps={nearSteps}
          currentIndex={currentIndex}
          expandedIds={expandedIds}
          onToggle={onToggle}
          onSelectTask={onSelectTask}
          renderExpandedActions={renderExpandedActions}
          showTasks={showTasks}
          emphasizeCurrent={emphasizeCurrent}
          empty={emptyNearSteps}
        />
      </div>

      {showFogAfterNear && (waypoints.length > 0 || goalText) ? (
        <div className="space-y-3 pt-1">
          {fogBlocks}
          {goalText ? (
            <div ref={bottomGoalRef} className="pt-1">
              <p className="mb-2 text-[11px] font-semibold tracking-wide text-orange-500/80">
                {tx("最終ゴール", "Final goal")}
              </p>
              <ProjectGoalBanner
                projectName={projectName}
                goal={goalText}
                onClick={onGoalClick}
              />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
