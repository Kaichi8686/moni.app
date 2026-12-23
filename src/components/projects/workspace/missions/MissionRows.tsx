"use client";

import { CalendarDays, Check, Pin, UserRound } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import { MISSION_BTN_WHITE } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { dueLabel } from "@/lib/workspace/missionHelpers";
import { missionSizeFromLabels, missionSizeLabel } from "@/lib/workspace/missionSize";
import type { Issue, Member } from "@/lib/workspace/types";

/** 行のどこを押しても中が開くようにする（上に重なるボタンは z-[1] で前に出す） */
const COVER = "text-left after:absolute after:inset-0 after:content-['']";

/** いまやってるミッション */
export function DoingMissionCard({
  issue,
  person,
  notes,
  isNew,
  busy,
  onOpen,
  onEditDue,
  onComplete,
}: {
  issue: Issue;
  person: Member | null;
  /** 担当やステップなど、期限の前に出すひとこと */
  notes: string[];
  /** いま始めたばかり */
  isNew: boolean;
  busy: boolean;
  onOpen: () => void;
  onEditDue?: () => void;
  onComplete?: () => void;
}) {
  const { tx } = useI18n();
  const due = dueLabel(issue.dueDate, tx) ?? { text: tx("期限なし", "No due date"), urgent: false };
  const dueTone = due.urgent ? "font-bold text-[#d93025]" : "text-[#5f6368]";
  return (
    <li
      className={`relative flex items-center gap-3 rounded-[18px] border px-3 pb-3.5 pt-3 transition-colors duration-500 ${
        isNew ? "border-[#FF9600] bg-[#FFFBF4] shadow-[inset_0_0_0_1px_#FF9600]" : "border-[#e8eaed] bg-white"
      }`}
    >
      {person ? (
        <MemberAvatarBubble
          userId={person.id}
          name={person.name}
          avatarUrl={person.avatarUrl}
          size="sm"
          className="!h-8 !w-8 !text-[13px] !shadow-none"
        />
      ) : (
        <span
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-[#d5d8dc] text-[#80868b]"
          aria-hidden
        >
          <UserRound className="h-4 w-4" strokeWidth={2.2} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onOpen} className={`block w-full ${COVER}`}>
          <span className="line-clamp-2 text-[15px] font-bold leading-snug text-[#202124]">{issue.title}</span>
        </button>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-[12px] text-[#5f6368]">
          {notes.map((note) => (
            <span key={note} className="max-w-full truncate">
              {note} ・
            </span>
          ))}
          {onEditDue ? (
            <button
              type="button"
              onClick={onEditDue}
              className={`relative z-[1] inline-flex items-center gap-1 whitespace-nowrap after:absolute after:-inset-x-2 after:-bottom-3 after:-top-1.5 after:content-[''] active:opacity-60 ${dueTone}`}
              aria-label={tx(`期限：${due.text}。日にちを変える`, `${due.text}. Change the date`)}
            >
              {due.text}
              <CalendarDays className="h-3 w-3 opacity-70" strokeWidth={2.4} aria-hidden />
            </button>
          ) : (
            <span className={dueTone}>{due.text}</span>
          )}
        </p>
      </div>
      {onComplete ? (
        <button
          type="button"
          disabled={busy}
          onClick={onComplete}
          className={`${MISSION_BTN_WHITE} relative z-[1] h-11 w-12 shrink-0 rounded-[14px] shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-[4px]`}
          aria-label={tx(`「${issue.title}」をクリアにする`, `Mark “${issue.title}” clear`)}
        >
          <Check className="h-[22px] w-[22px]" strokeWidth={3} aria-hidden />
        </button>
      ) : null}
    </li>
  );
}

/** やることリストの1行。どれでも「やる」で始められる */
export function TodoMissionRow({
  issue,
  who,
  busy,
  onOpen,
  onStart,
}: {
  issue: Issue;
  who: string;
  busy: boolean;
  onOpen: () => void;
  onStart?: () => void;
}) {
  const { tx } = useI18n();
  const size = missionSizeFromLabels(issue.labels);
  const due = dueLabel(issue.dueDate, tx);
  return (
    <li className="relative flex min-h-[64px] items-center gap-3 border-b border-[#eceef0] py-2.5">
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onOpen} className={`flex w-full items-start gap-1.5 ${COVER}`}>
          {issue.pinnedAt ? (
            <Pin className="mt-1 h-3.5 w-3.5 shrink-0 fill-[#FF9600] text-[#FF9600]" aria-hidden strokeWidth={2.25} />
          ) : null}
          <span className="line-clamp-2 text-[15px] font-bold leading-snug text-[#202124]">{issue.title}</span>
        </button>
        {size || who || due ? (
          <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-[#5f6368]">
            {size ? (
              <span className="whitespace-nowrap rounded-[7px] bg-[#eceef0] px-[7px] py-0.5 font-bold text-[#3c4043]">
                {missionSizeLabel(size, tx)}
              </span>
            ) : null}
            {who ? <span className="max-w-full truncate">{who}</span> : null}
            {due ? <span className={due.urgent ? "font-bold text-[#d93025]" : undefined}>{due.text}</span> : null}
          </p>
        ) : null}
      </div>
      {onStart ? (
        <DuoButton
          disabled={busy}
          onClick={onStart}
          className="relative z-[1] !min-h-[42px] shrink-0 !rounded-[13px] !px-[17px] !py-0 !text-[14px]"
          aria-label={tx(`「${issue.title}」をやる`, `Start “${issue.title}”`)}
        >
          {tx("やる", "Start")}
        </DuoButton>
      ) : null}
    </li>
  );
}
