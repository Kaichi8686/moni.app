"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Flag, House, Star } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  activeSegmentOf,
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
  /** プロジェクトのゴール（ゴールの詳細に出す） */
  goalTitle?: string;
  /** 詳細の「詳しく」を押したとき（中間地点のシートを開く） */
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
 * 概要画面の道。スタート・旗・ゴールと「いまここ」を1本で見せる。
 * 旗（またはゴール）を押すと、道のすぐ下にその旗の詳細と、そこまでのステップが開く。
 * 最初は次に向かう旗の詳細を開いておく。
 */
export function RoadmapTwoLevelTrack({
  waypoints,
  segments,
  currentStepId,
  listHref,
  goalTitle,
  onSelectWaypoint,
}: Props) {
  const { tx } = useI18n();
  const reduceMotion = useReducedMotion();
  /** undefined = まだ選んでいない（次の旗を開く）、null = 閉じている */
  const [selected, setSelected] = useState<number | null | undefined>(undefined);

  const overview = useMemo(
    () => buildOverviewTrack(waypoints, segments, currentStepId),
    [currentStepId, segments, waypoints],
  );
  const positions = useMemo(() => overviewPositions(overview), [overview]);
  const clearedCount = waypoints.filter((wp) => wp.completed).length;
  const active = activeSegmentOf(waypoints);

  const rawSelected = selected === undefined ? active : selected;
  const openSegment = rawSelected !== null && rawSelected < segments.length ? rawSelected : null;
  const detail = useMemo(
    () => (openSegment === null ? null : buildZoomTrack(waypoints, segments, openSegment, currentStepId)),
    [currentStepId, openSegment, segments, waypoints],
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

  /** 旗・ゴールが、どの区間の終点か（旗 k → 区間 k、ゴール → 区間 waypoints.length） */
  const segmentOfItem = (i: number): number | null => {
    const item = overview.items[i]!;
    if (item.kind === "flag") return item.waypointIndex;
    if (item.kind === "goal") return waypoints.length;
    return null;
  };
  const selectedItem = overview.items.findIndex((_, i) => openSegment !== null && segmentOfItem(i) === openSegment);

  /* ---------- 詳細 ---------- */
  let detailView: ReactNode = null;
  if (detail) {
    const isGoal = detail.right.kind === "goal";
    const waypointIndex = detail.right.kind === "flag" ? detail.right.waypointIndex : null;
    const waypoint = waypointIndex !== null ? waypoints[waypointIndex] : undefined;
    const statusText = isGoal
      ? tx("ゴール", "Goal")
      : `${placeName(waypointIndex!)} ・ ${
          detail.tone === "past"
            ? tx("クリア", "Cleared")
            : detail.tone === "current"
              ? tx("次の旗", "Next flag")
              : tx("この先", "Ahead")
        }`;
    const title = isGoal ? goalTitle?.trim() || tx("ゴール", "Goal") : waypoint?.title ?? "";
    const description = isGoal ? "" : waypoint?.goal?.trim() ?? "";
    const meta =
      detail.total === 0
        ? tx("ここまでのステップはまだない", "No steps up to here yet")
        : detail.tone === "past"
          ? tx(`ここまでのステップ ${detail.total}つ ・ ぜんぶクリア`, `${detail.total} steps up to here · all done`)
          : detail.tone === "current"
            ? tx(`ここまでのステップ ${detail.doneCount}/${detail.total} おわった`, `${detail.doneCount}/${detail.total} steps done`)
            : tx(`ここまでのステップ ${detail.total}つ`, `${detail.total} steps up to here`);

    /** 区間に入るまでの線：終えた区間は実線、いまの区間は「いまここ」まで実線 */
    let solidUntil = -1;
    if (detail.tone === "past") solidUntil = detail.items.length;
    if (detail.tone === "current") {
      const nowAt = detail.items.findIndex((it) => it.kind === "step" && it.status === "current");
      solidUntil =
        nowAt >= 0
          ? nowAt
          : detail.items.filter((it) => (it.kind === "fold" ? it.side === "past" : it.status === "done")).length;
    }

    const caretLeft =
      selectedItem >= 0 ? `calc(11px + (100% - 22px) * ${(positions[selectedItem]! / 100).toFixed(4)})` : null;

    detailView = (
      <motion.div
        key={`detail-${detail.segmentIndex}`}
        initial={reduceMotion ? false : { opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.2, ease: "easeOut" }}
        className="relative mt-4 rounded-2xl bg-[#FFF3E0] px-4 py-3.5"
      >
        {caretLeft ? (
          <span
            className="absolute -top-1.5 -ml-[7px] h-3.5 w-3.5 rotate-45 rounded-[2px] bg-[#FFF3E0]"
            style={{ left: caretLeft }}
            aria-hidden
          />
        ) : null}
        <div className="flex items-start justify-between gap-2">
          <p
            className={`text-[11px] font-bold ${
              detail.tone === "future" && !isGoal ? "text-[#5F6368]" : "text-[#E65100]"
            }`}
          >
            {statusText}
          </p>
          {waypointIndex !== null && onSelectWaypoint ? (
            <button
              type="button"
              onClick={() => onSelectWaypoint(waypointIndex)}
              className="-my-1 -mr-1 flex min-h-8 shrink-0 items-center px-1 text-[12px] font-medium text-[#E65100] active:scale-[0.98] active:brightness-[0.85]"
            >
              {tx("詳しく ›", "Details ›")}
            </button>
          ) : null}
        </div>
        <p className="mt-0.5 text-[17px] font-black leading-snug text-[#202124]">{title}</p>
        {description ? (
          <p className="mt-1 text-[13px] leading-relaxed text-[#5F6368]">{description}</p>
        ) : null}

        <div className="mt-3.5 flex items-center">
          {detail.left.kind === "start" ? <StartDot /> : <FlagDot status={detail.left.status} size={28} />}
          {detail.total === 0 ? (
            <span className="relative mx-1 flex-1 border-t-[3px] border-dotted border-[#DADCE0]">
              <span className="absolute -top-[10px] left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#FFF3E0] px-2 text-[11px] text-[#5F6368]">
                {tx("まだステップはない", "No steps yet")}
              </span>
            </span>
          ) : (
            <span className="flex flex-1 items-center">
              {detail.items.map((it, j) => (
                <span key={it.kind === "step" ? it.stepId : `fold-${it.side}-${j}`} className="flex flex-1 items-center">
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
              <Line solid={detail.tone === "past"} className="min-w-1 flex-1" />
            </span>
          )}
          {detail.right.kind === "goal" ? (
            <GoalDot status={detail.right.status} />
          ) : (
            <FlagDot status={detail.right.status} size={28} />
          )}
        </div>
        <p className="mt-2.5 text-[11px] text-[#5F6368]">{meta}</p>
      </motion.div>
    );
  }

  return (
    <div>
      <div className="flex min-h-7 items-center justify-between text-[12px]">
        <span className="font-bold text-[#202124]">{tx("ロードマップ", "Roadmap")}</span>
        <Link
          href={listHref}
          className="font-medium text-[#E65100] active:scale-[0.98] active:brightness-[0.85]"
        >
          {waypoints.length > 0
            ? tx(`クリア ${clearedCount}/${waypoints.length} ・ 一覧 ›`, `Cleared ${clearedCount}/${waypoints.length} · List ›`)
            : tx("一覧 ›", "List ›")}
        </Link>
      </div>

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

        {overview.items.map((item, i) => {
          const seg = segmentOfItem(i);
          if (seg === null) return null;
          const isOpen = seg === openSegment;
          const label = item.kind === "goal" ? placeName("goal") : placeName(seg);
          return (
            <button
              key={`b-${i}`}
              type="button"
              aria-expanded={isOpen}
              aria-label={
                isOpen
                  ? tx(`${label}の詳しい内容を閉じる`, `Close details for ${label}`)
                  : tx(`${label}の詳しい内容を見る`, `Show details for ${label}`)
              }
              onClick={() => setSelected(isOpen ? null : seg)}
              className="absolute -top-2 flex h-[46px] w-11 -translate-x-1/2 items-center justify-center rounded-full active:scale-[0.98] active:brightness-[0.85] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FF9600]"
              style={{ left: pct(positions[i]!) }}
            >
              <span
                className={`h-[34px] w-[34px] rounded-full ${isOpen ? "shadow-[0_0_0_3px_#FFB74D]" : ""}`}
                aria-hidden
              />
            </button>
          );
        })}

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

      {detailView}
    </div>
  );
}
