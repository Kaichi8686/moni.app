"use client";

import { Check } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { MISSION_BTN_WHITE } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";

const MAX_DONE = 5;

type Props = {
  kind: "step" | "side" | "waypoint";
  title: string;
  /** できたの目印 */
  mark: string;
  clearedTitles: string[];
  openCount: number;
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
  clearedTitles,
  openCount,
  busy,
  error,
  onClose,
  onAchieve,
  onAddMissions,
}: Props) {
  const { tx } = useI18n();
  const isWaypoint = kind === "waypoint";
  const hidden = clearedTitles.length - MAX_DONE;
  return (
    <MissionSheet labelledBy="step-gate-title" onClose={onClose} locked={busy}>
      <p className={`mt-4 text-[12px] font-bold ${openCount > 0 ? "text-[#d93025]" : "text-[#C76F00]"}`}>
        {openCount > 0
          ? tx(`ミッションがまだ${openCount}つ残ってる`, `${openCount} mission${openCount === 1 ? "" : "s"} still open`)
          : clearedTitles.length > 0
            ? tx(`ミッションを${clearedTitles.length}つクリアした`, `${clearedTitles.length} missions cleared`)
            : isWaypoint
              ? tx("中間地点", "Waypoint")
              : tx("めざす状態", "Where you want to be")}
      </p>
      <h2 id="step-gate-title" className="mt-0.5 text-[22px] font-black leading-[1.4] text-[#202124]">
        「{title}」
        <br />
        {isWaypoint ? tx("ここに着いた？", "Are you there?") : tx("できた？", "Did you do it?")}
      </h2>
      <div className="mb-4 mt-3.5 rounded-2xl bg-[#FFF3E0] px-3.5 py-3">
        <p className="text-[12px] font-bold text-[#9A5200]">{tx("できたの目印", "How you’ll know")}</p>
        <p className="mt-0.5 whitespace-pre-wrap text-[15px] font-bold leading-relaxed text-[#202124]">
          {mark ||
            tx("目印は決めていないよ。胸をはって「そうなった」と言えたらOK", "No marker set. If you can honestly say it’s true, you’re there")}
        </p>
      </div>
      {clearedTitles.length > 0 ? (
        <>
          <p className="text-[12px] font-semibold text-[#5f6368]">{tx("やってきたこと", "What you did")}</p>
          <ul className="mb-4 mt-1">
            {clearedTitles.slice(0, MAX_DONE).map((item, index) => (
              <li key={index} className="flex items-start gap-2 py-1 text-[14px] leading-snug text-[#202124]">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FF9600]" strokeWidth={3} aria-hidden />
                <span className="min-w-0">{item}</span>
              </li>
            ))}
            {hidden > 0 ? (
              <li className="py-1 pl-6 text-[12px] text-[#5f6368]">{tx(`ほか${hidden}つ`, `and ${hidden} more`)}</li>
            ) : null}
          </ul>
        </>
      ) : null}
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
          className={`${MISSION_BTN_WHITE} mt-3.5 min-h-[50px] w-full rounded-2xl text-[15px] shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-[4px]`}
        >
          {tx("まだかも。ミッションを足す", "Not yet. Add missions")}
        </button>
      ) : null}
      <button
        type="button"
        disabled={busy}
        onClick={onClose}
        className="mt-2.5 min-h-11 w-full text-[14px] font-semibold text-[#5f6368] active:opacity-60"
      >
        {tx("とじる", "Close")}
      </button>
    </MissionSheet>
  );
}
