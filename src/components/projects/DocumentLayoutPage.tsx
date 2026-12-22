"use client";

import { useEffect, useState } from "react";
import { documentTemplateById, type DocumentTemplateId } from "@/lib/projects/documentTemplates";

type Props = {
  formatId: DocumentTemplateId;
  slots: Record<string, string>;
  editable: boolean;
  onSlotChange: (slotId: string, value: string) => void;
};

export function DocumentLayoutPage({ formatId, slots, editable, onSlotChange }: Props) {
  const template = documentTemplateById(formatId);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  if (!template) return null;

  return (
    <div className="doc-layout-page px-[clamp(1rem,4vw,2.5rem)] pb-28 pt-4">
      <div
        className="doc-layout-grid grid gap-2.5"
        style={
          narrow
            ? { gridTemplateColumns: "1fr" }
            : {
                gridTemplateColumns: template.columns,
                gridTemplateAreas: template.areas,
              }
        }
      >
        {template.slots.map((slot) => (
          <label
            key={slot.id}
            className="flex min-w-0 flex-col rounded-xl border border-[#e3e6ea] bg-white px-3 py-2"
            style={{ gridArea: narrow ? "auto" : slot.area, minHeight: slot.minHeight }}
          >
            <span className="text-[11px] font-medium tracking-wide text-[#80868b]">{slot.label}</span>
            <textarea
              value={slots[slot.id] ?? ""}
              disabled={!editable}
              onChange={(event) => onSlotChange(slot.id, event.target.value)}
              aria-label={slot.label}
              className="mt-1 min-h-0 w-full flex-1 resize-none border-0 bg-transparent p-0 text-[15px] leading-6 text-[#202124] outline-none disabled:text-[#202124]"
            />
          </label>
        ))}
      </div>
    </div>
  );
}
