"use client";

import { Fragment, useEffect, useRef } from "react";
import { Check, Flag, House, Star } from "lucide-react";
import { MissionPips } from "@/components/projects/workspace/missions/MissionPips";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { isPhaseCompleted } from "@/lib/roadmap/nearHorizon";
import type { JourneyNode } from "@/lib/roadmap/stepJourney";

type PathPhase = { id: string; title: string; status: string };

type Props = {
  nodes: JourneyNode<PathPhase>[];
  /** 表示中のステップ（null = ステップ未設定のミッション） */
  activeId: string | null;
  /** ロードマップ上でいま取り組んでいるステップ */
  currentId: string | null;
  /** 表示中のステップのミッション。このステップの手前にマスとして並べる */
  missions: { done: number; total: number };
  /** ミッションを持つ中間地点・横置きは、旗や点からも開けるようにする */
  hasMissions: (phaseId: string) => boolean;
  /** ステップ未設定のミッションがあるとき「他」を出す */
  showUnassigned: boolean;
  onSelect: (id: string | null) => void;
};

// 見た目より広く押せるようにする
const HIT = "relative shrink-0 after:absolute after:-inset-2 after:content-['']";
const NODE = `${HIT} inline-flex h-7 w-7 select-none items-center justify-center rounded-full text-[13px] font-bold tabular-nums transition active:scale-95`;
const NODE_ACTIVE = `${HIT} inline-flex h-[38px] min-w-[38px] select-none items-center justify-center rounded-full px-1 text-[17px] font-extrabold tabular-nums`;
/** めざしている途中は輪、ミッションを全部こなしたら塗りつぶす */
const TARGET_OPEN = "bg-white text-[#C76F00] shadow-[inset_0_0_0_2.5px_#FF9600]";
const TARGET_FULL = "bg-[#FF9600] text-white shadow-[0_4px_0_#D97706]";

function Dots({ solid }: { solid: boolean }) {
  return solid ? (
    <span className="mx-1 h-[3px] min-w-4 flex-1 rounded-full bg-[#FFE0A8]" aria-hidden />
  ) : (
    <span className="mx-1 min-w-4 flex-1 border-t-[3px] border-dotted border-[#dadce0]" aria-hidden />
  );
}

/** ゴールまでの道。ステップを押すと開く。開いているステップの手前には、ミッションがマスとして並ぶ */
export function MissionStepPath({
  nodes,
  activeId,
  currentId,
  missions,
  hasMissions,
  showUnassigned,
  onSelect,
}: Props) {
  const { tx } = useI18n();
  const scrollerRef = useRef<HTMLElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  // 長い道でも、手前のマスと開いているステップが見えるように寄せる（ページ自体は動かさない）
  useEffect(() => {
    const scroller = scrollerRef.current;
    const node = activeRef.current;
    if (!scroller || !node) return;
    const offset = node.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft;
    scroller.scrollLeft = offset - scroller.clientWidth * 0.62;
  }, [activeId, nodes.length, missions.total]);

  const cleared = missions.total > 0 && missions.done >= missions.total;

  return (
    <nav
      ref={scrollerRef}
      aria-label={tx("ゴールまでの道のり", "The road to the goal")}
      className="scrollbar-hide -mx-4 overflow-x-auto px-4"
    >
      <div className="flex h-[58px] min-w-full items-center">
        {nodes.map((node, index) => {
          const { phase } = node;
          const active = phase.id === activeId;
          const completed = isPhaseCompleted(phase.status);
          const current = phase.id === currentId;
          const doneNote = completed ? tx("（達成）", " (done)") : "";

          const connector = active ? (
            <>
              {index === 0 ? (
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFE0A8] text-[#9A5B1F]">
                  <House className="h-[15px] w-[15px]" strokeWidth={2.4} aria-hidden />
                </span>
              ) : null}
              <MissionPips done={missions.done} total={missions.total} showMe={current} />
            </>
          ) : index > 0 ? (
            <Dots solid={completed} />
          ) : null;

          const label =
            node.kind === "step"
              ? tx(`ステップ${node.number}：${phase.title}`, `Step ${node.number}: ${phase.title}`)
              : node.kind === "waypoint"
                ? tx(`中間地点${node.index + 1}：${phase.title}`, `Waypoint ${node.index + 1}: ${phase.title}`)
                : tx(`横のステップ：${phase.title}`, `Side step: ${phase.title}`);

          // 旗と横置きは目印。中にミッションがあるときだけ開ける
          if (node.kind !== "step" && !active && !hasMissions(phase.id)) {
            return node.kind === "side" ? null : (
              <Fragment key={phase.id}>
                {connector}
                <span
                  role="img"
                  aria-label={label + doneNote}
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center ${completed ? "text-[#FF9600]" : "text-[#5f6368]"}`}
                >
                  <Flag className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden />
                </span>
              </Fragment>
            );
          }

          const tone = completed
            ? "bg-[#FFE0A8] text-[#9A5B1F]"
            : current
              ? "bg-[#FFF3E0] text-[#C76F00] shadow-[inset_0_0_0_2px_#FF9600]"
              : "bg-[#f1f3f4] text-[#5f6368]";
          return (
            <Fragment key={phase.id}>
              {connector}
              <button
                ref={active ? activeRef : undefined}
                type="button"
                onClick={() => onSelect(phase.id)}
                className={active ? `${NODE_ACTIVE} ${completed || cleared ? TARGET_FULL : TARGET_OPEN}` : `${NODE} ${tone}`}
                aria-current={active ? "step" : undefined}
                aria-label={label + doneNote}
              >
                {node.kind === "waypoint" ? (
                  <Flag className="h-[15px] w-[15px]" strokeWidth={2.6} aria-hidden />
                ) : completed ? (
                  <Check className={active ? "h-5 w-5" : "h-[15px] w-[15px]"} strokeWidth={3} aria-hidden />
                ) : node.kind === "side" ? (
                  <span className="h-2 w-2 rounded-full bg-current" />
                ) : (
                  node.number
                )}
              </button>
            </Fragment>
          );
        })}
        <Dots solid={false} />
        <span
          role="img"
          aria-label={tx("ゴール", "Goal")}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-[#202124]"
        >
          <Star className="h-5 w-5" strokeWidth={2} aria-hidden />
        </span>
        {showUnassigned ? (
          <button
            ref={activeId === null ? activeRef : undefined}
            type="button"
            onClick={() => onSelect(null)}
            className={`ml-4 ${
              activeId === null
                ? `${NODE_ACTIVE} ${TARGET_OPEN} !text-[14px]`
                : `${NODE} bg-[#f1f3f4] text-[12px] text-[#5f6368]`
            }`}
            aria-current={activeId === null ? "step" : undefined}
            aria-label={tx("ステップ未設定のミッション", "Missions without a step")}
          >
            {tx("他", "–")}
          </button>
        ) : null}
      </div>
    </nav>
  );
}
