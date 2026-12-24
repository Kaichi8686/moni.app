"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  clipOverviewText,
  daysUntilDue,
  fieldsForGenre,
  type OverviewFieldDef,
  type OverviewFieldValue,
  type OverviewGenre,
  type ProjectOverview,
} from "@/lib/projects/projectOverview";
import type { ConfirmedProjectRoot } from "@/lib/projects/projectOverviewRoot";

const INPUT_CLASS =
  "mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm leading-relaxed text-zinc-800 outline-none focus:border-orange-400 disabled:opacity-60";

type SaveState = "idle" | "saving" | "saved" | "error";

type Props = {
  open: boolean;
  onClose: () => void;
  genre: OverviewGenre;
  overview: ProjectOverview;
  root: ConfirmedProjectRoot;
  canEdit: boolean;
  saveState: SaveState;
  saveError: string;
  onChange: (fields: Record<string, OverviewFieldValue>) => void;
};

function formatConfirmedDate(iso: string | null, locale: "ja" | "en"): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).format(date);
  return locale === "en" ? `Confirmed ${parts}` : `${parts}に確定`;
}

export function ProjectOverviewSheet({
  open,
  onClose,
  genre,
  overview,
  root,
  canEdit,
  saveState,
  saveError,
  onChange,
}: Props) {
  const { tx, locale } = useI18n();
  const [closing, setClosing] = useState(false);
  const dragStartY = useRef<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  if (!open && !closing) return null;

  const fields = fieldsForGenre(genre);
  const confirmedLabel = formatConfirmedDate(root.confirmedAt, locale);

  function setField(id: string, value: OverviewFieldValue) {
    onChange({ ...overview.fields, [id]: value });
  }

  function requestClose() {
    if (closing) return;
    setClosing(true);
    closeTimer.current = window.setTimeout(() => {
      setClosing(false);
      onClose();
    }, 220);
  }

  return (
    <div
      className={`fixed inset-0 z-[80] flex items-end justify-center md:items-stretch md:justify-end ${
        closing ? "roadmap-phase-sheet-root-out" : "roadmap-phase-sheet-root-in"
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-overview-sheet-title"
    >
      <button
        type="button"
        className={`absolute inset-0 border-0 bg-black/40 ${
          closing ? "roadmap-phase-sheet-backdrop-out" : "roadmap-phase-sheet-backdrop-in"
        }`}
        aria-label={tx("閉じる", "Close")}
        onClick={requestClose}
      />
      <div
        ref={panelRef}
        className={`relative z-10 flex h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl md:h-full md:max-w-md md:rounded-none ${
          closing ? "roadmap-phase-sheet-panel-out" : "roadmap-phase-sheet-panel-in"
        }`}
        onTouchStart={(event) => {
          dragStartY.current = event.touches[0]?.clientY ?? null;
        }}
        onTouchEnd={(event) => {
          const start = dragStartY.current;
          dragStartY.current = null;
          if (start == null) return;
          const end = event.changedTouches[0]?.clientY ?? start;
          const scrolled = panelRef.current?.querySelector("[data-overview-scroll]")?.scrollTop ?? 0;
          if (end - start > 72 && scrolled <= 0) requestClose();
        }}
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-zinc-200 md:hidden" aria-hidden />
        <div className="relative flex shrink-0 items-center justify-center border-b border-zinc-100 px-12 py-3">
          <h2 id="project-overview-sheet-title" className="text-sm font-bold text-zinc-900">
            {tx("概要", "Overview")}
          </h2>
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-zinc-500 hover:bg-zinc-100"
            onClick={requestClose}
            aria-label={tx("閉じる", "Close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          data-overview-scroll
          className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4"
        >
          <section>
            <p className="text-[11px] font-semibold text-zinc-500">{tx("根っこ", "Root")}</p>
            <p className="mt-1 text-sm leading-relaxed text-zinc-900">{root.text}</p>
            {confirmedLabel ? <p className="mt-1 text-[11px] text-zinc-400">{confirmedLabel}</p> : null}
          </section>

          <div className="flex min-h-4 items-center justify-end text-[11px] text-zinc-400" aria-live="polite">
            {saveState === "saving" ? tx("保存中", "Saving") : null}
            {saveState === "saved" ? tx("保存済み", "Saved") : null}
          </div>

          {saveError ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700" role="alert">
              {saveError}
            </p>
          ) : null}

          {fields.map((field) => (
            <OverviewField
              key={`${genre}-${field.id}-${field.label}`}
              field={field}
              value={overview.fields[field.id]}
              canEdit={canEdit}
              rootWho={root.who}
              onChange={(value) => setField(field.id, value)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function OverviewField({
  field,
  value,
  canEdit,
  rootWho,
  onChange,
}: {
  field: OverviewFieldDef;
  value: OverviewFieldValue | undefined;
  canEdit: boolean;
  rootWho: string;
  onChange: (value: OverviewFieldValue) => void;
}) {
  const { tx } = useI18n();
  const dateValue = typeof value === "string" ? value : "";
  const past = field.type === "date" && dateValue ? (daysUntilDue(dateValue) ?? 0) < 0 : false;

  return (
    <div>
      <label className="block text-[11px] font-semibold text-zinc-500">
        {field.label}
        {field.required ? <span className="ml-1 text-zinc-400">{tx("必須", "Required")}</span> : null}
        {field.hint ? <span className="ml-1 font-normal text-zinc-400">{field.hint}</span> : null}
      </label>

      {field.type === "text" ? (
        <input
          className={INPUT_CLASS}
          value={typeof value === "string" ? value : ""}
          maxLength={field.maxLength}
          disabled={!canEdit}
          onChange={(event) =>
            onChange(field.maxLength ? clipOverviewText(event.target.value, field.maxLength) : event.target.value)
          }
        />
      ) : null}

      {field.type === "number" ? (
        <div className="mt-2 flex items-center gap-2">
          <input
            className={`${INPUT_CLASS} mt-0`}
            inputMode="numeric"
            value={typeof value === "number" ? String(value) : ""}
            disabled={!canEdit}
            onChange={(event) => {
              const raw = event.target.value.replace(/[^\d]/g, "");
              onChange(raw ? Number(raw) : null);
            }}
          />
          {field.unit ? <span className="shrink-0 text-sm text-zinc-500">{field.unit}</span> : null}
        </div>
      ) : null}

      {field.type === "date" ? (
        <>
          <input
            className={INPUT_CLASS}
            type="date"
            value={dateValue}
            disabled={!canEdit}
            onChange={(event) => onChange(event.target.value)}
          />
          {past ? (
            <p className="mt-1 text-[11px] text-rose-700">{tx("期日を過ぎています", "This date has passed")}</p>
          ) : null}
        </>
      ) : null}

      {field.type === "list" ? (
        <ListField field={field} value={value} canEdit={canEdit} onChange={onChange} />
      ) : null}

      {field.type === "chip-single" || field.type === "chip-multi" ? (
        <ChipField field={field} value={value} canEdit={canEdit} onChange={onChange} />
      ) : null}

      {field.showRootWho && rootWho ? (
        <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
          {tx(`根っこで答えた誰の: ${rootWho}`, `Who you named in the root: ${rootWho}`)}
        </p>
      ) : null}
    </div>
  );
}

function ListField({
  field,
  value,
  canEdit,
  onChange,
}: {
  field: OverviewFieldDef;
  value: OverviewFieldValue | undefined;
  canEdit: boolean;
  onChange: (value: OverviewFieldValue) => void;
}) {
  const { tx } = useI18n();
  const items = Array.isArray(value) && value.length > 0 ? value : [""];
  const maxItems = field.maxItems ?? 5;
  const maxLen = field.itemMaxLength ?? 40;

  return (
    <div className="mt-2 space-y-2">
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-2">
          <input
            className={`${INPUT_CLASS} mt-0`}
            value={item}
            maxLength={maxLen}
            disabled={!canEdit}
            onChange={(event) => {
              const next = [...items];
              next[index] = clipOverviewText(event.target.value, maxLen);
              onChange(next);
            }}
          />
          {canEdit && items.length > 1 ? (
            <button
              type="button"
              className="shrink-0 rounded-full px-2 py-1 text-[12px] text-zinc-500 hover:bg-zinc-100"
              onClick={() => onChange(items.filter((_, itemIndex) => itemIndex !== index))}
            >
              {tx("削除", "Remove")}
            </button>
          ) : null}
        </div>
      ))}
      {canEdit && items.length < maxItems ? (
        <button
          type="button"
          className="inline-flex min-h-9 items-center gap-1 rounded-full border border-zinc-200 bg-white px-3 text-[12px] font-medium text-zinc-700"
          onClick={() => onChange([...items, ""])}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          {tx("追加", "Add")}
        </button>
      ) : null}
    </div>
  );
}

function ChipField({
  field,
  value,
  canEdit,
  onChange,
}: {
  field: OverviewFieldDef;
  value: OverviewFieldValue | undefined;
  canEdit: boolean;
  onChange: (value: OverviewFieldValue) => void;
}) {
  const selected = field.type === "chip-multi" ? (Array.isArray(value) ? value : []) : [];
  const single = typeof value === "string" ? value : "";

  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {(field.options ?? []).map((option) => {
        const on = field.type === "chip-multi" ? selected.includes(option) : single === option;
        return (
          <button
            key={option}
            type="button"
            disabled={!canEdit}
            aria-pressed={on}
            className={`inline-flex min-h-8 items-center rounded-full border px-3 text-[12px] font-medium disabled:opacity-60 ${
              on ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-600"
            }`}
            onClick={() => {
              if (field.type === "chip-single") {
                onChange(single === option ? "" : option);
                return;
              }
              onChange(on ? selected.filter((item) => item !== option) : [...selected, option]);
            }}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}
