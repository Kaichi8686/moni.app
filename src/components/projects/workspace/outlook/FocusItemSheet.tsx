"use client";

import { useState } from "react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { MISSION_CHIP, MISSION_CHIP_OFF, MISSION_CHIP_ON } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { FOCUS_TEXT_MAX, type FocusBucket, type FocusItem } from "@/lib/projects/focusList";

type Props = {
  item: FocusItem;
  buckets: { id: FocusBucket; label: string }[];
  onClose: () => void;
  onSave: (text: string, bucket: FocusBucket) => void;
  onDelete: () => void;
};

/** 1つを書き直す・移す・消す */
export function FocusItemSheet({ item, buckets, onClose, onSave, onDelete }: Props) {
  const { tx } = useI18n();
  const [text, setText] = useState(item.text);
  const [bucket, setBucket] = useState(item.bucket);

  return (
    <MissionSheet labelledBy="focus-item-title" onClose={onClose}>
      <h2 id="focus-item-title" className="mt-4 text-[12px] font-bold text-[#C76F00]">
        {tx("書き直す・移す", "Edit or move")}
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
        onClick={onDelete}
        className="mt-2.5 min-h-11 w-full text-[14px] font-semibold text-[#d93025] active:opacity-60"
      >
        {tx("消す", "Delete")}
      </button>
    </MissionSheet>
  );
}
