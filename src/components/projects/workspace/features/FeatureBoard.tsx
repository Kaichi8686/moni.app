"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { MISSION_CHIP, MISSION_CHIP_OFF, MISSION_CHIP_ON } from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  FEATURE_ACTIVE_LIMIT,
  FEATURE_ACTIVE_STATUSES,
  FEATURE_LOG_PAGE,
  FEATURE_MEMO_MAX,
  FEATURE_NAME_MAX,
  FEATURE_REASON_MAX,
  FEATURE_STATUS_LABEL,
  canAddActiveFeature,
  clipFeatureMemo,
  clipFeatureName,
  clipFeatureReason,
  featureIssueCounts,
  featureLogImpact,
  featureLogSummary,
  featuresInStatus,
  inactiveFeatures,
  isActiveFeature,
  openIssuesForFeature,
  sortFeatures,
  type FeatureStatus,
  type IssueChoice,
  type ProjectFeature,
  type ProjectFeatureLog,
  type RouteIssue,
} from "@/lib/projects/projectFeatures";

const INPUT_CLASS =
  "mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-sm leading-relaxed text-zinc-800 outline-none focus:border-orange-400 disabled:opacity-60";

export type FeatureBoardIssue = RouteIssue;

type Props = {
  features: ProjectFeature[];
  logs: ProjectFeatureLog[];
  issues: FeatureBoardIssue[];
  canEdit: boolean;
  onAdd: (name: string) => Promise<void>;
  onEdit: (featureId: string, patch: { name?: string; memo?: string }) => Promise<void>;
  onStatus: (featureId: string, status: FeatureStatus) => Promise<void>;
  onReorder: (orderedIds: string[]) => Promise<void>;
  onRouteChange: (input: {
    action: "pause" | "drop" | "replace";
    featureId: string;
    reason: string;
    newName?: string;
    existingFeatureId?: string | null;
    choices: Record<string, IssueChoice>;
  }) => Promise<void>;
  onFilterFeature?: (featureId: string) => void;
};

type Sheet =
  | { kind: "menu"; featureId: string }
  | { kind: "edit"; featureId: string }
  | { kind: "replace"; featureId: string }
  | { kind: "confirm"; featureId: string; action: "pause" | "drop" | "replace"; newName?: string; existingFeatureId?: string | null };

export function FeatureBoard({
  features,
  logs,
  issues,
  canEdit,
  onAdd,
  onEdit,
  onStatus,
  onReorder,
  onRouteChange,
  onFilterFeature,
}: Props) {
  const { tx, locale } = useI18n();
  const [inactiveOpen, setInactiveOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLimit, setHistoryLimit] = useState(FEATURE_LOG_PAGE);
  const [draftName, setDraftName] = useState("");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const ordered = useMemo(() => sortFeatures(features), [features]);
  const inactive = useMemo(() => inactiveFeatures(features), [features]);
  const selected = sheet ? ordered.find((feature) => feature.id === sheet.featureId) ?? null : null;

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("保存に失敗しました", "Couldn’t save"));
    } finally {
      setBusy(false);
    }
  }

  async function move(feature: ProjectFeature, delta: number) {
    const group = featuresInStatus(ordered, feature.status);
    const index = group.findIndex((item) => item.id === feature.id);
    const swap = group[index + delta];
    if (!swap) return;
    const next = ordered.map((item) => item.id);
    const a = next.indexOf(feature.id);
    const b = next.indexOf(swap.id);
    next[a] = swap.id;
    next[b] = feature.id;
    await run(() => onReorder(next));
  }

  return (
    <div className="space-y-4">
      {FEATURE_ACTIVE_STATUSES.map((status) => {
        const rows = featuresInStatus(ordered, status);
        return (
          <section key={status}>
            <p className="text-[11px] font-semibold text-zinc-500">
              {locale === "en" ? FEATURE_STATUS_LABEL[status].en : FEATURE_STATUS_LABEL[status].ja}
            </p>
            {rows.length === 0 ? (
              <p className="mt-1 text-[12px] text-zinc-400">{tx("まだありません", "None yet")}</p>
            ) : (
              <ul className="mt-1">
                {rows.map((feature) => (
                  <FeatureRow
                    key={feature.id}
                    feature={feature}
                    issues={issues}
                    canEdit={canEdit}
                    onOpen={() => setSheet({ kind: "menu", featureId: feature.id })}
                    onMove={(delta) => void move(feature, delta)}
                    onFilter={onFilterFeature}
                  />
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {inactive.length > 0 ? (
        <section>
          <button
            type="button"
            className="flex min-h-12 w-full items-center justify-between text-left text-[13px] font-medium text-zinc-500"
            aria-expanded={inactiveOpen}
            onClick={() => setInactiveOpen((open) => !open)}
          >
            <span>
              {tx("保留・やめた", "Paused or dropped")}
              <span className="ml-2 tabular-nums">{inactive.length}</span>
            </span>
            <ChevronDown className={`h-4 w-4 transition-transform ${inactiveOpen ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {inactiveOpen ? (
            <ul>
              {inactive.map((feature) => (
                <FeatureRow
                  key={feature.id}
                  feature={feature}
                  issues={issues}
                  canEdit={canEdit}
                  onOpen={() => setSheet({ kind: "menu", featureId: feature.id })}
                  onMove={(delta) => void move(feature, delta)}
                  onFilter={onFilterFeature}
                />
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {canEdit ? (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const name = clipFeatureName(draftName);
            if (!name) return;
            if (!canAddActiveFeature(features)) {
              setError(tx(`作る予定・作成中・完成は${FEATURE_ACTIVE_LIMIT}個までです`, `Up to ${FEATURE_ACTIVE_LIMIT} active features`));
              return;
            }
            void run(async () => {
              await onAdd(name);
              setDraftName("");
            });
          }}
        >
          <input
            className={`${INPUT_CLASS} mt-0`}
            value={draftName}
            maxLength={FEATURE_NAME_MAX}
            disabled={busy}
            placeholder={tx("機能を追加", "Add a feature")}
            onChange={(event) => setDraftName(clipFeatureName(event.target.value))}
          />
          <button
            type="submit"
            disabled={busy || !draftName.trim()}
            className="min-h-12 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-[13px] font-semibold text-zinc-700 disabled:opacity-40"
          >
            {tx("追加", "Add")}
          </button>
        </form>
      ) : null}

      {error ? (
        <p className="text-[12px] text-rose-700" role="alert">
          {error}
        </p>
      ) : null}

      <section>
        <button
          type="button"
          className="flex min-h-12 w-full items-center justify-between text-left text-[13px] font-medium text-zinc-500"
          aria-expanded={historyOpen}
          onClick={() => setHistoryOpen((open) => !open)}
        >
          {tx("変更の履歴", "Change history")}
          <ChevronDown className={`h-4 w-4 transition-transform ${historyOpen ? "rotate-180" : ""}`} aria-hidden />
        </button>
        {historyOpen ? (
          <div>
            {logs.length === 0 ? (
              <p className="text-[12px] text-zinc-400">{tx("まだ履歴はありません", "No history yet")}</p>
            ) : (
              <ul className="space-y-2">
                {logs.slice(0, historyLimit).map((log) => {
                  const impact = featureLogImpact(log, locale);
                  return (
                    <li key={log.id} className="border-b border-zinc-100 pb-2">
                      <p className="text-[11px] text-zinc-400">{formatDay(log.createdAt, locale)}</p>
                      <p className="text-[13px] text-zinc-800">{featureLogSummary(log, locale)}</p>
                      {log.reason ? <p className="text-[12px] text-zinc-500">{log.reason}</p> : null}
                      {impact ? <p className="text-[12px] text-zinc-500">{impact}</p> : null}
                    </li>
                  );
                })}
              </ul>
            )}
            {logs.length > historyLimit ? (
              <button
                type="button"
                className="mt-2 min-h-12 text-[13px] font-medium text-zinc-600"
                onClick={() => setHistoryLimit((limit) => limit + FEATURE_LOG_PAGE)}
              >
                {tx("もっと見る", "Show more")}
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      {sheet && selected ? (
        <FeatureSheets
          sheet={sheet}
          feature={selected}
          features={ordered}
          issues={issues}
          canEdit={canEdit}
          busy={busy}
          onClose={() => setSheet(null)}
          onSheet={setSheet}
          onEdit={onEdit}
          onStatus={onStatus}
          onRouteChange={onRouteChange}
          run={run}
        />
      ) : null}
    </div>
  );
}

function FeatureRow({
  feature,
  issues,
  canEdit,
  onOpen,
  onMove,
  onFilter,
}: {
  feature: ProjectFeature;
  issues: FeatureBoardIssue[];
  canEdit: boolean;
  onOpen: () => void;
  onMove: (delta: number) => void;
  onFilter?: (featureId: string) => void;
}) {
  const { tx, locale } = useI18n();
  const counts = featureIssueCounts(issues, feature.id);
  return (
    <li className="flex min-h-12 items-center gap-1 border-b border-zinc-100">
      <button type="button" onClick={onOpen} className="min-h-12 min-w-0 flex-1 py-2 text-left">
        <span className="block truncate text-sm text-zinc-800">{feature.name}</span>
        {feature.memo ? <span className="block truncate text-[11px] text-zinc-400">{feature.memo}</span> : null}
        {!isActiveFeature(feature) ? (
          <span className="text-[11px] text-zinc-400">
            {locale === "en" ? FEATURE_STATUS_LABEL[feature.status].en : FEATURE_STATUS_LABEL[feature.status].ja}
          </span>
        ) : null}
      </button>
      <button
        type="button"
        className="min-h-12 shrink-0 px-1 text-[11px] tabular-nums text-zinc-500"
        onClick={() => onFilter?.(feature.id)}
      >
        {tx(`課題 ${counts.open}/${counts.total}`, `Issues ${counts.open}/${counts.total}`)}
      </button>
      {canEdit ? (
        <span className="flex shrink-0">
          <button type="button" className="flex h-12 w-12 items-center justify-center text-zinc-400" aria-label={tx("上へ", "Move up")} onClick={() => onMove(-1)}>
            <ChevronUp className="h-4 w-4" />
          </button>
          <button type="button" className="flex h-12 w-12 items-center justify-center text-zinc-400" aria-label={tx("下へ", "Move down")} onClick={() => onMove(1)}>
            <ChevronDown className="h-4 w-4" />
          </button>
        </span>
      ) : null}
    </li>
  );
}

function FeatureSheets({
  sheet,
  feature,
  features,
  issues,
  canEdit,
  busy,
  onClose,
  onSheet,
  onEdit,
  onStatus,
  onRouteChange,
  run,
}: {
  sheet: Sheet;
  feature: ProjectFeature;
  features: ProjectFeature[];
  issues: FeatureBoardIssue[];
  canEdit: boolean;
  busy: boolean;
  onClose: () => void;
  onSheet: (sheet: Sheet) => void;
  onEdit: Props["onEdit"];
  onStatus: Props["onStatus"];
  onRouteChange: Props["onRouteChange"];
  run: (task: () => Promise<void>) => Promise<void>;
}) {
  const { tx, locale } = useI18n();
  const [name, setName] = useState(feature.name);
  const [memo, setMemo] = useState(feature.memo);
  const [newName, setNewName] = useState("");
  const [existingId, setExistingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [choices, setChoices] = useState<Record<string, IssueChoice>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const open = openIssuesForFeature(issues, feature.id);
  const doneCount = issues.filter((issue) => issue.featureId === feature.id && issue.status === "done").length;

  if (sheet.kind === "menu") {
    return (
      <MissionSheet labelledBy="feature-menu-title" onClose={onClose}>
        <h3 id="feature-menu-title" className="mt-3 text-sm font-bold text-zinc-900">
          {feature.name}
        </h3>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(["planned", "building", "done", "paused", "dropped"] as FeatureStatus[]).map((status) => (
            <button
              key={status}
              type="button"
              disabled={!canEdit || busy}
              className={`${MISSION_CHIP} ${feature.status === status ? MISSION_CHIP_ON : MISSION_CHIP_OFF}`}
              onClick={() => {
                if (status === feature.status) return;
                if (status === "paused" || status === "dropped") {
                  if (open.length === 0) {
                    void run(async () => {
                      await onRouteChange({
                        action: status === "paused" ? "pause" : "drop",
                        featureId: feature.id,
                        reason: "",
                        choices: {},
                      });
                      onClose();
                    });
                    return;
                  }
                  onSheet({ kind: "confirm", featureId: feature.id, action: status === "paused" ? "pause" : "drop" });
                  return;
                }
                if (isActiveFeature({ status }) && !isActiveFeature(feature) && !canAddActiveFeature(features)) {
                  return;
                }
                void run(async () => {
                  await onStatus(feature.id, status);
                  onClose();
                });
              }}
            >
              {locale === "en" ? FEATURE_STATUS_LABEL[status].en : FEATURE_STATUS_LABEL[status].ja}
            </button>
          ))}
        </div>
        {canEdit ? (
          <div className="mt-3 flex flex-col">
            <button type="button" className="min-h-12 text-left text-sm text-zinc-800" onClick={() => onSheet({ kind: "edit", featureId: feature.id })}>
              {tx("編集", "Edit")}
            </button>
            <button type="button" className="min-h-12 text-left text-sm text-zinc-800" onClick={() => onSheet({ kind: "replace", featureId: feature.id })}>
              {tx("置き換える", "Replace")}
            </button>
            <button
              type="button"
              className="min-h-12 text-left text-sm text-zinc-800"
              onClick={() => {
                if (open.length === 0) {
                  void run(async () => {
                    await onRouteChange({ action: "pause", featureId: feature.id, reason: "", choices: {} });
                    onClose();
                  });
                  return;
                }
                onSheet({ kind: "confirm", featureId: feature.id, action: "pause" });
              }}
            >
              {tx("保留する", "Pause")}
            </button>
            <button
              type="button"
              className="min-h-12 text-left text-sm text-zinc-800"
              onClick={() => {
                if (open.length === 0) {
                  void run(async () => {
                    await onRouteChange({ action: "drop", featureId: feature.id, reason: "", choices: {} });
                    onClose();
                  });
                  return;
                }
                onSheet({ kind: "confirm", featureId: feature.id, action: "drop" });
              }}
            >
              {tx("やめる", "Drop")}
            </button>
          </div>
        ) : null}
      </MissionSheet>
    );
  }

  if (sheet.kind === "edit") {
    return (
      <MissionSheet labelledBy="feature-edit-title" onClose={onClose} locked={busy}>
        <h3 id="feature-edit-title" className="mt-3 text-sm font-bold text-zinc-900">
          {tx("機能を直す", "Edit feature")}
        </h3>
        <label className="mt-3 block text-[11px] font-semibold text-zinc-500">
          {tx("名前", "Name")}
          <input
            className={INPUT_CLASS}
            value={name}
            maxLength={FEATURE_NAME_MAX}
            disabled={!canEdit}
            onChange={(event) => setName(clipFeatureName(event.target.value))}
            onBlur={() => {
              if (name.trim()) void onEdit(feature.id, { name, memo });
            }}
          />
        </label>
        <label className="mt-3 block text-[11px] font-semibold text-zinc-500">
          {tx("メモ", "Memo")}
          <input
            className={INPUT_CLASS}
            value={memo}
            maxLength={FEATURE_MEMO_MAX}
            disabled={!canEdit}
            onChange={(event) => setMemo(clipFeatureMemo(event.target.value))}
            onBlur={() => {
              void onEdit(feature.id, { name, memo });
            }}
          />
        </label>
      </MissionSheet>
    );
  }

  if (sheet.kind === "replace") {
    const others = features.filter((item) => item.id !== feature.id && isActiveFeature(item));
    return (
      <MissionSheet labelledBy="feature-replace-title" onClose={onClose}>
        <h3 id="feature-replace-title" className="mt-3 text-sm font-bold text-zinc-900">
          {tx("置き換える", "Replace")}
        </h3>
        <label className="mt-3 block text-[11px] font-semibold text-zinc-500">
          {tx("新しい機能名", "New feature name")}
          <input
            className={INPUT_CLASS}
            value={newName}
            maxLength={FEATURE_NAME_MAX}
            onChange={(event) => {
              setExistingId(null);
              setNewName(clipFeatureName(event.target.value));
            }}
          />
        </label>
        {others.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {others.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`${MISSION_CHIP} ${existingId === item.id ? MISSION_CHIP_ON : MISSION_CHIP_OFF}`}
                onClick={() => {
                  setExistingId(item.id);
                  setNewName("");
                }}
              >
                {item.name}
              </button>
            ))}
          </div>
        ) : null}
        <button
          type="button"
          disabled={!existingId && !newName.trim()}
          className="mt-4 min-h-12 w-full rounded-xl border border-zinc-200 text-sm font-semibold text-zinc-800 disabled:opacity-40"
          onClick={() => {
            if (open.length === 0) {
              void run(async () => {
                await onRouteChange({
                  action: "replace",
                  featureId: feature.id,
                  reason: "",
                  newName,
                  existingFeatureId: existingId,
                  choices: {},
                });
                onClose();
              });
              return;
            }
            onSheet({
              kind: "confirm",
              featureId: feature.id,
              action: "replace",
              newName,
              existingFeatureId: existingId,
            });
          }}
        >
          {tx("次へ", "Next")}
        </button>
      </MissionSheet>
    );
  }

  const action = sheet.action;
  const deleteCount = open.filter((issue) => (choices[issue.id] ?? "pause") === "delete").length;

  async function execute() {
    await onRouteChange({
      action,
      featureId: feature.id,
      reason: clipFeatureReason(reason),
      newName: sheet.kind === "confirm" ? sheet.newName : undefined,
      existingFeatureId: sheet.kind === "confirm" ? sheet.existingFeatureId : undefined,
      choices: Object.fromEntries(open.map((issue) => [issue.id, choices[issue.id] ?? "pause"])),
    });
    onClose();
  }

  return (
    <>
      <MissionSheet labelledBy="feature-confirm-title" onClose={onClose} locked={busy}>
        <h3 id="feature-confirm-title" className="mt-3 text-sm font-bold text-zinc-900">
          {action === "replace" ? tx("ひも付いた課題", "Linked issues") : action === "pause" ? tx("保留する", "Pause") : tx("やめる", "Drop")}
        </h3>
        {doneCount > 0 ? (
          <p className="mt-2 text-[12px] text-zinc-500">
            {tx("完了済みの課題はそのまま残します。", "Finished issues stay as they are.")}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            className="min-h-12 rounded-xl border border-zinc-200 px-3 text-[13px] font-medium text-zinc-700"
            onClick={() => setChoices(Object.fromEntries(open.map((issue) => [issue.id, "pause"])))}
          >
            {tx("すべて保留する", "Pause all")}
          </button>
          {action === "replace" ? (
            <button
              type="button"
              className="min-h-12 rounded-xl border border-zinc-200 px-3 text-[13px] font-medium text-zinc-700"
              onClick={() => setChoices(Object.fromEntries(open.map((issue) => [issue.id, "carry"])))}
            >
              {tx("すべて引き継ぐ", "Carry all")}
            </button>
          ) : null}
        </div>
        <ul className="mt-3 space-y-3">
          {open.map((issue) => {
            const choice = choices[issue.id] ?? "pause";
            return (
              <li key={issue.id}>
                <p className="text-sm text-zinc-800">{issue.title}</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {action === "replace" ? (
                    <ChoiceChip on={choice === "carry"} label={tx("引き継ぐ", "Carry")} onClick={() => setChoices((prev) => ({ ...prev, [issue.id]: "carry" }))} />
                  ) : null}
                  <ChoiceChip on={choice === "pause"} label={tx("保留する", "Pause")} onClick={() => setChoices((prev) => ({ ...prev, [issue.id]: "pause" }))} />
                  <ChoiceChip on={choice === "delete"} label={tx("削除する", "Delete")} onClick={() => setChoices((prev) => ({ ...prev, [issue.id]: "delete" }))} />
                </div>
              </li>
            );
          })}
        </ul>
        <label className="mt-3 block text-[11px] font-semibold text-zinc-500">
          {tx("理由（任意）", "Reason (optional)")}
          <input
            className={INPUT_CLASS}
            value={reason}
            maxLength={FEATURE_REASON_MAX}
            onChange={(event) => setReason(clipFeatureReason(event.target.value))}
          />
        </label>
        <button
          type="button"
          disabled={busy}
          className="mt-4 min-h-12 w-full rounded-xl border border-zinc-200 text-sm font-semibold text-zinc-800 disabled:opacity-40"
          onClick={() => {
            if (deleteCount > 0) {
              setConfirmDelete(true);
              return;
            }
            void run(execute);
          }}
        >
          {tx("実行する", "Apply")}
        </button>
      </MissionSheet>
      {confirmDelete ? (
        <div className="fixed inset-0 z-[420] flex items-center justify-center bg-black/40 p-4">
          <div role="dialog" aria-modal className="w-full max-w-sm rounded-2xl bg-white px-5 py-6 text-center shadow-xl">
            <h3 className="text-base font-semibold text-zinc-900">
              {tx(`${deleteCount}件の課題を削除しますか？`, `Delete ${deleteCount} issues?`)}
            </h3>
            <p className="mt-2 text-sm text-zinc-500">{tx("この操作は取り消せません。", "This can’t be undone.")}</p>
            <div className="mx-auto mt-6 flex w-full max-w-[220px] flex-col gap-3">
              <button
                type="button"
                className="min-h-12 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white"
                onClick={() => {
                  setConfirmDelete(false);
                  void run(execute);
                }}
              >
                {tx("削除して実行", "Delete and apply")}
              </button>
              <button type="button" className="min-h-12 rounded-xl px-4 py-3 text-sm font-medium text-zinc-500" onClick={() => setConfirmDelete(false)}>
                {tx("キャンセル", "Cancel")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function ChoiceChip({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`${MISSION_CHIP} ${on ? MISSION_CHIP_ON : MISSION_CHIP_OFF}`}>
      {label}
    </button>
  );
}

function formatDay(iso: string, locale: "ja" | "en"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).format(date);
}
