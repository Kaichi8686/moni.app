"use client";

import { Check, ChevronDown, X } from "lucide-react";
import { useState } from "react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { MISSION_BTN_WHITE } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** はじめに見せる数。やってきたことと、まだのことが、どちらも最初から見えるようにする */
const MAX_SHOWN = 3;

export type GateMission = { id: string; title: string; doing?: boolean };

/** 「やってきたこと」「まだできていないこと」のひとまとまり。4件目からは「ほか◯件」を押すと下に出る */
function GateList({ label, empty, missions, done }: { label: string; empty: string; missions: GateMission[]; done: boolean }) {
  const { tx } = useI18n();
  const [open, setOpen] = useState(false);
  const hidden = missions.length - MAX_SHOWN;
  return (
    <section>
      <h3 className="text-[13px] font-extrabold text-[#202124]">
        {label}
        <span className="ml-2 font-semibold tabular-nums text-[#5f6368]">{missions.length}</span>
      </h3>
      {missions.length === 0 ? <p className="py-1.5 text-[13px] text-[#5f6368]">{empty}</p> : null}
      <ul className="mt-0.5">
        {(open ? missions : missions.slice(0, MAX_SHOWN)).map((mission) => (
          <li key={mission.id} className="flex items-start gap-2 py-1 text-[14px] leading-snug text-[#202124]">
            {done ? (
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF9600]" strokeWidth={3} aria-hidden />
            ) : (
              <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 border-[#d5d8dc]" aria-hidden />
            )}
            <span className={`min-w-0 flex-1 ${open ? "" : "truncate"}`}>{mission.title}</span>
            {mission.doing ? (
              <span className="shrink-0 text-[12px] font-bold text-[#C76F00]">{tx("いまやってる", "Doing now")}</span>
            ) : null}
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
  /** まだできていないこと */
  remaining: GateMission[];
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
  remaining,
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
          <p className="text-[12px] font-bold text-[#C76F00]">{tx("ここまでをふり返る", "Look back so far")}</p>
          <h2 id="step-gate-title" className="mt-0.5 line-clamp-2 text-[19px] font-black leading-[1.4] text-[#202124]">
            {title}
          </h2>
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
        {cleared.length + remaining.length > 0 ? (
          <>
            <GateList
              done
              label={tx("やってきたこと", "What you did")}
              empty={tx("まだないよ", "Nothing yet")}
              missions={cleared}
            />
            <GateList
              done={false}
              label={tx("まだできていないこと", "Not done yet")}
              empty={tx("ぜんぶ終わったよ！", "All done!")}
              missions={remaining}
            />
          </>
        ) : null}
        <div className="rounded-2xl bg-[#FFF3E0] px-3.5 py-2.5">
          <p className="text-[12px] font-bold text-[#9A5200]">{tx("できたの目印", "How you’ll know")}</p>
          <p className="mt-0.5 whitespace-pre-wrap text-[14px] font-bold leading-relaxed text-[#202124]">
            {mark ||
              tx("目印は決めていないよ。胸をはって「そうなった」と言えたらOK", "No marker set. If you can honestly say it’s true, you’re there")}
          </p>
        </div>
      </div>
      <div className="-mx-[18px] shrink-0 border-t border-[#eceef0] px-[18px] pt-3">
      {error ? (
        <p className="pb-3 text-center text-[13px] font-bold text-[#d93025]" role="alert">
          {error}
        </p>
      ) : null}
      <DuoButton fullWidth disabled={busy} onClick={onAchieve}>
        {busy
          ? tx("反映中…", "Updating…")
          : isWaypoint
            ? tx("着いた！", "We’re there!")
            : tx("できた！次のステップへ", "Done! Next step")}
      </DuoButton>
      {onAddMissions ? (
        <button
          type="button"
          disabled={busy}
          onClick={onAddMissions}
          className={`${MISSION_BTN_WHITE} mb-1 mt-3 min-h-[46px] w-full rounded-2xl text-[15px] shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-[4px]`}
        >
          {tx("まだかも。ミッションを足す", "Not yet. Add missions")}
        </button>
      ) : null}
      </div>
    </MissionSheet>
  );
}
