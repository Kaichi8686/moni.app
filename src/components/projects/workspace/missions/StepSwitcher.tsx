"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { MISSION_BTN_WHITE } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Stop = { id: string | null; title: string };

type Props = {
  /** 「ステップ2 ・ いまここ」 */
  eyebrow: string;
  title: string;
  prev: Stop | null;
  next: Stop | null;
  /** いまのステップ以外を見ているときだけ */
  current: { id: string; number: number | null } | null;
  onSelect: (id: string | null) => void;
};

function Arrow({ stop, dir, onSelect }: { stop: Stop | null; dir: "prev" | "next"; onSelect: Props["onSelect"] }) {
  const { tx } = useI18n();
  const Icon = dir === "prev" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      disabled={!stop}
      onClick={() => stop && onSelect(stop.id)}
      className={`${MISSION_BTN_WHITE} h-11 w-11 shrink-0 rounded-[14px] enabled:shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-[4px] disabled:bg-[#f6f7f8] disabled:text-[#9aa0a6]`}
      aria-label={
        dir === "prev"
          ? tx(`前のステップ${stop ? `：${stop.title}` : ""}`, `Previous step${stop ? `: ${stop.title}` : ""}`)
          : tx(`次のステップ${stop ? `：${stop.title}` : ""}`, `Next step${stop ? `: ${stop.title}` : ""}`)
      }
    >
      <Icon className="h-6 w-6" strokeWidth={3} aria-hidden />
    </button>
  );
}

/** ステップ名と、その両側の矢印。道の丸を押せると気づかなくても、ステップを行き来できる */
export function StepSwitcher({ eyebrow, title, prev, next, current, onSelect }: Props) {
  const { tx } = useI18n();
  return (
    <>
      <div className="mt-1.5 flex items-center gap-2.5">
        {prev || next ? <Arrow stop={prev} dir="prev" onSelect={onSelect} /> : null}
        <div className="min-w-0 flex-1 text-center" aria-live="polite">
          {eyebrow ? <p className="text-[12px] font-bold text-[#C76F00]">{eyebrow}</p> : null}
          <h1 className="mt-0.5 line-clamp-3 text-balance text-[19px] font-black leading-[1.4] text-[#202124] [word-break:auto-phrase]">
            {title}
          </h1>
        </div>
        {prev || next ? <Arrow stop={next} dir="next" onSelect={onSelect} /> : null}
      </div>
      {current ? (
        <button
          type="button"
          onClick={() => onSelect(current.id)}
          className="relative mx-auto mt-3 block rounded-full bg-[#FFF3E0] px-4 py-2 text-[12.5px] font-bold text-[#9A5200] transition after:absolute after:-inset-1 after:content-[''] active:scale-[0.98]"
        >
          {current.number
            ? tx(`いまのステップ（${current.number}）にもどる`, `Back to the current step (${current.number})`)
            : tx("いまのステップにもどる", "Back to the current step")}
        </button>
      ) : null}
    </>
  );
}
