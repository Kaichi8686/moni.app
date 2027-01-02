"use client";

import { useState } from "react";
import { ArrowUp } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { MISSION_BTN_WHITE, MISSION_CHIP, MISSION_CHIP_OFF, MISSION_CHIP_ON } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { FOCUS_TEXT_MAX, type FocusBucket, type FocusItem } from "@/lib/projects/focusList";

type Props = {
  item: FocusItem;
  buckets: { id: FocusBucket; label: string }[];
  onClose: () => void;
  onSave: (text: string, bucket: FocusBucket) => void;
  onPromote: (text: string, bucket: FocusBucket) => void;
  onDone: () => void;
  onDelete: () => void;
};

/** メモ1つを書き直す・移す・ミッションにする・おわりにする・消す */
export function FocusItemSheet({ item, buckets, onClose, onSave, onPromote, onDone, onDelete }: Props) {
  const { tx } = useI18n();
  const [text, setText] = useState(item.text);
  const [bucket, setBucket] = useState(item.bucket);

  return (
    <MissionSheet labelledBy="focus-item-title" onClose={onClose}>
      <h2 id="focus-item-title" className="mt-4 text-[12px] font-bold text-[#C76F00]">
        {tx("メモ", "Note")}
      </h2>
      <textarea
        rows={2}
        value={text}
        onChange={(event) => setText(event.target.value.replace(/\n/g, ""))}
        maxLength={FOCUS_TEXT_MAX}
        aria-label={tx("内容", "Text")}
        className="mt-1 block w-full resize-none border-b-2 border-[#eceef0] bg-transparent pb-3 pt-1 text-[18px] font-bold leading-snug text-[#202124] caret-[#FF9600] outline-none transition-colors focus:border-[#FF9600]"
      />
      <div className="mt-4 flex flex-wrap gap-1.5">
        {buckets.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={bucket === id}
            onClick={() => setBucket(id)}
            className={`${MISSION_CHIP} min-h-11 px-4 ${bucket === id ? MISSION_CHIP_ON : MISSION_CHIP_OFF}`}
          >
            {label}
          </button>
        ))}
      </div>
      <DuoButton fullWidth className="mt-5" disabled={!text.trim()} onClick={() => onSave(text.trim(), bucket)}>
        {tx("保存する", "Save")}
      </DuoButton>
      <button
        type="button"
        disabled={!text.trim()}
        onClick={() => onPromote(text.trim(), bucket)}
        className={`${MISSION_BTN_WHITE} mt-3 min-h-[46px] w-full rounded-2xl text-[15px] shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-1`}
      >
        <ArrowUp className="h-4 w-4" strokeWidth={3} aria-hidden />
        {bucket === "issue"
          ? tx("いくつかのミッションに分ける", "Break it into missions")
          : tx("ミッションにする", "Make it a mission")}
      </button>
      <div className="mt-3 flex">
        <button
          type="button"
          onClick={onDone}
          className="min-h-11 flex-1 text-[14px] font-semibold text-[#202124] active:opacity-60"
        >
          {tx("おわった", "Done")}
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="min-h-11 flex-1 text-[14px] font-semibold text-[#d93025] active:opacity-60"
        >
          {tx("消す", "Delete")}
        </button>
      </div>
    </MissionSheet>
  );
}
