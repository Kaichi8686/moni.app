"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { MISSION_CHIP, MISSION_CHIP_OFF, MISSION_CHIP_ON } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  CHALLENGE_NOTE_MAX,
  CHALLENGE_TITLE_MAX,
  type ChallengeWhen,
  type LaterChallenge,
} from "@/lib/projects/laterChallenges";

export type WhenOption = { key: string; label: string; when: ChallengeWhen };

export type ChallengeDraft = {
  title: string;
  note: string;
  /** null = いつ向き合うかは変えない */
  when: ChallengeWhen | null;
};

type Props = {
  /** null = 新しく足す */
  challenge: LaterChallenge | null;
  /** 向き合うときが来ている／いま向き合っている。あとにまわすなら、いつかを選び直す */
  reached: boolean;
  /** 「いつ」の候補。日付と「まだ決めない」はここで足す */
  options: WhenOption[];
  onClose: () => void;
  onSave: (draft: ChallengeDraft) => Promise<void>;
  onSolve: () => Promise<void>;
  onDelete: () => Promise<void>;
};

function keyOf(when: ChallengeWhen | null, options: WhenOption[]): string {
  if (!when) return "";
  if (when.kind === "date" || when.kind === "undecided") return when.kind;
  return (
    options.find(({ when: item }) =>
      when.kind === "phase" ? item.kind === "phase" && item.phaseId === when.phaseId : item.kind === when.kind,
    )?.key ?? ""
  );
}

export function ChallengeSheet({ challenge, reached, options, onClose, onSave, onSolve, onDelete }: Props) {
  const { tx } = useI18n();
  const initialWhen = challenge ? (reached ? null : challenge.when) : options[0]?.when ?? { kind: "undecided" as const };
  const [title, setTitle] = useState(challenge?.title ?? "");
  const [note, setNote] = useState(challenge?.note ?? "");
  const [choice, setChoice] = useState(() => keyOf(initialWhen, options));
  const [date, setDate] = useState(initialWhen?.kind === "date" ? initialWhen.date : "");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");

  const when: ChallengeWhen | null =
    choice === "date"
      ? date
        ? { kind: "date", date }
        : null
      : choice === "undecided"
        ? { kind: "undecided" }
        : options.find((option) => option.key === choice)?.when ?? null;
  const canSave = !busy && title.trim().length > 0 && (choice !== "date" || Boolean(date));

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("保存できませんでした", "Couldn’t save"));
      setBusy(false);
    }
  }

  const chip = (key: string, label: string) => (
    <button
      key={key}
      type="button"
      onClick={() => setChoice(key)}
      aria-pressed={choice === key}
      className={`${MISSION_CHIP} max-w-full text-left ${choice === key ? MISSION_CHIP_ON : MISSION_CHIP_OFF}`}
    >
      <span className="truncate">{label}</span>
    </button>
  );

  return (
    <MissionSheet labelledBy="challenge-sheet-title" onClose={onClose} locked={busy}>
      <h2 id="challenge-sheet-title" className="mt-4 text-[12px] font-bold text-[#C76F00]">
        {challenge ? tx("課題", "Challenge") : tx("あとで向き合う課題を置く", "Save a challenge for later")}
      </h2>
      <textarea
        rows={2}
        value={title}
        onChange={(event) => setTitle(event.target.value.replace(/\n/g, ""))}
        maxLength={CHALLENGE_TITLE_MAX}
        placeholder={tx("例：ユーザーが増えたときのお金をどうするか", "e.g. How to cover costs when users grow")}
        aria-label={tx("課題の名前", "Challenge")}
        className="mt-1 block w-full resize-none border-b-2 border-[#eceef0] bg-transparent pb-3 pt-1 text-[19px] font-extrabold leading-snug text-[#202124] caret-[#FF9600] outline-none transition-colors placeholder:font-bold placeholder:text-[#9aa0a6] focus:border-[#FF9600]"
      />

      <p className="mt-4 text-[13px] font-bold text-[#202124]">
        {reached ? tx("あとにまわすなら、いつにする？", "If you put it off, until when?") : tx("いつ向き合う？", "When will you face it?")}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {options.map((option) => chip(option.key, option.label))}
        <label
          className={`${MISSION_CHIP} relative cursor-pointer ${choice === "date" ? MISSION_CHIP_ON : MISSION_CHIP_OFF}`}
        >
          <CalendarDays className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
          {choice === "date" && date ? date.replaceAll("-", "/") : tx("日付で決める", "Pick a date")}
          <input
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setChoice("date");
            }}
            onClick={() => setChoice("date")}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label={tx("向き合う日", "Date")}
          />
        </label>
        {chip("undecided", tx("まだ決めない", "Not sure yet"))}
      </div>

      <label className="mt-4 block text-[13px] font-bold text-[#202124]">
        {tx("いまやらない理由", "Why not now")}
        <span className="ml-1.5 text-[12px] font-medium text-[#5f6368]">{tx("なくてもOK", "Optional")}</span>
        <textarea
          rows={2}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={CHALLENGE_NOTE_MAX}
          placeholder={tx("例：まず10人に使ってもらうのが先", "e.g. Getting 10 users comes first")}
          className="mt-2 block w-full resize-none rounded-xl bg-[#f4f5f6] px-3 py-2.5 text-[16px] font-medium leading-relaxed text-[#202124] caret-[#FF9600] outline-none placeholder:text-[#80868b] focus:shadow-[inset_0_0_0_1.5px_#FF9600]"
        />
      </label>

      {error ? (
        <p className="pt-3 text-center text-[13px] font-bold text-[#d93025]" role="alert">
          {error}
        </p>
      ) : null}
      <DuoButton
        fullWidth
        className="mt-4"
        disabled={!canSave}
        onClick={() => void run(() => onSave({ title: title.trim(), note: note.trim(), when }))}
      >
        {busy ? tx("保存中…", "Saving…") : challenge ? tx("保存する", "Save") : tx("ここに置いておく", "Save for later")}
      </DuoButton>
      {challenge ? (
        <div className="mt-2.5 flex">
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(onSolve)}
            className="min-h-11 flex-1 text-[14px] font-bold text-[#C76F00] active:opacity-60 disabled:opacity-50"
          >
            {tx("解決した", "Solved")}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => (confirmDelete ? void run(onDelete) : setConfirmDelete(true))}
            className="min-h-11 flex-1 text-[14px] font-semibold text-[#d93025] active:opacity-60 disabled:opacity-50"
          >
            {confirmDelete ? tx("本当に消す？", "Really delete?") : tx("消す", "Delete")}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          className="mt-2.5 min-h-11 w-full text-[14px] font-semibold text-[#5f6368] active:opacity-60"
        >
          {tx("やめる", "Cancel")}
        </button>
      )}
    </MissionSheet>
  );
}
