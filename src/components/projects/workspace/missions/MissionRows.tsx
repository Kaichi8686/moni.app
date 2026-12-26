"use client";

import { CalendarDays, Check, ChevronRight, Pin } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionFaces } from "@/components/projects/workspace/missions/MissionFaces";
import { MissionGenreTile } from "@/components/projects/workspace/missions/MissionGenreTile";
import { MISSION_BTN_WHITE } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { dueLabel, isMissionDoing } from "@/lib/workspace/missionHelpers";
import { missionDaysLeftLabel, missionSizeFromLabels } from "@/lib/workspace/missionSize";
import type { GenreDisplayMeta } from "@/lib/workspace/taskGenres";
import type { Issue, Member } from "@/lib/workspace/types";

/** 行のどこを押しても中が開くようにする（上に重なるボタンは z-[1] で前に出す） */
export const MISSION_COVER = "text-left after:absolute after:inset-0 after:content-['']";

/** 一覧の行の「つくる 👤👤 あと2日」。始めていれば、ジャンル名の代わりに「いまやってる」 */
function MissionMeta({
  issue,
  genreLabel,
  featureLabel,
  people,
  doing,
}: {
  issue: Issue;
  genreLabel: string;
  featureLabel?: string;
  people: Member[];
  doing: boolean;
}) {
  const { tx } = useI18n();
  const due = dueLabel(issue.dueDate, tx);
  const size = missionSizeFromLabels(issue.labels);
  const when = due?.text ?? (doing ? tx("期限なし", "No due date") : size ? missionDaysLeftLabel(size, tx) : "");
  return (
    <p className="flex min-w-0 items-center text-[12.5px] text-[#5f6368]">
      {doing ? (
        <span className="shrink-0 font-bold text-[#C76F00]">{tx("いまやってる", "Doing now")}</span>
      ) : (
        // せまいときは、アイコンでも分かるジャンル名のほうを短くして、期限を残す
        <span className="min-w-0 truncate">{genreLabel}</span>
      )}
      {featureLabel ? <span className="min-w-0 truncate">・{featureLabel}</span> : null}
      {people.length > 0 ? (
        <span className="mx-1.5 flex shrink-0">
          <MissionFaces people={people} small />
          <span className="sr-only">
            {tx("やる人", "Who")} {people.map((person) => person.name).join("・")}
          </span>
        </span>
      ) : when ? (
        <span className="shrink-0">・</span>
      ) : null}
      {when ? (
        <span className={`shrink-0 whitespace-nowrap ${due?.urgent ? "font-bold text-[#d93025]" : ""}`}>{when}</span>
      ) : null}
    </p>
  );
}

/** 大きいカードの右上の期限。始めたあとは、押すと日にちを変えられる */
function CardDue({ issue, doing, onEditDue }: { issue: Issue; doing: boolean; onEditDue?: () => void }) {
  const { tx } = useI18n();
  const due = dueLabel(issue.dueDate, tx);
  const size = missionSizeFromLabels(issue.labels);
  const when =
    due?.text ??
    (doing
      ? tx("期限なし", "No due date")
      : size
        ? missionDaysLeftLabel(size, tx)
        : "");
  if (!when) return null;
  const className = `inline-flex min-h-[30px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[13.5px] font-bold tabular-nums max-[359px]:text-[12.5px] ${
    due?.urgent ? "bg-[#FCE8E6] text-[#c5221f]" : due ? "bg-[#FFF3E0] text-[#9A5200]" : "bg-[#f1f3f4] text-[#5f6368]"
  }`;
  const content = (
    <>
      <CalendarDays className="h-[15px] w-[15px]" strokeWidth={2.4} aria-hidden />
      {when}
    </>
  );
  return doing && onEditDue ? (
    <button
      type="button"
      onClick={onEditDue}
      className={`relative z-[1] after:absolute after:-inset-x-2 after:-inset-y-[7px] after:content-[''] active:opacity-60 ${className}`}
      aria-label={tx(`期限：${when}。日にちを変える`, `${when}. Change the date`)}
    >
      {content}
    </button>
  ) : (
    <span className={className}>{content}</span>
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
  issue: Issue;
  genre: GenreDisplayMeta;
  /** 左上に出すジャンル名 */
  genreLabel: string;
  featureLabel?: string;
  /** このミッションをやる人 */
  people: Member[];
  /** 始めているか。まだなら「はじめる」を出す */
  doing: boolean;
  /** いま始めたばかり */
  isNew: boolean;
  busy: boolean;
  onOpen: () => void;
  onStart?: () => void;
  onEditDue?: () => void;
  onComplete?: () => void;
};

/** 大きいミッションカード。「いまやってる」などの見出しは、カードの外に出す */
export function MissionCard({
  className = "",
  issue,
  genre,
  genreLabel,
  featureLabel,
  people,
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
      <div className="flex min-h-[30px] items-center justify-between gap-2">
        <p className="min-w-0 truncate text-[12.5px] text-[#5f6368]">
          {genreLabel}
          {featureLabel ? ` · ${featureLabel}` : ""}
        </p>
        <CardDue issue={issue} doing={doing} onEditDue={onEditDue} />
      </div>
      <div className="mb-3.5 mt-2.5 flex items-center gap-3">
        <MissionGenreTile meta={genre} size="lg" />
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onOpen} className={`block w-full ${MISSION_COVER}`}>
            <span className="line-clamp-2 text-[17px] font-extrabold leading-snug text-[#202124]">{issue.title}</span>
          </button>
          <p className="mt-1 flex min-h-7 items-center gap-2 text-[12.5px] text-[#5f6368]">
            {tx("やる人", "Who")}
            {people.length > 0 ? (
              <>
                <MissionFaces people={people} />
                <span className="sr-only">{people.map((person) => person.name).join("・")}</span>
              </>
            ) : (
              <span className="text-[#80868b]">{tx("まだいない", "No one yet")}</span>
            )}
          </p>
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
  genreLabel,
  featureLabel,
  people,
  busy,
  onOpen,
  onStart,
  onComplete,
}: {
  issue: Issue;
  genre: GenreDisplayMeta;
  genreLabel: string;
  featureLabel?: string;
  /** このミッションをやる人 */
  people: Member[];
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
          <MissionMeta issue={issue} genreLabel={genreLabel} featureLabel={featureLabel} people={people} doing={doing} />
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
