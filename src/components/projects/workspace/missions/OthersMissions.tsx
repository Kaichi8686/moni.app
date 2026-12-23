"use client";

import { ChevronRight } from "lucide-react";
import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import { MissionGenreTile } from "@/components/projects/workspace/missions/MissionGenreTile";
import { MISSION_COVER, StartButton } from "@/components/projects/workspace/missions/MissionRows";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { dueLabel, isMissionDoing } from "@/lib/workspace/missionHelpers";
import { missionSizeFromLabels, missionSizeLabel } from "@/lib/workspace/missionSize";
import type { GenreDisplayMeta } from "@/lib/workspace/taskGenres";
import type { Issue, Member } from "@/lib/workspace/types";

/** ほかの人1人分のミッション */
export type OthersMissionGroup = { person: Member; issues: Issue[] };

function Face({ person, className }: { person: Member; className: string }) {
  return (
    <MemberAvatarBubble
      userId={person.id}
      name={person.name}
      avatarUrl={person.avatarUrl}
      size="sm"
      className={`!text-[12px] !shadow-none ${className}`}
    />
  );
}

/** 「ほかの人がやっているミッション」の入口 */
export function OthersMissionsEntry({ groups, onOpen }: { groups: OthersMissionGroup[]; onOpen: () => void }) {
  const { tx } = useI18n();
  const count = groups.reduce((sum, group) => sum + group.issues.length, 0);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      className="flex min-h-[52px] w-full items-center gap-2 rounded-2xl border border-[#e8eaed] bg-white px-3 py-2 text-left active:bg-[#f8f9fa]"
    >
      <span className="flex shrink-0 -space-x-2" aria-hidden>
        {groups.slice(0, 3).map(({ person }) => (
          <Face key={person.id} person={person} className="!h-7 !w-7" />
        ))}
      </span>
      <span className="min-w-0 text-[13.5px] max-[359px]:text-[12px] font-bold leading-snug text-[#202124]">
        {tx("ほかの人がやっているミッション", "What others are doing")}
      </span>
      <span className="shrink-0 text-[13px] font-semibold tabular-nums text-[#5f6368]">{count}</span>
      <ChevronRight className="ml-auto h-[18px] w-[18px] shrink-0 text-[#80868b]" strokeWidth={2} aria-hidden />
    </button>
  );
}

/** ほかの人が何をやっているかを、人ごとに見る */
export function OthersMissionsSheet({
  groups,
  scopeLabel,
  genreOf,
  notesOf,
  busy,
  error,
  onOpen,
  onStart,
  onClose,
}: {
  groups: OthersMissionGroup[];
  scopeLabel: string;
  genreOf: (issue: Issue) => GenreDisplayMeta;
  /** いっしょに担当している人やステップなど */
  notesOf: (issue: Issue, person: Member) => string[];
  busy: boolean;
  error: string;
  onOpen: (issue: Issue) => void;
  /** まだ始まっていないミッションに、自分も加わって始める */
  onStart?: (issue: Issue) => void;
  onClose: () => void;
}) {
  const { tx } = useI18n();

  function stateOf(issue: Issue) {
    const due = dueLabel(issue.dueDate, tx);
    const size = missionSizeFromLabels(issue.labels);
    return [
      isMissionDoing(issue) ? tx("いまやってる", "Doing now") : tx("これから", "Not started"),
      due?.text ?? (size && !isMissionDoing(issue) ? missionSizeLabel(size, tx) : ""),
    ];
  }

  return (
    <MissionSheet labelledBy="others-missions-title" onClose={onClose} locked={busy}>
      <h2 id="others-missions-title" className="mt-4 text-[19px] max-[359px]:text-[17px] font-black text-[#202124]">
        {tx("ほかの人がやっているミッション", "What others are doing")}
      </h2>
      <p className="mt-0.5 text-[12.5px] text-[#5f6368]">{scopeLabel}</p>
      {groups.map(({ person, issues }) => (
        <section key={person.id} className="mt-5">
          <h3 className="flex items-center gap-2 text-[14px] font-bold text-[#202124]">
            <Face person={person} className="!h-7 !w-7" />
            <span className="min-w-0 truncate">{person.name}</span>
          </h3>
          <ul className="mt-1">
            {issues.map((issue) => (
              <li key={issue.id} className="relative flex min-h-[60px] items-center gap-3 border-b border-[#eceef0] py-2.5">
                <MissionGenreTile meta={genreOf(issue)} size="row" />
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => onOpen(issue)} className={`block w-full ${MISSION_COVER}`}>
                    <span className="line-clamp-2 text-[15px] font-bold leading-snug text-[#202124]">{issue.title}</span>
                  </button>
                  <p className="mt-0.5 text-[12.5px] text-[#5f6368]">
                    {[...notesOf(issue, person), ...stateOf(issue)].filter(Boolean).join("・")}
                  </p>
                </div>
                {onStart && !isMissionDoing(issue) ? (
                  <StartButton issue={issue} busy={busy} onStart={() => onStart(issue)} />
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
