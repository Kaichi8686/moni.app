"use client";

import { useMemo, useState } from "react";
import { FeatureBoard } from "@/components/projects/workspace/features/FeatureBoard";
import { FeatureLinkChips, featureNameOf } from "@/components/projects/workspace/features/FeatureLinkChips";
import {
  applyFeatureRouteChange,
  canAddActiveFeature,
  clipFeatureMemo,
  clipFeatureName,
  featureLinesFromOverview,
  restorePausedIssue,
  type FeatureStatus,
  type IssueChoice,
  type ProjectFeature,
  type ProjectFeatureLog,
  type RouteIssue,
} from "@/lib/projects/projectFeatures";
import { countRequiredProgress } from "@/lib/projects/projectOverview";
import { roadmapProgressPct } from "@/lib/roadmap/stepJourney";

const PROJECT_ID = "preview";

function stamp(): string {
  return new Date().toISOString();
}

function seedFeatures(): ProjectFeature[] {
  const now = "2026-12-01T00:00:00.000Z";
  return featureLinesFromOverview("相談できる相手を探す\n記録を残す\nあとから見返す").map((name, order) => ({
    id: `feat-${order + 1}`,
    projectId: PROJECT_ID,
    name,
    memo: "",
    status: "planned" as const,
    order,
    createdAt: now,
    updatedAt: now,
  }));
}

function seedIssues(): RouteIssue[] {
  return [
    { id: "i1", title: "相談相手の候補を3人出す", status: "todo", featureId: "feat-1" },
    { id: "i2", title: "最初の相談を頼む", status: "in_progress", featureId: "feat-1" },
    { id: "i5", title: "相談の記録を一度まとめた", status: "done", featureId: "feat-1" },
    { id: "i3", title: "記録の型を決める", status: "done", featureId: "feat-2" },
    { id: "i4", title: "全体の進め方を書く", status: "todo", featureId: null },
  ];
}

export function FeatureRoutePreviewClient() {
  const [features, setFeatures] = useState<ProjectFeature[]>(seedFeatures);
  const [logs, setLogs] = useState<ProjectFeatureLog[]>([]);
  const [issues, setIssues] = useState<RouteIssue[]>(seedIssues);
  const [filter, setFilter] = useState<string | null>(null);
  const [linkId, setLinkId] = useState<string | null>(null);
  const [oldOpen, setOldOpen] = useState(true);
  const [restoreAsk, setRestoreAsk] = useState<RouteIssue | null>(null);
  const defaultNote = "本番データには保存しません。移行元の行は、作る予定の機能として置いてあります。";
  const [note, setNote] = useState(defaultNote);

  const progress = countRequiredProgress(
    "app",
    { name: "moni", target: "忙しい人", goal: "相談できる", dueDate: "2026-12-31" },
    features.length,
  );
  const pct = roadmapProgressPct([], issues);
  const visible = issues.filter((issue) => issue.status !== "paused" && (!filter || issue.featureId === filter));
  const paused = issues.filter((issue) => issue.status === "paused");

  const nextOrder = useMemo(() => features.reduce((max, feature) => Math.max(max, feature.order), -1) + 1, [features]);

  function pushLog(log: ProjectFeatureLog) {
    setLogs((prev) => [log, ...prev]);
  }

  return (
    <div className="mx-auto min-h-[100dvh] w-full max-w-md bg-white px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 text-zinc-900">
      <p className="text-[12px] text-zinc-500">{note}</p>
      <p className="mt-2 text-[13px] font-medium text-zinc-700">
        概要 {progress.filled}/{progress.required}
        <span className="ml-3 text-zinc-500">進捗 {pct}%</span>
      </p>

      <section className="mt-5">
        <h1 className="text-sm font-bold">主な機能</h1>
        <div className="mt-2">
          <FeatureBoard
            features={features}
            logs={logs}
            issues={issues}
            canEdit
            onAdd={async (name) => {
              if (!canAddActiveFeature(features)) throw new Error("作る予定・作成中・完成は10個までです");
              const now = stamp();
              const feature: ProjectFeature = {
                id: crypto.randomUUID(),
                projectId: PROJECT_ID,
                name: clipFeatureName(name),
                memo: "",
                status: "planned",
                order: nextOrder,
                createdAt: now,
                updatedAt: now,
              };
              setFeatures((prev) => [...prev, feature]);
              pushLog({
                id: crypto.randomUUID(),
                projectId: PROJECT_ID,
                type: "added",
                featureId: feature.id,
                relatedFeatureId: null,
                featureName: feature.name,
                relatedFeatureName: null,
                reason: null,
                taskSummary: { carried: 0, paused: 0, deleted: 0 },
                createdAt: now,
              });
            }}
            onEdit={async (featureId, patch) => {
              setFeatures((prev) =>
                prev.map((feature) => {
                  if (feature.id !== featureId) return feature;
                  const name = patch.name !== undefined ? clipFeatureName(patch.name) || feature.name : feature.name;
                  const memo = patch.memo !== undefined ? clipFeatureMemo(patch.memo) : feature.memo;
                  if (patch.name !== undefined && name !== feature.name) {
                    pushLog({
                      id: crypto.randomUUID(),
                      projectId: PROJECT_ID,
                      type: "renamed",
                      featureId,
                      relatedFeatureId: featureId,
                      featureName: feature.name,
                      relatedFeatureName: name,
                      reason: null,
                      taskSummary: { carried: 0, paused: 0, deleted: 0 },
                      createdAt: stamp(),
                    });
                  }
                  return { ...feature, name, memo, updatedAt: stamp() };
                }),
              );
            }}
            onStatus={async (featureId, status: FeatureStatus) => {
              setFeatures((prev) =>
                prev.map((feature) => {
                  if (feature.id !== featureId || feature.status === status) return feature;
                  pushLog({
                    id: crypto.randomUUID(),
                    projectId: PROJECT_ID,
                    type: "status",
                    featureId,
                    relatedFeatureId: null,
                    featureName: feature.name,
                    relatedFeatureName: status,
                    reason: null,
                    taskSummary: { carried: 0, paused: 0, deleted: 0 },
                    createdAt: stamp(),
                  });
                  return { ...feature, status, updatedAt: stamp() };
                }),
              );
            }}
            onReorder={async (orderedIds) => {
              setFeatures((prev) =>
                prev.map((feature) => {
                  const order = orderedIds.indexOf(feature.id);
                  return order < 0 ? feature : { ...feature, order };
                }),
              );
            }}
            onRouteChange={async (input: {
              action: "pause" | "drop" | "replace";
              featureId: string;
              reason: string;
              newName?: string;
              existingFeatureId?: string | null;
              choices: Record<string, IssueChoice>;
            }) => {
              const beforeFeatures = features;
              const beforeIssues = issues;
              try {
                const result = applyFeatureRouteChange(PROJECT_ID, features, issues, input);
                setFeatures(result.features);
                setIssues(result.issues);
                pushLog(result.log);
              } catch (error) {
                setFeatures(beforeFeatures);
                setIssues(beforeIssues);
                throw error;
              }
            }}
            onFilterFeature={(featureId) => {
              setFilter(featureId);
              setNote(`「${featureNameOf(features, featureId)}」の課題だけ表示しています`);
            }}
          />
        </div>
      </section>

      <section className="mt-6">
        <h2 className="text-sm font-bold">課題</h2>
        {filter ? (
          <button
            type="button"
            className="mt-1 min-h-12 text-[12px] text-zinc-500"
            onClick={() => {
              setFilter(null);
              setNote(defaultNote);
            }}
          >
            絞り込みを外す
          </button>
        ) : null}
        <ul className="mt-1">
          {visible.map((issue) => (
            <li key={issue.id} className="border-b border-zinc-100 py-2">
              <p className="text-sm text-zinc-800">{issue.title}</p>
              <p className="text-[12px] text-zinc-500">
                {issue.status === "done" ? "完了" : "未完了"} · {featureNameOf(features, issue.featureId) || "全体"}
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-3">
          <p className="text-[11px] font-semibold text-zinc-500">どの機能のため</p>
          <div className="mt-1">
            <FeatureLinkChips features={features} value={linkId} onChange={setLinkId} />
          </div>
          <button
            type="button"
            className="mt-2 min-h-12 rounded-xl border border-zinc-200 px-3 text-[13px] font-semibold text-zinc-700"
            onClick={() => {
              setIssues((prev) => [
                ...prev,
                { id: crypto.randomUUID(), title: "新しく足した課題", status: "todo", featureId: linkId },
              ]);
            }}
          >
            課題を足す
          </button>
        </div>
      </section>

      {paused.length > 0 ? (
        <section className="mt-6">
          <button
            type="button"
            className="flex min-h-12 w-full items-center justify-between text-left text-[13px] font-medium text-zinc-500"
            aria-expanded={oldOpen}
            onClick={() => setOldOpen((open) => !open)}
          >
            <span>
              旧路線 <span className="tabular-nums">{paused.length}</span>
            </span>
          </button>
          {oldOpen
            ? paused.map((issue) => {
                const feature = features.find((item) => item.id === issue.featureId);
                return (
                  <div key={issue.id} className="flex min-h-12 items-center gap-2 border-b border-zinc-100">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{issue.title}</p>
                      <p className="text-[12px] text-zinc-500">
                        {featureNameOf(features, issue.featureId) || "全体"}
                        {issue.pausedAt ? ` · ${issue.pausedAt.slice(5, 10)}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="min-h-12 px-3 text-[13px] font-semibold text-zinc-700"
                      onClick={() => {
                        if (feature?.status === "dropped") {
                          setRestoreAsk(issue);
                          return;
                        }
                        const restored = restorePausedIssue(issue, features, false);
                        setIssues((prev) => prev.map((item) => (item.id === issue.id ? restored.issue : item)));
                      }}
                    >
                      戻す
                    </button>
                  </div>
                );
              })
            : null}
        </section>
      ) : null}

      {restoreAsk ? (
        <div className="fixed inset-0 z-[420] flex items-center justify-center bg-black/40 p-4">
          <div role="dialog" aria-modal className="w-full max-w-sm rounded-2xl bg-white px-5 py-6 text-center shadow-xl">
            <h3 className="text-base font-semibold text-zinc-900">機能も作る予定に戻す</h3>
            <p className="mt-2 text-sm text-zinc-500">この課題の機能はやめた状態です。機能も作る予定に戻しますか？</p>
            <div className="mx-auto mt-6 flex w-full max-w-[240px] flex-col gap-3">
              <button
                type="button"
                className="min-h-12 rounded-xl border border-zinc-200 px-4 py-3 text-sm font-semibold text-zinc-800"
                onClick={() => {
                  const restored = restorePausedIssue(restoreAsk, features, true);
                  setIssues((prev) => prev.map((item) => (item.id === restoreAsk.id ? restored.issue : item)));
                  setFeatures(restored.features);
                  setRestoreAsk(null);
                }}
              >
                機能も戻す
              </button>
              <button
                type="button"
                className="min-h-12 rounded-xl px-4 py-3 text-sm font-medium text-zinc-500"
                onClick={() => {
                  const restored = restorePausedIssue(restoreAsk, features, false);
                  setIssues((prev) => prev.map((item) => (item.id === restoreAsk.id ? restored.issue : item)));
                  setRestoreAsk(null);
                }}
              >
                課題だけ戻す
              </button>
              <button type="button" className="min-h-12 text-sm text-zinc-500" onClick={() => setRestoreAsk(null)}>
                キャンセル
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
