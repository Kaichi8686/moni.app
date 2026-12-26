"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  clipLines,
  clipOverviewText,
  daysUntilDue,
  fieldsForGenre,
  type OverviewFieldDef,
  type OverviewFieldValue,
  type OverviewGenre,
  type ProjectOverview,
} from "@/lib/projects/projectOverview";
import type { ConfirmedProjectRoot } from "@/lib/projects/projectOverviewRoot";
import { FeatureBoard, type FeatureBoardIssue } from "@/components/projects/workspace/features/FeatureBoard";
import type { FeatureStatus, IssueChoice, ProjectFeature, ProjectFeatureLog } from "@/lib/projects/projectFeatures";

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
  features?: ProjectFeature[];
  featureLogs?: ProjectFeatureLog[];
  featureIssues?: FeatureBoardIssue[];
  onAddFeature?: (name: string) => Promise<void>;
  onEditFeature?: (featureId: string, patch: { name?: string; memo?: string }) => Promise<void>;
  onFeatureStatus?: (featureId: string, status: FeatureStatus) => Promise<void>;
  onReorderFeatures?: (orderedIds: string[]) => Promise<void>;
  onFeatureRouteChange?: (input: {
    action: "pause" | "drop" | "replace";
    featureId: string;
    reason: string;
    newName?: string;
    existingFeatureId?: string | null;
    choices: Record<string, IssueChoice>;
  }) => Promise<void>;
  onFilterFeature?: (featureId: string) => void;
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
  features,
  featureLogs = [],
  featureIssues = [],
  onAddFeature,
  onEditFeature,
  onFeatureStatus,
  onReorderFeatures,
  onFeatureRouteChange,
  onFilterFeature,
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
  if (typeof document === "undefined") return null;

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

  // ワークスペースのヘッダーは z-[100]。シートを body へ出してその上に重ね、右上の閉じるを押せるようにする。
  return createPortal(
    <div
      className={`fixed inset-0 z-[200] flex items-end justify-center md:items-stretch md:justify-end ${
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

          {fields.map((field) =>
            field.id === "features" && features && onAddFeature && onEditFeature && onFeatureStatus && onReorderFeatures && onFeatureRouteChange ? (
              <div key={`${genre}-features`}>
                <p className="text-[11px] font-semibold text-zinc-500">{field.label}</p>
                <div className="mt-2">
                  <FeatureBoard
                    features={features}
                    logs={featureLogs}
                    issues={featureIssues}
                    canEdit={canEdit}
                    onAdd={onAddFeature}
                    onEdit={onEditFeature}
                    onStatus={onFeatureStatus}
                    onReorder={onReorderFeatures}
                    onRouteChange={onFeatureRouteChange}
                    onFilterFeature={onFilterFeature}
                  />
                </div>
              </div>
            ) : (
              <OverviewField
                key={`${genre}-${field.id}-${field.label}`}
                field={field}
                value={overview.fields[field.id] ?? ""}
                canEdit={canEdit}
                rootWho={root.who}
                onChange={(value) => setField(field.id, value)}
              />
            ),
          )}
        </div>
      </div>
    </div>,
    document.body,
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
  value: string;
  canEdit: boolean;
  rootWho: string;
  onChange: (value: string) => void;
}) {
  const { tx } = useI18n();
  const past = field.date && value.trim() ? (daysUntilDue(value) ?? 0) < 0 : false;

  return (
    <div>
      <label className="block text-[11px] font-semibold text-zinc-500">
        {field.label}
        {field.required ? <span className="ml-1 text-zinc-400">{tx("必須", "Required")}</span> : null}
        {field.hint ? <span className="ml-1 font-normal text-zinc-400">{field.hint}</span> : null}
      </label>

      {field.type === "lines" ? (
        <textarea
          className={`${INPUT_CLASS} min-h-[5.5rem] resize-none`}
          value={value}
          disabled={!canEdit}
          rows={5}
          onChange={(event) =>
            onChange(clipLines(event.target.value, field.maxItems ?? 5, field.itemMaxLength ?? 40))
          }
        />
      ) : (
        <input
          className={INPUT_CLASS}
          type="text"
          value={value}
          maxLength={field.maxLength}
          disabled={!canEdit}
          onChange={(event) =>
            onChange(field.maxLength ? clipOverviewText(event.target.value, field.maxLength) : event.target.value)
          }
        />
      )}

      {past ? <p className="mt-1 text-[11px] text-rose-700">{tx("期日を過ぎています", "This date has passed")}</p> : null}

      {field.showRootWho && rootWho ? (
        <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
          {tx(`根っこで答えた誰の: ${rootWho}`, `Who you named in the root: ${rootWho}`)}
        </p>
      ) : null}
    </div>
  );
}
