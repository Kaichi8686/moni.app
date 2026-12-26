"use client";

import { Check, ChevronDown, Flag, X } from "lucide-react";
import { useState } from "react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { MISSION_BTN_WHITE } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** はじめに見せる数。やってきたことと、まだのことが、どちらも最初から見えるようにする */
const MAX_SHOWN = 3;

export type GateMission = { id: string; title: string };

/** 「やったこと」「未着手」のひとまとまり。見るだけで、ミッションは押せない。4件目からは「ほか◯件」を押すと下に出る */
function GateList({ label, empty, missions, done }: { label: string; empty: string; missions: GateMission[]; done: boolean }) {
  const { tx } = useI18n();
  const [open, setOpen] = useState(false);
  const hidden = missions.length - MAX_SHOWN;
  return (
    <section className={`rounded-2xl px-3.5 pb-2 pt-3 ${done ? "bg-[#FFF8EE]" : "bg-[#f6f7f8]"}`}>
      <h3 className="text-[14px] font-extrabold text-[#202124]">
        {label}
        <span className="ml-2 font-semibold tabular-nums text-[#5f6368]">{missions.length}</span>
      </h3>
      {missions.length === 0 ? <p className="py-1.5 text-[13px] text-[#5f6368]">{empty}</p> : null}
      <ul className="mt-0.5">
        {(open ? missions : missions.slice(0, MAX_SHOWN)).map((mission) => (
          <li key={mission.id} className="flex items-start gap-2.5 py-1.5 text-[14px] leading-snug text-[#202124]">
            {done ? (
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF9600]" strokeWidth={3} aria-hidden />
            ) : (
              <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 border-[#d5d8dc] bg-white" aria-hidden />
            )}
            <span className={`min-w-0 flex-1 ${open ? "" : "truncate"}`}>{mission.title}</span>
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="-ml-2 flex min-h-10 items-center gap-1 rounded-lg px-2 text-[13px] font-bold text-[#C76F00] active:opacity-60"
        >
          {open ? tx("3件だけ見る", "Show 3") : tx(`ほか${hidden}件`, `${hidden} more`)}
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2.6} aria-hidden />
        </button>
      ) : null}
    </section>
  );
}

type Props = {
  kind: "step" | "side" | "waypoint";
  title: string;
  /** できたの目印 */
  mark: string;
  /** やってきたこと。最近クリアした順 */
  cleared: GateMission[];
  /** いまやってる数。未着手には入れない */
  doingCount: number;
  /** まだ始めていないこと */
  untouched: GateMission[];
  busy: boolean;
  error: string;
  onClose: () => void;
  onAchieve: () => void;
  /** まだかも → ミッションを足す（中間地点では出さない） */
  onAddMissions?: () => void;
};

/** やり終えた ≠ できた。目印と見くらべて、自分たちで「できた」を決める */
export function StepGateSheet({
  kind,
  title,
  mark,
  cleared,
  doingCount,
  untouched,
  busy,
  error,
  onClose,
  onAchieve,
  onAddMissions,
}: Props) {
  const { tx } = useI18n();
  const isWaypoint = kind === "waypoint";
  return (
    <MissionSheet labelledBy="step-gate-title" onClose={onClose} locked={busy} className="flex flex-col !overflow-hidden">
      <div className="mt-2 flex shrink-0 items-start gap-2">
        <div className="min-w-0 flex-1 pt-1.5">
          <h2 id="step-gate-title" className="line-clamp-2 text-[19px] font-black leading-[1.4] text-[#202124]">
            {title}
          </h2>
          {mark ? (
            <p className="mt-1 flex items-start gap-1.5 text-[13px] leading-snug text-[#5f6368]">
              <Flag className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF9600]" strokeWidth={2.6} aria-hidden />
              <span className="sr-only">{tx("できたの目印", "How you’ll know")}</span>
              <span className="line-clamp-2 min-w-0">{mark}</span>
            </p>
          ) : null}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#5f6368] active:bg-[#f1f3f4]"
          aria-label={tx("とじる", "Close")}
        >
          <X className="h-5 w-5" strokeWidth={2.4} aria-hidden />
        </button>
      </div>
      {/* 題名とボタンは動かさず、ここだけ上下にスライドする */}
      <div className="-mx-[18px] mt-2.5 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-[18px] pb-3">
        {cleared.length + doingCount + untouched.length > 0 ? (
          <>
            <GateList
              done
              label={tx("やったこと", "Done")}
              empty={tx("まだないよ", "Nothing yet")}
              missions={cleared}
            />
            {doingCount > 0 ? (
              <p className="flex items-center gap-2.5 px-3.5 text-[14px] font-extrabold text-[#202124]">
                <span className="h-4 w-4 shrink-0 rounded-full border-2 border-[#FF9600] bg-white" aria-hidden />
                <span>
                  {tx("いまやってる", "Doing now")}
                  <span className="ml-2 font-semibold tabular-nums text-[#5f6368]">{doingCount}</span>
                </span>
              </p>
            ) : null}
            <GateList
              done={false}
              label={tx("未着手", "Not started")}
              empty={tx("もうないよ", "None left")}
              missions={untouched}
            />
          </>
        ) : null}
      </div>
      <div className="-mx-[18px] shrink-0 border-t border-[#eceef0] px-[18px] pt-3">
        {error ? (
        <p className="pb-3 text-center text-[13px] font-bold text-[#d93025]" role="alert">
          {error}
        </p>
      ) : null}
        <div className="flex items-stretch gap-2.5 pb-1">
          {onAddMissions ? (
            <button
              type="button"
              disabled={busy}
              onClick={onAddMissions}
              className={`${MISSION_BTN_WHITE} min-h-[46px] flex-1 whitespace-nowrap rounded-2xl text-[14px] shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-[4px]`}
            >
              {tx("ミッションを足す", "Add missions")}
            </button>
          ) : null}
          <DuoButton className="flex-1 !px-3" disabled={busy} onClick={onAchieve}>
            {busy ? tx("反映中…", "Updating…") : isWaypoint ? tx("着いた！", "We’re there!") : tx("できた！", "Done!")}
          </DuoButton>
        </div>
      </div>
    </MissionSheet>
  );
}
