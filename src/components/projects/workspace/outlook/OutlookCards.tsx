"use client";

import { useState } from "react";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { FocusBucketList } from "@/components/projects/workspace/outlook/FocusBucketList";
import { useFocusBuckets, useFocusList } from "@/components/projects/workspace/outlook/useFocusList";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { FocusBucket } from "@/lib/projects/focusList";

/** カードに書く数。残りは数だけ出す */
const PREVIEW = 3;

/** 概要の「見通し」。いまやる・これから・課題を縦長のカードで並べ、押すとその項目の詳細を開く */
export function OutlookCards() {
  const { tx } = useI18n();
  const focus = useFocusList();
  const buckets = useFocusBuckets();
  const [openId, setOpenId] = useState<FocusBucket | null>(null);
  const [editing, setEditing] = useState(false);
  const open = buckets.find((bucket) => bucket.id === openId);

  return (
    <section aria-label={tx("見通し", "Outlook")}>
      <div className="grid grid-cols-3 gap-2">
        {buckets.map(({ id, label }) => {
          const items = focus.groups[id];
          const rest = items.length - PREVIEW;
          return (
            <button
              key={id}
              type="button"
              aria-haspopup="dialog"
              onClick={() => setOpenId(id)}
              className={`flex min-h-[188px] min-w-0 flex-col rounded-[18px] border px-2.5 pb-2.5 pt-3 text-left transition active:scale-[0.98] ${
                id === "now" ? "border-[#FFC266] bg-[#FFF8EC]" : "border-[#e8eaed] bg-white"
              }`}
            >
              <span className="flex w-full items-baseline justify-between gap-1">
                <span className="truncate text-[14px] font-extrabold text-[#202124]">{label}</span>
                {items.length > 0 ? (
                  <span className="text-[12px] font-semibold tabular-nums text-[#5f6368]">{items.length}</span>
                ) : null}
              </span>
              {items.length > 0 ? (
                <span className="mt-1 flex w-full flex-1 flex-col">
                  {items.slice(0, PREVIEW).map((item) => (
                    <span key={item.id} className="border-b border-[#eceef0] py-1.5 last:border-b-0">
                      <span className="line-clamp-2 break-words text-[12.5px] font-medium leading-[1.4] text-[#202124]">
                        {item.text}
                      </span>
                    </span>
                  ))}
                </span>
              ) : (
                <span className="mt-2 flex-1 text-[12.5px] leading-[1.5] text-[#5f6368]">
                  {tx("まだありません", "Nothing yet")}
                </span>
              )}
              {rest > 0 ? (
                <span className="text-[12px] font-semibold text-[#C76F00]">{tx(`ほか${rest}つ`, `+${rest} more`)}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {open ? (
        <MissionSheet labelledBy="outlook-detail-title" onClose={() => setOpenId(null)} locked={editing}>
          <h2 id="outlook-detail-title" className="mb-1 mt-4 text-[19px] font-black text-[#202124]">
            {open.label}
            {focus.groups[open.id].length > 0 ? (
              <span className="ml-2 text-[14px] font-semibold tabular-nums text-[#5f6368]">
                {focus.groups[open.id].length}
              </span>
            ) : null}
          </h2>
          {focus.error ? (
            <p className="py-1 text-[13px] font-bold text-[#d93025]" role="alert">
              {focus.error}
            </p>
          ) : null}
          <FocusBucketList key={open.id} bucket={open.id} focus={focus} onEditing={setEditing} />
          <button
            type="button"
            onClick={() => setOpenId(null)}
            className="mt-3 min-h-11 w-full text-[14px] font-semibold text-[#5f6368] active:opacity-60"
          >
            {tx("とじる", "Close")}
          </button>
        </MissionSheet>
      ) : null}
    </section>
  );
}
