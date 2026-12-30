"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Flag, House, Star } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { StartEntry } from "@/lib/projects/starterRoad";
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
  /** はじめにやったこと（スタートを押したときに出す） */
  startEntries?: readonly StartEntry[];
  /** 詳細の「詳しく」を押したとき（中間地点のシートを開く） */
  onSelectWaypoint?: (index: number) => void;
  /** ゴールを押したとき、ここまでのまとめを開ける */
  summary?: {
    exists: boolean;
    busy: boolean;
    error: string;
    onOpen: () => void;
  };
};

function pct(v: number) {
  return `${v.toFixed(3)}%`;
}

export function FlagDot({ status, size = 24 }: { status: TrackStatus; size?: number }) {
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

export function StartDot({ size = 28 }: { size?: number }) {
  return (
    <span
      className="flex items-center justify-center rounded-full bg-[#FF9600] text-white"
      style={{ width: size, height: size }}
    >
      <House className="h-[15px] w-[15px]" strokeWidth={2.2} aria-hidden />
    </span>
  );
}

export function GoalDot({ status, size = 28 }: { status: TrackStatus; size?: number }) {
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

export function NowDot({ size = 22 }: { size?: number }) {
  return (
    <span className="relative flex shrink-0" style={{ width: size, height: size }}>
      <span
        className="absolute inset-0 rounded-full bg-[#FF9600]/30 motion-safe:animate-ping"
        aria-hidden
      />
      {/* 輪と中心の丸を別々の要素にすると、端数の位置で丸だけずれる。1枚のSVGで描いて中心をそろえる */}
      <svg className="relative block" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={size / 2 - 1.5} fill="#fff" stroke="#FF9600" strokeWidth={3} />
        <circle cx={size / 2} cy={size / 2} r={3.5} fill="#FF9600" />
      </svg>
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
 * 下の吹き出しは2種類で、指している場所と中身をそろえる。
 * - ふだん: 「いまここ」を指して、いまの区間（地点 → 地点）のステップを出す
 * - 旗・ゴールを押したとき: その旗を指して、到達状態と詳細を出す。もう一度押すといまの区間に戻る
 * - スタートを押したとき: はじめにやったことを出す
 * - 地点のあいだを押したとき: そこを指して、その区間のステップを出す。「いまここ」を押すといまの区間に戻る
 */
export function RoadmapTwoLevelTrack({
  waypoints,
  segments,
  currentStepId,
  listHref,
  goalTitle,
  startEntries = [],
  onSelectWaypoint,
  summary,
}: Props) {
  const { tx, locale } = useI18n();
  const reduceMotion = useReducedMotion();
  /**
   * 押した場所。null ならいまの区間を出す。
   * place: -1 = スタート、k = 中間地点 k、waypoints.length = ゴール / section: 区間の番号
   */
  const [selected, setSelected] = useState<{ kind: "place" | "section"; index: number } | null>(null);

  const overview = useMemo(
    () => buildOverviewTrack(waypoints, segments, currentStepId),
    [currentStepId, segments, waypoints],
  );
  const positions = useMemo(() => overviewPositions(overview), [overview]);
  const clearedCount = waypoints.filter((wp) => wp.completed).length;
  const active = activeSegmentOf(waypoints);

  /** 省略などで道から消えた区間は、いまの区間に戻す */
  const selectedGap =
    selected?.kind === "section"
      ? overview.segments.find((seg) => seg.segmentIndex === selected.index) ?? null
      : null;
  const sectionIndex = selectedGap?.segmentIndex ?? active;
  const section = useMemo(
    () => buildZoomTrack(waypoints, segments, sectionIndex, currentStepId),
    [currentStepId, sectionIndex, segments, waypoints],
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

  /** 押せる地点の番号（スタート → -1、旗 k → k、ゴール → waypoints.length） */
  const placeOfItem = (i: number): number | null => {
    const item = overview.items[i]!;
    if (item.kind === "start") return -1;
    if (item.kind === "flag") return item.waypointIndex;
    if (item.kind === "goal") return waypoints.length;
    return null;
  };
  /** 省略などで道から消えた旗は、選んでいない扱いにする */
  const selectedAt =
    selected?.kind === "place" ? overview.items.findIndex((_, i) => placeOfItem(i) === selected.index) : -1;
  const selectedItem = selectedAt >= 0 ? overview.items[selectedAt]! : null;

  const caretAt = selectedItem
    ? positions[selectedAt]!
    : selectedGap && !selectedGap.isActive
      ? (positions[selectedGap.from]! + positions[selectedGap.from + 1]!) / 2
      : markerLeft;
  /** 端の地点でも、矢印が吹き出しの角丸からはみ出さないようにする */
  const caretLeft =
    caretAt !== null ? `clamp(24px, 11px + (100% - 22px) * ${(caretAt / 100).toFixed(4)}, 100% - 24px)` : null;

  /* ---------- 吹き出しの中身 ---------- */
  let bubble: ReactNode;
  if (selectedItem?.kind === "start") {
    const labels: Record<StartEntry["square"], string> = {
      idea: tx("やりたいこと", "The idea"),
      goal: tx("行きたかったところ", "Where you wanted to go"),
      who: tx("喜んでほしい人", "Who you wanted to make happy"),
      step: tx("最初の一歩", "The first step"),
    };
    const dateOf = (at: string | null) => {
      const date = at ? new Date(at) : null;
      if (!date || Number.isNaN(date.getTime())) return "";
      return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", {
        timeZone: "Asia/Tokyo",
        year: "numeric",
        month: "numeric",
        day: "numeric",
      }).format(date);
    };
    bubble = (
      <>
        <p className="text-[11px] font-bold text-[#E65100]">{placeName("start")}</p>
        <p className="mt-0.5 text-[17px] font-black leading-snug text-[#202124]">
          {tx("はじめにやったこと", "How it started")}
        </p>
        {startEntries.length === 0 ? (
          <p className="mt-2 text-[13px] text-[#5F6368]">{tx("はじめの記録はありません", "No record of the start")}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {startEntries.map((entry) => (
              <li key={entry.square} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FF9600] text-white">
                  <Check className="h-3 w-3" strokeWidth={3.5} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex justify-between gap-2 text-[11px] text-[#5F6368]">
                    <span>{labels[entry.square]}</span>
                    <span className="shrink-0 tabular-nums">{dateOf(entry.at)}</span>
                  </p>
                  <p className="whitespace-pre-line break-words text-[14px] font-bold leading-snug text-[#202124]">
                    {entry.text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  } else if (selectedItem?.kind === "goal") {
    bubble = (
      <>
        <p className="text-[11px] font-bold text-[#E65100]">{tx("プロジェクトのゴール", "Project goal")}</p>
        <p className="mt-0.5 text-[17px] font-black leading-snug text-[#202124]">
          {goalTitle?.trim() || tx("ゴール", "Goal")}
        </p>
        {summary ? (
          <div className="mt-3">
            <p className="text-[12px] leading-relaxed text-[#5F6368]">
              {tx(
                "ここまでやってきたことを、ドキュメントにまとめて残そう",
                "Write up what you did in a document",
              )}
            </p>
            <button
              type="button"
              disabled={summary.busy}
              onClick={summary.onOpen}
              className="mt-2 flex min-h-11 w-full items-center justify-center rounded-xl bg-[#FF9600] px-3 text-[14px] font-bold text-white active:brightness-95 disabled:opacity-50"
            >
              {summary.busy
                ? tx("用意しています…", "Getting it ready…")
                : summary.exists
                  ? tx("まとめを開く", "Open the summary")
                  : tx("ドキュメントにまとめる", "Write the summary")}
            </button>
            {summary.error ? <p className="mt-1.5 text-[12px] text-[#c5221f]">{summary.error}</p> : null}
          </div>
        ) : null}
      </>
    );
  } else if (selectedItem?.kind === "flag") {
    const index = selectedItem.waypointIndex;
    const waypoint = waypoints[index]!;
    const description = waypoint.goal?.trim() ?? "";
    const statusLabel =
      selectedItem.status === "done"
        ? tx("クリア", "Cleared")
        : selectedItem.status === "current"
          ? tx("次の旗", "Next flag")
          : tx("この先", "Ahead");
    bubble = (
      <>
        <div className="flex items-start justify-between gap-2">
          <p
            className={`text-[11px] font-bold ${
              selectedItem.status === "upcoming" ? "text-[#5F6368]" : "text-[#E65100]"
            }`}
          >
            {placeName(index)} ・ {statusLabel}
          </p>
          {onSelectWaypoint ? (
            <button
              type="button"
              onClick={() => onSelectWaypoint(index)}
              className="-my-1 -mr-1 flex min-h-8 shrink-0 items-center px-1 text-[12px] font-medium text-[#E65100] active:scale-[0.98] active:brightness-[0.85]"
            >
              {tx("詳しく ›", "Details ›")}
            </button>
          ) : null}
        </div>
        <p className="mt-1.5 text-[11px] text-[#5F6368]">{tx("到達状態", "Where you’ll be")}</p>
        <p className="text-[17px] font-black leading-snug text-[#202124]">{waypoint.title}</p>
        {description ? (
          <>
            <p className="mt-2.5 text-[11px] text-[#5F6368]">{tx("詳細", "Details")}</p>
            <p className="whitespace-pre-line text-[13px] leading-relaxed text-[#202124]">{description}</p>
          </>
        ) : null}
      </>
    );
  } else {
    /** 「いまここ」までは実線。いまのステップがなければ、終わったところまで */
    const nowAt = section.items.findIndex((it) => it.kind === "step" && it.status === "current");
    const solidUntil =
      section.tone === "past"
        ? section.items.length
        : nowAt >= 0
        ? nowAt
        : section.items.filter((it) => (it.kind === "fold" ? it.side === "past" : it.status === "done")).length - 1;
    const from = section.left.kind === "start" ? placeName("start") : placeName(section.left.waypointIndex);
    const to = section.right.kind === "goal" ? placeName("goal") : placeName(section.right.waypointIndex);
    bubble = (
      <>
        <p className="text-[13px] font-bold text-[#202124]">
          {from} → {to}
        </p>
        <div className="mt-3.5 flex items-center">
          {section.left.kind === "start" ? <StartDot /> : <FlagDot status={section.left.status} size={28} />}
          {section.total === 0 ? (
            <span className="relative mx-1 flex-1 border-t-[3px] border-dotted border-[#DADCE0]">
              <span className="absolute -top-[10px] left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#FFF3E0] px-2 text-[11px] text-[#5F6368]">
                {tx("まだステップはない", "No steps yet")}
              </span>
            </span>
          ) : (
            <span className="flex flex-1 items-center">
              {section.items.map((it, j) => (
                <span key={it.kind === "step" ? it.stepId : `fold-${it.side}-${j}`} className="flex flex-1 items-center">
                  <Line solid={j <= solidUntil} className="min-w-1 flex-1" />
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
              <Line solid={section.tone === "past"} className="min-w-1 flex-1" />
            </span>
          )}
          {section.right.kind === "goal" ? (
            <GoalDot status={section.right.status} />
          ) : (
            <FlagDot status={section.right.status} size={28} />
          )}
        </div>
        {section.total > 0 ? (
          <p className="mt-2.5 text-[11px] text-[#5F6368]">
            {tx(
              `ステップ ${section.doneCount}/${section.total} おわった`,
              `${section.doneCount}/${section.total} steps done`,
            )}
          </p>
        ) : null}
      </>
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

        {/* 地点のあいだ。見た目は道のまま、押すとその区間が開く（旗のボタンはこの上に重なる） */}
        {overview.segments.map((seg) => {
          const to = seg.segmentIndex;
          /** ⋯の隣は押せない */
          if (to === null) return null;
          const fromName = placeName(to === 0 ? "start" : to - 1);
          const toName = placeName(to >= waypoints.length ? "goal" : to);
          return (
            <button
              key={`g-${seg.from}`}
              type="button"
              aria-label={
                seg.isActive
                  ? tx("いまここの区間を見る", "Show the section you are in")
                  : tx(`${fromName}から${toName}の区間を見る`, `Show the section from ${fromName} to ${toName}`)
              }
              onClick={() => setSelected(seg.isActive ? null : { kind: "section", index: to })}
              className="absolute -top-2 h-[64px] rounded-[10px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FF9600]"
              style={{
                left: pct(positions[seg.from]!),
                width: pct(positions[seg.from + 1]! - positions[seg.from]!),
              }}
            />
          );
        })}

        {overview.items.map((item, i) => {
          const place = placeOfItem(i);
          if (place === null) return null;
          const isOpen = i === selectedAt;
          const label = placeName(item.kind === "goal" || item.kind === "start" ? item.kind : place);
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
              onClick={() => setSelected(isOpen ? null : { kind: "place", index: place })}
              className="absolute -top-2 flex h-[46px] w-10 -translate-x-1/2 items-center justify-center rounded-full active:scale-[0.98] active:brightness-[0.85] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#FF9600]"
              style={{ left: pct(positions[i]!) }}
            >
              <span
                className={`h-[34px] w-[34px] shrink-0 rounded-full ${isOpen ? "shadow-[0_0_0_3px_#FFB74D]" : ""}`}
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
              className="absolute -top-2 flex h-[46px] w-10 -translate-x-1/2 items-center justify-center active:scale-[0.98] active:brightness-[0.85]"
              style={{ left: pct(positions[i]!) }}
            >
              <FoldPill side={item.side} />
            </Link>
          ) : null,
        )}
      </div>

      {/* 文字の上でも、下の区間ボタンが押せるようにする */}
      <div className="pointer-events-none relative mx-[11px] mt-1.5 h-4 text-[11px] text-[#5F6368]">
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

      <motion.div
        key={selectedItem ? `place-${selected?.index}` : `section-${sectionIndex}`}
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
        {bubble}
      </motion.div>
    </div>
  );
}
