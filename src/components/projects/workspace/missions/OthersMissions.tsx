"use client";

import { ChevronRight, MoreHorizontal } from "lucide-react";
import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import { MISSION_COVER, StartButton } from "@/components/projects/workspace/missions/MissionRows";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { dueLabel, isMissionDoing } from "@/lib/workspace/missionHelpers";
import { missionSizeFromLabels, missionSizeLabel } from "@/lib/workspace/missionSize";
import type { Issue, Member } from "@/lib/workspace/types";

/** ほかの人だけが担当しているミッション */
export type OthersMission = { issue: Issue; people: Member[] };

/** 顔を出す人数。これより多いときは「…」を足す */
const MAX_FACES = 2;

/** 担当の顔を少し重ねて並べる */
function MissionFaces({ people }: { people: Member[] }) {
  const face = "!h-7 !w-7 !text-[12px] !shadow-none";
  return (
    <span className="flex shrink-0 -space-x-1.5" aria-hidden>
      {people.slice(0, MAX_FACES).map((person) => (
        <MemberAvatarBubble
          key={person.id}
          userId={person.id}
          name={person.name}
          avatarUrl={person.avatarUrl}
          size="sm"
          className={face}
        />
      ))}
      {people.length > MAX_FACES ? (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#eceef0] text-[#5f6368] ring-2 ring-white">
          <MoreHorizontal className="h-4 w-4" strokeWidth={2.6} />
        </span>
      ) : null}
    </span>
  );
}

/** 「ほかの人がやっているミッション」の入口 */
export function OthersMissionsEntry({ missions, onOpen }: { missions: OthersMission[]; onOpen: () => void }) {
  const { tx } = useI18n();
  const people = [...new Map(missions.flatMap((mission) => mission.people).map((person) => [person.id, person])).values()];
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="flex min-h-[52px] w-full items-center gap-2 rounded-2xl border border-[#e8eaed] bg-white px-3 py-2 text-left active:bg-[#f8f9fa]"
    >
      <MissionFaces people={people} />
      <span className="min-w-0 text-[13.5px] font-bold leading-snug text-[#202124] max-[359px]:text-[12px]">
        {tx("ほかの人がやっているミッション", "What others are doing")}
      </span>
      <span className="shrink-0 text-[13px] font-semibold tabular-nums text-[#5f6368]">{missions.length}</span>
      <ChevronRight className="ml-auto h-[18px] w-[18px] shrink-0 text-[#80868b]" strokeWidth={2} aria-hidden />
    </button>
  );
}

/** ほかの人が何をやっているかを見る */
export function OthersMissionsSheet({
  missions,
  scopeLabel,
  stepOf,
  busy,
  error,
  onOpen,
  onStart,
  onClose,
}: {
  missions: OthersMission[];
  scopeLabel: string;
  /** どのステップのミッションか（ひとつのステップだけ見ているときは空） */
  stepOf: (issue: Issue) => string;
  busy: boolean;
  error: string;
  onOpen: (issue: Issue) => void;
  /** まだ始まっていないミッションに、自分も加わって始める */
  onStart?: (issue: Issue) => void;
  onClose: () => void;
}) {
  const { tx } = useI18n();
  const groups = [
    { key: "doing", label: tx("いまやってる", "Doing now"), rows: missions.filter(({ issue }) => isMissionDoing(issue)) },
    { key: "todo", label: tx("これから", "Not started"), rows: missions.filter(({ issue }) => !isMissionDoing(issue)) },
  ].filter((group) => group.rows.length > 0);

  function detailOf({ issue, people }: OthersMission): string {
    const names = people.slice(0, MAX_FACES).map((person) => person.name).join("・");
    const rest = people.length - MAX_FACES;
    const size = missionSizeFromLabels(issue.labels);
    return [
      rest > 0 ? tx(`${names} ほか${rest}人`, `${names} +${rest}`) : names,
      stepOf(issue),
      dueLabel(issue.dueDate, tx)?.text ?? (size && !isMissionDoing(issue) ? missionSizeLabel(size, tx) : ""),
    ]
      .filter(Boolean)
      .join("・");
  }

  return (
    <MissionSheet labelledBy="others-missions-title" onClose={onClose} locked={busy}>
      <h2 id="others-missions-title" className="mt-4 text-[19px] font-black text-[#202124] max-[359px]:text-[17px]">
        {tx("ほかの人がやっているミッション", "What others are doing")}
      </h2>
      <p className="mt-0.5 text-[12.5px] text-[#5f6368]">{scopeLabel}</p>
      {groups.length === 0 ? (
        <p className="py-8 text-center text-[13.5px] leading-relaxed text-[#5f6368]">
          {tx("いまはないよ。ほかの人が担当のミッションが、ここに出ます", "Nothing right now. Missions others own appear here")}
        </p>
      ) : null}
      {groups.map((group) => (
        <section key={group.key} className="mt-4">
          <h3 className="text-[12px] font-bold text-[#C76F00]">{group.label}</h3>
          <ul>
            {group.rows.map((mission) => (
              <li
                key={mission.issue.id}
                className="relative flex min-h-[60px] items-center gap-3 border-b border-[#eceef0] py-2.5"
              >
                <span className="flex w-[74px] shrink-0">
                  <MissionFaces people={mission.people} />
                </span>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onOpen(mission.issue)}
                    className={`block w-full ${MISSION_COVER}`}
                  >
                    <span className="line-clamp-2 text-[15px] font-bold leading-snug text-[#202124]">
                      {mission.issue.title}
                    </span>
                  </button>
                  <p className="mt-0.5 text-[12.5px] text-[#5f6368]">{detailOf(mission)}</p>
                </div>
                {onStart && !isMissionDoing(mission.issue) ? (
                  <StartButton issue={mission.issue} busy={busy} onStart={() => onStart(mission.issue)} />
                ) : (
                  <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#80868b]" strokeWidth={2} aria-hidden />
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {error ? (
        <p className="pt-3 text-center text-[13px] font-bold text-[#d93025]" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        disabled={busy}
        onClick={onClose}
        className="mt-3 min-h-11 w-full text-[14px] font-semibold text-[#5f6368] active:opacity-60"
      >
        {tx("とじる", "Close")}
      </button>
    </MissionSheet>
  );
}
