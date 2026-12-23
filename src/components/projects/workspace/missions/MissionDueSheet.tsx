"use client";

import { useState } from "react";
import { CalendarDays, Undo2 } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { MissionSizeChips } from "@/components/projects/workspace/missions/MissionSizeChips";
import { MISSION_CHIP, MISSION_CHIP_OFF, MISSION_CHIP_ON } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { dueKeyForSize, MISSION_SIZES } from "@/lib/workspace/missionSize";

type Props = {
  title: string;
  /** いまの期限（YYYY-MM-DD）。なければ空 */
  dueKey: string;
  onClose: () => void;
  onSave: (dueKey: string) => Promise<void>;
  /** 渡したときだけ「のこりのミッションにもどす」を出す */
  onPutBack?: () => Promise<void>;
};

/** ミッションの期限を変える。onPutBack があるときは、始めたのをやめてのこりのミッションにもどせる */
export function MissionDueSheet({ title, dueKey, onClose, onSave, onPutBack }: Props) {
  const { tx } = useI18n();
  const [value, setValue] = useState(dueKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("保存できませんでした", "Couldn’t save"));
      setBusy(false);
    }
  }

  return (
    <MissionSheet labelledBy="mission-due-title" onClose={onClose} locked={busy}>
      <p className="mt-4 line-clamp-2 text-[13px] font-semibold text-[#5f6368]">「{title}」</p>
      <h2 id="mission-due-title" className="mt-1 text-[21px] font-black text-[#202124]">
        {tx("いつまでにやる？", "When will you finish?")}
      </h2>
      <p className="mt-4 text-[12px] text-[#5f6368]">{tx("今日から", "From today")}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <MissionSizeChips
          asDue
          value={MISSION_SIZES.find((size) => dueKeyForSize(size) === value) ?? null}
          onChange={(size) => setValue(dueKeyForSize(size))}
        />
        <button
          type="button"
          onClick={() => setValue("")}
          className={`${MISSION_CHIP} ${value ? MISSION_CHIP_OFF : MISSION_CHIP_ON}`}
          aria-pressed={!value}
        >
          {tx("決めない", "No date")}
        </button>
      </div>
      <label className="mb-5 mt-3 flex min-h-12 items-center gap-2.5 rounded-xl bg-[#f4f5f6] px-3.5 text-[#5f6368]">
        <CalendarDays className="h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden />
        <input
          type="date"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="min-h-12 min-w-0 flex-1 bg-transparent text-[16px] font-semibold text-[#202124] outline-none"
          aria-label={tx("期限の日付", "Due date")}
        />
      </label>
      {error ? (
        <p className="pb-3 text-center text-[13px] font-bold text-[#d93025]" role="alert">
          {error}
        </p>
      ) : null}
      <DuoButton fullWidth disabled={busy} onClick={() => void run(() => onSave(value))}>
        {busy ? tx("保存中…", "Saving…") : tx("この日にする", "Save")}
      </DuoButton>
      {onPutBack ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(onPutBack)}
          className="mt-2.5 inline-flex min-h-11 w-full items-center justify-center gap-1.5 text-[14px] font-semibold text-[#5f6368] active:opacity-60"
        >
          <Undo2 className="h-4 w-4" strokeWidth={2.2} aria-hidden />
          {tx("のこりのミッションにもどす", "Put it back on the list")}
        </button>
      ) : null}
    </MissionSheet>
  );
}
