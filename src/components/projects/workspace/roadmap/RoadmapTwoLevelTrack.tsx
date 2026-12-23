"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, Flag, Hand, House, Star } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  buildOverviewTrack,
  buildZoomTrack,
  overviewPositions,
  type TrackStatus,
  type TrackStep,
  type TrackWaypoint,
} from "@/lib/roadmap/twoLevelTrack";

type Props = {
  waypoints: readonly TrackWaypoint[];
  /** 区間ごとのマス（長さ = waypoints.length + 1） */
  segments: readonly (readonly TrackStep[])[];
  currentStepId: string | null;
  /** 一覧（ロードマップのページ）へのリンク */
  listHref: string;
  /** 区間のなかで旗をタップしたとき */
  onSelectWaypoint?: (index: number) => void;
};

function pct(v: number) {
  return `${v.toFixed(3)}%`;
}

function FlagDot({ status, size = 24 }: { status: TrackStatus; size?: number }) {
  const icon = Math.round(size * 0.52);
  if (status === "done") {
    return (
      <span
        className="flex items-center justify-center rounded-full bg-[#FF9600] text-white"
        style={{ width: size, height: size }}
      >
        <Flag style={{ width: icon, height: icon }} strokeWidth={2.4} aria-hidden />
      </span>
    );
  }
  if (status === "current") {
    return (
      <span
        className="flex items-center justify-center rounded-full border-[2.5px] border-[#FF9600] bg-white text-[#FF9600]"
        style={{ width: size, height: size }}
      >
        <Flag style={{ width: icon, height: icon }} strokeWidth={2.4} aria-hidden />
      </span>
    );
  }
  return (
    <span
      className="flex items-center justify-center rounded-full bg-[#F1F3F4] text-[#9AA0A6]"
      style={{ width: size, height: size }}
    >
      <Flag style={{ width: icon, height: icon }} strokeWidth={2.4} aria-hidden />
    </span>
  );
}

function StartDot({ size = 28 }: { size?: number }) {
  return (
    <span
      className="flex items-center justify-center rounded-full bg-[#FF9600] text-white"
      style={{ width: size, height: size }}
    >
      <House className="h-[15px] w-[15px]" strokeWidth={2.2} aria-hidden />
    </span>
  );
}

function GoalDot({ status, size = 28 }: { status: TrackStatus; size?: number }) {
  const reached = status === "done";
  return (
    <span
      className={`flex items-center justify-center rounded-full ${
        reached ? "bg-[#FF9600] text-white" : "bg-[#F1F3F4] text-[#9AA0A6]"
      }`}
      style={{ width: size, height: size }}
    >
      <Star className="h-[15px] w-[15px]" strokeWidth={2.2} aria-hidden />
    </span>
  );
}

function NowDot({ size = 22 }: { size?: number }) {
  return (
    <span className="relative flex shrink-0" style={{ width: size, height: size }}>
      <span
        className="absolute inset-0 rounded-full bg-[#FF9600]/30 motion-safe:animate-ping"
        aria-hidden
      />
      <span className="relative flex h-full w-full items-center justify-center rounded-full border-[3px] border-[#FF9600] bg-white">
        <span className="h-[7px] w-[7px] rounded-full bg-[#FF9600]" />
      </span>
    </span>
  );
}

function FoldPill({ side }: { side: "past" | "future" }) {
  return (
    <span
      className={`flex h-[22px] items-center rounded-full px-[7px] text-[13px] font-black tracking-[1px] ${
        side === "past" ? "bg-[#FFE0B2] text-[#E65100]" : "bg-[#F1F3F4] text-[#5F6368]"
      }`}
    >
      ⋯
    </span>
  );
}

function Line({ solid, className = "" }: { solid: boolean; className?: string }) {
  return solid ? (
    <span className={`h-[3px] bg-[#FFC266] ${className}`} aria-hidden />
  ) : (
    <span className={`border-t-[3px] border-dotted border-[#DADCE0] ${className}`} aria-hidden />
  );
}

/**
 * 概要画面の道。最初は全体（スタート・旗・ゴール）と「いまここ」。
 * 旗と旗のあいだをタップすると、その区間のマスが見える。
 */
export function RoadmapTwoLevelTrack({
  waypoints,
  segments,
  currentStepId,
  listHref,
  onSelectWaypoint,
}: Props) {
  const { tx } = useI18n();
  const reduceMotion = useReducedMotion();
  const [selected, setSelected] = useState<number | null>(null);

  const overview = useMemo(
    () => buildOverviewTrack(waypoints, segments, currentStepId),
    [currentStepId, segments, waypoints],
  );
  const positions = useMemo(() => overviewPositions(overview), [overview]);
  const clearedCount = waypoints.filter((wp) => wp.completed).length;

  /** 区間が消えたら全体にもどす */
  const zoomIndex = selected !== null && selected < segments.length ? selected : null;
  const zoom = useMemo(
    () => (zoomIndex === null ? null : buildZoomTrack(waypoints, segments, zoomIndex, currentStepId)),
    [currentStepId, segments, waypoints, zoomIndex],
  );

  const placeName = (place: "start" | "goal" | number) =>
    place === "start"
      ? tx("スタート", "Start")
      : place === "goal"
        ? tx("ゴール", "Goal")
        : tx(`中間地点${place + 1}`, `Waypoint ${place + 1}`);

  const markerLeft =
    overview.marker !== null
      ? positions[overview.marker.segment]! +
        (positions[overview.marker.segment + 1]! - positions[overview.marker.segment]!) *
          overview.marker.fraction
      : null;

  const transition = reduceMotion ? { duration: 0 } : { duration: 0.28, ease: "easeOut" as const };

  /* ---------- 全体 ---------- */
  const overviewView = (
    <motion.div
      key="overview"
      initial={reduceMotion ? false : { opacity: 0, scaleX: 1.2 }}
      animate={{ opacity: 1, scaleX: 1 }}
      transition={transition}
    >
      <div className="relative mx-[11px] mt-3 h-[30px]">
        {overview.segments.map((seg) => {
          const a = positions[seg.from]!;
          const b = positions[seg.from + 1]!;
          /** 右側の地点がクリア済み（または過去の⋯）なら、そこまでは歩いた道 */
          const right = overview.items[seg.from + 1]!;
          const isPast =
            (right.kind === "flag" && right.status === "done") ||
            (right.kind === "fold" && right.side === "past");
          if (seg.isActive && markerLeft !== null) {
            return (
              <span key={`l-${seg.from}`}>
                <span className="absolute top-[13px] h-[3px] bg-[#FF9600]" style={{ left: pct(a), width: pct(markerLeft - a) }} aria-hidden />
                <span
                  className="absolute top-[13px] border-t-[3px] border-dotted border-[#DADCE0]"
                  style={{ left: pct(markerLeft), width: pct(b - markerLeft) }}
                  aria-hidden
                />
              </span>
            );
          }
          return isPast ? (
            <span key={`l-${seg.from}`} className="absolute top-[13px] h-[3px] bg-[#FF9600]" style={{ left: pct(a), width: pct(b - a) }} aria-hidden />
          ) : (
            <span
              key={`l-${seg.from}`}
              className="absolute top-[13px] border-t-[3px] border-dotted border-[#DADCE0]"
              style={{ left: pct(a), width: pct(b - a) }}
              aria-hidden
            />
          );
        })}

        {overview.items.map((item, i) => {
          if (item.kind === "fold") return null;
          return (
            <span
              key={`n-${i}`}
              className="absolute top-0 flex h-[28px] -translate-x-1/2 items-center"
              style={{ left: pct(positions[i]!) }}
            >
              {item.kind === "start" ? <StartDot /> : null}
              {item.kind === "goal" ? <GoalDot status={item.status} /> : null}
              {item.kind === "flag" ? <FlagDot status={item.status} /> : null}
            </span>
          );
        })}

        {markerLeft !== null ? (
          <span className="absolute top-[4px] -translate-x-1/2" style={{ left: pct(markerLeft) }}>
            <NowDot size={20} />
          </span>
        ) : null}

        {overview.segments.map((seg) =>
          seg.segmentIndex === null ? null : (
            <button
              key={`b-${seg.from}`}
              type="button"
              onClick={() => setSelected(seg.segmentIndex)}
              aria-label={tx(
                `${placeName(seg.segmentIndex === 0 ? "start" : seg.segmentIndex - 1)}から${placeName(seg.segmentIndex >= waypoints.length ? "goal" : seg.segmentIndex)}の区間を見る`,
                `Open the section from ${placeName(seg.segmentIndex === 0 ? "start" : seg.segmentIndex - 1)} to ${placeName(seg.segmentIndex >= waypoints.length ? "goal" : seg.segmentIndex)}`,
              )}
              className="absolute -top-2 h-[46px] rounded-[10px] transition active:scale-[0.98] active:brightness-[0.85] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FF9600]"
              style={{ left: pct(positions[seg.from]!), width: pct(positions[seg.from + 1]! - positions[seg.from]!) }}
            />
          ),
        )}

        {overview.items.map((item, i) =>
          item.kind === "fold" ? (
            <Link
              key={`f-${i}`}
              href={listHref}
              aria-label={
                item.side === "past"
                  ? tx(`クリアした中間地点${item.count}つを一覧で見る`, `See ${item.count} cleared waypoints in the list`)
                  : tx(`この先の中間地点${item.count}つを一覧で見る`, `See ${item.count} upcoming waypoints in the list`)
              }
              className="absolute -top-2 flex h-[46px] w-11 -translate-x-1/2 items-center justify-center active:scale-[0.98] active:brightness-[0.85]"
              style={{ left: pct(positions[i]!) }}
            >
              <FoldPill side={item.side} />
            </Link>
          ) : null,
        )}
      </div>

      <div className="relative mx-[11px] mt-1.5 h-4 text-[11px] text-[#5F6368]">
        <span className="absolute left-0 -translate-x-1/2 whitespace-nowrap">{tx("スタート", "Start")}</span>
        {markerLeft !== null ? (
          <span
            className="absolute -translate-x-1/2 whitespace-nowrap font-bold text-[#E65100]"
            style={{ left: pct(markerLeft) }}
          >
            {tx("いまここ", "You are here")}
          </span>
        ) : null}
        <span className="absolute left-full -translate-x-1/2 whitespace-nowrap">{tx("ゴール", "Goal")}</span>
      </div>

      <p className="mt-2.5 flex items-center gap-1 text-[11px] text-[#5F6368]">
        <Hand className="h-[13px] w-[13px]" aria-hidden />
        {tx("旗のあいだをタップでステップを表示", "Tap between flags to see the steps")}
      </p>
    </motion.div>
  );

  /* ---------- 区間 ---------- */
  let zoomView: ReactNode = null;
  if (zoom) {
    const rightTitle =
      zoom.right.kind === "goal" ? tx("ゴール", "Goal") : waypoints[zoom.right.waypointIndex]?.title ?? "";
    const rightLabel =
      zoom.tone === "current"
        ? tx("次の旗：", "Next flag: ")
        : zoom.right.kind === "goal"
          ? ""
          : `${placeName(zoom.right.waypointIndex)}${tx("：", ": ")}`;
    const leftNode =
      zoom.left.kind === "start" ? (
        <StartDot />
      ) : (
        <button
          type="button"
          onClick={() => onSelectWaypoint?.((zoom.left as { waypointIndex: number }).waypointIndex)}
          disabled={!onSelectWaypoint}
          aria-label={tx(`${placeName(zoom.left.waypointIndex)}を開く`, `Open ${placeName(zoom.left.waypointIndex)}`)}
          className="-m-2 flex shrink-0 p-2 active:scale-[0.98] active:brightness-[0.85]"
        >
          <FlagDot status={zoom.left.status} size={28} />
        </button>
      );
    const rightNode =
      zoom.right.kind === "goal" ? (
        <GoalDot status={zoom.right.status} />
      ) : (
        <button
          type="button"
          onClick={() => onSelectWaypoint?.((zoom.right as { waypointIndex: number }).waypointIndex)}
          disabled={!onSelectWaypoint}
          aria-label={tx(`${placeName(zoom.right.waypointIndex)}を開く`, `Open ${placeName(zoom.right.waypointIndex)}`)}
          className="-m-2 flex shrink-0 p-2 active:scale-[0.98] active:brightness-[0.85]"
        >
          <FlagDot status={zoom.right.status} size={28} />
        </button>
      );

    /** 区間に入るまでの線：終えた区間は実線、いまの区間は「いまここ」まで実線 */
    let solidUntil = -1;
    if (zoom.tone === "past") solidUntil = zoom.items.length;
    if (zoom.tone === "current") {
      const nowAt = zoom.items.findIndex((it) => it.kind === "step" && it.status === "current");
      solidUntil =
        nowAt >= 0
          ? nowAt
          : zoom.items.filter((it) => (it.kind === "fold" ? it.side === "past" : it.status === "done")).length;
    }

    zoomView = (
      <motion.div
        key={`zoom-${zoom.segmentIndex}`}
        initial={reduceMotion ? false : { opacity: 0, scaleX: 0.55 }}
        animate={{ opacity: 1, scaleX: 1 }}
        transition={transition}
      >
        <div className="mt-3.5 flex items-center">
          {leftNode}
          {zoom.total === 0 ? (
            <span className="relative mx-1 flex-1 border-t-[3px] border-dotted border-[#DADCE0]">
              <span className="absolute -top-[10px] left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#FFF3E0] px-2 text-[11px] text-[#5F6368]">
                {tx("まだステップはない", "No steps yet")}
              </span>
            </span>
          ) : (
            <span className="flex flex-1 items-center">
              {zoom.items.map((it, j) => (
                <span key={it.kind === "step" ? it.stepId : `fold-${it.side}`} className="flex flex-1 items-center">
                  <Line solid={j <= solidUntil && solidUntil >= 0} className="min-w-1 flex-1" />
                  {it.kind === "fold" ? <FoldPill side={it.side} /> : null}
                  {it.kind === "step" && it.status === "done" ? (
                    <span className="h-4 w-4 shrink-0 rounded-full bg-[#FF9600]" />
                  ) : null}
                  {it.kind === "step" && it.status === "current" ? <NowDot size={24} /> : null}
                  {it.kind === "step" && it.status === "upcoming" ? (
                    <span className="h-4 w-4 shrink-0 rounded-full border-2 border-[#BDC1C6]" />
                  ) : null}
                </span>
              ))}
              <Line solid={zoom.tone === "past"} className="min-w-1 flex-1" />
            </span>
          )}
          {rightNode}
        </div>
        <div className="mt-2.5 flex justify-between gap-2 text-[11px] text-[#5F6368]">
          <span className="whitespace-nowrap">
            {zoom.left.kind === "start" ? tx("スタート", "Start") : placeName(zoom.left.waypointIndex)}
          </span>
          <span className="min-w-0 text-right">
            {rightLabel}
            <b className="font-bold text-[#202124]">{rightTitle}</b>
          </span>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="rounded-[18px] bg-[#FFF3E0] px-4 pb-3 pt-3.5">
      <div className="flex min-h-7 items-center justify-between text-[12px]">
        {zoom ? (
          <button
            type="button"
            onClick={() => setSelected(null)}
            className="-ml-1.5 flex min-h-8 items-center gap-0.5 px-1.5 font-bold text-[#202124] active:scale-[0.98] active:brightness-[0.85]"
          >
            <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
            {tx("全体にもどる", "Back to the whole map")}
          </button>
        ) : (
          <span className="font-bold text-[#202124]">{tx("ロードマップ", "Roadmap")}</span>
        )}
        <Link
          href={listHref}
          className="font-medium text-[#E65100] active:scale-[0.98] active:brightness-[0.85]"
        >
          {waypoints.length > 0
            ? tx(`クリア ${clearedCount}/${waypoints.length} ・ 一覧 ›`, `Cleared ${clearedCount}/${waypoints.length} · List ›`)
            : tx("一覧 ›", "List ›")}
        </Link>
      </div>
      {zoom ? zoomView : overviewView}
    </div>
  );
}

