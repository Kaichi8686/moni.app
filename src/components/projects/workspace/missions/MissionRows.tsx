"use client";

import { CalendarDays, Check, ChevronRight, Pin } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionGenreTile } from "@/components/projects/workspace/missions/MissionGenreTile";
import { MISSION_BTN_WHITE } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { dueLabel, isMissionDoing } from "@/lib/workspace/missionHelpers";
import { missionSizeFromLabels, missionSizeLabel } from "@/lib/workspace/missionSize";
import type { GenreDisplayMeta } from "@/lib/workspace/taskGenres";
import type { Issue } from "@/lib/workspace/types";

/** 行のどこを押しても中が開くようにする（上に重なるボタンは z-[1] で前に出す） */
export const MISSION_COVER = "text-left after:absolute after:inset-0 after:content-['']";

/** 「つくる・あなた・2日」。最後は期限（なければ大きさ）で、始めたあとは押すと日にちを変えられる */
function MissionMeta({
  issue,
  notes,
  doing,
  onEditDue,
}: {
  issue: Issue;
  notes: string[];
  doing: boolean;
  onEditDue?: () => void;
}) {
  const { tx } = useI18n();
  const due = dueLabel(issue.dueDate, tx);
  const size = missionSizeFromLabels(issue.labels);
  const when = due?.text ?? (doing ? tx("期限なし", "No due date") : size ? missionSizeLabel(size, tx) : "");
  const tone = due?.urgent ? "font-bold text-[#d93025]" : "";
  return (
    <p className="flex min-w-0 flex-wrap items-center text-[12.5px] text-[#5f6368]">
      {notes.map((note, index) => (
        <span key={note} className="max-w-full truncate">
          {note}
          {when || index < notes.length - 1 ? "・" : ""}
        </span>
      ))}
      {doing && onEditDue ? (
        <button
          type="button"
          onClick={onEditDue}
          className={`relative z-[1] inline-flex items-center gap-1 whitespace-nowrap after:absolute after:-inset-x-2 after:-bottom-2.5 after:-top-1.5 after:content-[''] active:opacity-60 ${tone}`}
          aria-label={tx(`期限：${when}。日にちを変える`, `${when}. Change the date`)}
        >
          {when}
          <CalendarDays className="h-3 w-3 opacity-70" strokeWidth={2.4} aria-hidden />
        </button>
      ) : when ? (
        <span className={`whitespace-nowrap ${tone}`}>{when}</span>
      ) : null}
    </p>
  );
}

function ClearButton({
  issue,
  busy,
  onComplete,
  className,
}: {
  issue: Issue;
  busy: boolean;
  onComplete: () => void;
  className: string;
}) {
  const { tx } = useI18n();
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onComplete}
      className={`${MISSION_BTN_WHITE} relative z-[1] shrink-0 shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-[4px] ${className}`}
      aria-label={tx(`「${issue.title}」をクリアにする`, `Mark “${issue.title}” clear`)}
    >
      <Check className="h-[22px] w-[22px]" strokeWidth={3} aria-hidden />
    </button>
  );
}

type CardProps = {
  className?: string;
  /** 何枚目か（「1/3」）。1枚だけのときは空 */
  position?: string;
  issue: Issue;
  genre: GenreDisplayMeta;
  /** ジャンル・担当・ステップなど、期限の前に出すひとこと */
  notes: string[];
  /** 始めているか。まだなら「次にやること」として出す */
  doing: boolean;
  /** いま始めたばかり */
  isNew: boolean;
  busy: boolean;
  onOpen: () => void;
  onStart?: () => void;
  onEditDue?: () => void;
  onComplete?: () => void;
};

/** 大きいミッションカード */
export function MissionCard({
  className = "",
  position = "",
  issue,
  genre,
  notes,
  doing,
  isNew,
  busy,
  onOpen,
  onStart,
  onEditDue,
  onComplete,
}: CardProps) {
  const { tx } = useI18n();
  return (
    <li
      className={`relative flex flex-col rounded-[20px] border px-4 pb-[18px] pt-3.5 transition-colors duration-500 ${
        isNew ? "border-[#FF9600] bg-[#FFFBF4] shadow-[inset_0_0_0_1px_#FF9600]" : "border-[#e8eaed] bg-white"
      } ${className}`}
    >
      <p className="text-[12px] font-bold text-[#C76F00]">
        {doing ? tx("いまやってる", "Doing now") : tx("次にやること", "Up next")}
        {position ? <span className="ml-1.5 font-semibold tabular-nums text-[#5f6368]">{position}</span> : null}
      </p>
      <div className="mb-3.5 mt-2 flex items-center gap-3">
        <MissionGenreTile meta={genre} size="lg" />
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onOpen} className={`block w-full ${MISSION_COVER}`}>
            <span className="line-clamp-2 text-[17px] font-extrabold leading-snug text-[#202124]">{issue.title}</span>
          </button>
          <MissionMeta issue={issue} notes={notes} doing={doing} onEditDue={onEditDue} />
        </div>
      </div>
      <div className="mt-auto flex items-stretch gap-2.5">
        {doing ? (
          <DuoButton
            onClick={onOpen}
            className="relative z-[1] min-w-0 flex-1"
            aria-label={tx(`「${issue.title}」をつづける`, `Continue “${issue.title}”`)}
          >
            {tx("つづける", "Continue")}
          </DuoButton>
        ) : (
          <DuoButton
            disabled={busy || !onStart}
            onClick={onStart}
            className="relative z-[1] min-w-0 flex-1"
            aria-label={tx(`「${issue.title}」をはじめる`, `Start “${issue.title}”`)}
          >
            {tx("はじめる", "Start")}
          </DuoButton>
        )}
        {onComplete ? (
          <ClearButton issue={issue} busy={busy} onComplete={onComplete} className="w-14 rounded-2xl" />
        ) : null}
      </div>
    </li>
  );
}

/** のこりのミッションの1行。どれでも「やる」で始められる。もう始めているものは「いまやってる」と出す */
export function MissionRow({
  issue,
  genre,
  notes,
  busy,
  onOpen,
  onStart,
  onComplete,
}: {
  issue: Issue;
  genre: GenreDisplayMeta;
  notes: string[];
  busy: boolean;
  onOpen: () => void;
  onStart?: () => void;
  onComplete?: () => void;
}) {
  const { tx } = useI18n();
  const doing = isMissionDoing(issue);
  return (
    <li className="relative flex min-h-[64px] items-center gap-3 border-b border-[#eceef0] py-2.5">
      {onComplete ? (
        <button
          type="button"
          disabled={busy}
          onClick={onComplete}
          className="relative z-[1] h-[26px] w-[26px] shrink-0 rounded-full border-2 border-[#d5d8dc] bg-white shadow-[0_2px_0_#d5d8dc] transition-transform duration-75 after:absolute after:-inset-y-3 after:-left-4 after:-right-2 after:content-[''] enabled:active:translate-y-[2px] enabled:active:shadow-none disabled:opacity-50"
          aria-label={tx(`「${issue.title}」をクリアにする`, `Mark “${issue.title}” clear`)}
        />
      ) : null}
      <div className="min-w-0 flex-1">
        <button type="button" onClick={onOpen} className={`flex w-full items-start gap-1.5 ${MISSION_COVER}`}>
          {issue.pinnedAt ? (
            <Pin className="mt-1 h-3.5 w-3.5 shrink-0 fill-[#FF9600] text-[#FF9600]" aria-hidden strokeWidth={2.25} />
          ) : null}
          <span className="line-clamp-2 text-[15px] font-bold leading-snug text-[#202124]">{issue.title}</span>
        </button>
        <div className="mt-0.5 flex items-center gap-1.5">
          <MissionGenreTile meta={genre} size="sm" />
          {doing ? (
            <span className="-mr-1 shrink-0 text-[12.5px] font-bold text-[#C76F00]">
              {tx("いまやってる", "Doing now")}・
            </span>
          ) : null}
          <MissionMeta issue={issue} notes={notes} doing={doing} />
        </div>
      </div>
      {doing ? (
        <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#80868b]" strokeWidth={2} aria-hidden />
      ) : onStart ? (
        <StartButton issue={issue} busy={busy} onStart={onStart} />
      ) : null}
    </li>
  );
}

/** 白い「やる」 */
export function StartButton({ issue, busy, onStart }: { issue: Issue; busy: boolean; onStart: () => void }) {
  const { tx } = useI18n();
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onStart}
      className={`${MISSION_BTN_WHITE} relative z-[1] min-h-10 shrink-0 rounded-[13px] px-4 text-[14px] shadow-[0_3px_0_#e3e5e8] after:absolute after:-inset-y-1 after:inset-x-0 after:content-[''] enabled:active:translate-y-[3px]`}
      aria-label={tx(`「${issue.title}」をやる`, `Start “${issue.title}”`)}
    >
      {tx("やる", "Start")}
    </button>
  );
}
