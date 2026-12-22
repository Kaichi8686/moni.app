"use client";

import { Fragment, useEffect, useRef } from "react";
import { Check, Flag } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Step = { id: string; title: string; completed: boolean };

type Props = {
  steps: Step[];
  /** 表示中のステップ（null = ステップ未設定のミッション） */
  activeId: string | null;
  /** ロードマップ上でいま取り組んでいるステップ */
  currentId: string | null;
  /** ステップ未設定のミッションがあるとき「他」を出す */
  showUnassigned: boolean;
  onSelect: (id: string | null) => void;
};

// 見た目より広く押せるようにする
const HIT = "relative shrink-0 after:absolute after:-inset-2 after:content-['']";
const NODE = `${HIT} inline-flex h-7 w-7 select-none items-center justify-center rounded-full text-[13px] font-bold tabular-nums transition active:scale-95`;
const NODE_ACTIVE = `${HIT} -mt-1 inline-flex h-[38px] min-w-[38px] select-none items-center justify-center rounded-full bg-[#FF9600] px-1 text-[17px] font-extrabold tabular-nums text-white shadow-[0_4px_0_#D97706]`;

/** ゴールまでの全ステップの道のり。数字を押すとそのステップを開く */
export function MissionStepPath({ steps, activeId, currentId, showUnassigned, onSelect }: Props) {
  const { tx } = useI18n();
  const scrollerRef = useRef<HTMLElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  // ステップが多いとき、表示中のステップを真ん中に寄せる（ページ自体は動かさない）
  useEffect(() => {
    const scroller = scrollerRef.current;
    const node = activeRef.current;
    if (!scroller || !node) return;
    const offset = node.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft;
    scroller.scrollLeft = offset - scroller.clientWidth / 2 + node.offsetWidth / 2;
  }, [activeId, steps.length]);

  return (
    <nav
      ref={scrollerRef}
      aria-label={tx("ゴールまでのステップ", "Steps to the goal")}
      className="scrollbar-hide -mx-4 overflow-x-auto px-4"
    >
      <div className="flex h-[58px] min-w-full items-center">
        {steps.map((step, index) => {
          const active = step.id === activeId;
          const current = step.id === currentId;
          const tone = step.completed
            ? "bg-[#FFE0A8] text-[#9A5B1F]"
            : current
              ? "bg-[#FFF3E0] text-[#C76F00] shadow-[inset_0_0_0_2px_#FF9600]"
              : "bg-[#f1f3f4] text-[#5f6368]";
          return (
            <Fragment key={step.id}>
              <button
                ref={active ? activeRef : undefined}
                type="button"
                onClick={() => onSelect(step.id)}
                className={active ? NODE_ACTIVE : `${NODE} ${tone}`}
                aria-current={active ? "step" : undefined}
                aria-label={
                  tx(`ステップ${index + 1}：${step.title}`, `Step ${index + 1}: ${step.title}`) +
                  (step.completed ? tx("（達成）", " (done)") : "")
                }
              >
                {step.completed && !active ? <Check className="h-[15px] w-[15px]" strokeWidth={3} aria-hidden /> : index + 1}
              </button>
              <span
                className={`h-[3px] min-w-5 flex-1 ${step.completed ? "bg-[#FFE0A8]" : "bg-[#f1f3f4]"}`}
                aria-hidden
              />
            </Fragment>
          );
        })}
        <Flag className="ml-2 h-5 w-5 shrink-0 text-[#202124]" strokeWidth={2} aria-hidden />
        {showUnassigned ? (
          <button
            ref={activeId === null ? activeRef : undefined}
            type="button"
            onClick={() => onSelect(null)}
            className={`ml-5 ${activeId === null ? `${NODE_ACTIVE} text-[14px]` : `${NODE} bg-[#f1f3f4] text-[12px] text-[#5f6368]`}`}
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
