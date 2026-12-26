/** 概要の機能リスト。主な機能／提供内容の置き換え。 */

export type FeatureStatus = "planned" | "building" | "done" | "paused" | "dropped";

export type ProjectFeature = {
  id: string;
  projectId: string;
  name: string;
  memo: string;
  status: FeatureStatus;
  order: number;
  createdAt: string;
  updatedAt: string;
};

export type FeatureLogType = "added" | "renamed" | "replaced" | "paused" | "dropped" | "status";

export type FeatureTaskSummary = {
  carried: number;
  paused: number;
  deleted: number;
};

export type ProjectFeatureLog = {
  id: string;
  projectId: string;
  type: FeatureLogType;
  featureId: string | null;
  relatedFeatureId: string | null;
  featureName: string;
  relatedFeatureName: string | null;
  reason: string | null;
  taskSummary: FeatureTaskSummary;
  createdAt: string;
};

export const FEATURE_NAME_MAX = 40;
export const FEATURE_MEMO_MAX = 80;
export const FEATURE_REASON_MAX = 60;
export const FEATURE_ACTIVE_LIMIT = 10;
export const FEATURE_LOG_PAGE = 20;

export const FEATURE_STATUSES: FeatureStatus[] = ["planned", "building", "done", "paused", "dropped"];

export const FEATURE_STATUS_LABEL: Record<FeatureStatus, { ja: string; en: string }> = {
  planned: { ja: "作る予定", en: "Planned" },
  building: { ja: "作成中", en: "Building" },
  done: { ja: "完成", en: "Done" },
  paused: { ja: "保留", en: "Paused" },
  dropped: { ja: "やめた", en: "Dropped" },
};

export const FEATURE_ACTIVE_STATUSES: FeatureStatus[] = ["planned", "building", "done"];

export function isFeatureStatus(value: unknown): value is FeatureStatus {
  return value === "planned" || value === "building" || value === "done" || value === "paused" || value === "dropped";
}

export function isActiveFeature(feature: Pick<ProjectFeature, "status">): boolean {
  return feature.status === "planned" || feature.status === "building" || feature.status === "done";
}

export function clipFeatureText(text: string, max: number): string {
  return Array.from(text).slice(0, max).join("");
}

export function clipFeatureName(text: string): string {
  return clipFeatureText(text.trim(), FEATURE_NAME_MAX);
}

export function clipFeatureMemo(text: string): string {
  return clipFeatureText(text, FEATURE_MEMO_MAX);
}

export function clipFeatureReason(text: string): string {
  return clipFeatureText(text.trim(), FEATURE_REASON_MAX);
}

export function activeFeatureCount(features: readonly Pick<ProjectFeature, "status">[]): number {
  return features.filter(isActiveFeature).length;
}

export function canAddActiveFeature(features: readonly Pick<ProjectFeature, "status">[]): boolean {
  return activeFeatureCount(features) < FEATURE_ACTIVE_LIMIT;
}

export function sortFeatures(features: readonly ProjectFeature[]): ProjectFeature[] {
  return [...features].sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

export function featuresInStatus(features: readonly ProjectFeature[], status: FeatureStatus): ProjectFeature[] {
  return sortFeatures(features).filter((feature) => feature.status === status);
}

export function inactiveFeatures(features: readonly ProjectFeature[]): ProjectFeature[] {
  return sortFeatures(features).filter((feature) => feature.status === "paused" || feature.status === "dropped");
}

/** 表がまだ無い閲覧者向け。保存はしない。 */
export function displayFeaturesFromOverview(projectId: string, raw: string): ProjectFeature[] {
  const now = "1970-01-01T00:00:00.000Z";
  return featureLinesFromOverview(raw).map((name, order) => ({
    id: `overview-${order}`,
    projectId,
    name,
    memo: "",
    status: "planned",
    order,
    createdAt: now,
    updatedAt: now,
  }));
}

/** 概要の「主な機能」行。移行元。 */
export function featureLinesFromOverview(raw: string): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const line of raw.split("\n")) {
    const name = clipFeatureName(line);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    lines.push(name);
    if (lines.length >= FEATURE_ACTIVE_LIMIT) break;
  }
  return lines;
}

export function overviewTextFromFeatures(features: readonly ProjectFeature[]): string {
  return sortFeatures(features)
    .filter(isActiveFeature)
    .map((feature) => feature.name)
    .join("\n");
}

export type FeatureRowDb = {
  id: string;
  project_id: string;
  name: string;
  memo: string | null;
  status: string;
  order: number;
  created_at: string;
  updated_at: string;
};

export type FeatureLogRowDb = {
  id: string;
  project_id: string;
  type: string;
  feature_id: string | null;
  related_feature_id: string | null;
  feature_name: string | null;
  related_feature_name: string | null;
  reason: string | null;
  task_carried: number | null;
  task_paused: number | null;
  task_deleted: number | null;
  created_at: string;
};

export function mapFeatureRow(row: FeatureRowDb): ProjectFeature | null {
  if (!isFeatureStatus(row.status)) return null;
  const name = clipFeatureName(row.name ?? "");
  if (!name) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    name,
    memo: clipFeatureMemo(row.memo ?? ""),
    status: row.status,
    order: typeof row.order === "number" && Number.isFinite(row.order) ? row.order : 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isLogType(value: unknown): value is FeatureLogType {
  return value === "added" || value === "renamed" || value === "replaced" || value === "paused" || value === "dropped" || value === "status";
}

export function mapFeatureLogRow(row: FeatureLogRowDb): ProjectFeatureLog | null {
  if (!isLogType(row.type)) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    type: row.type,
    featureId: row.feature_id,
    relatedFeatureId: row.related_feature_id,
    featureName: row.feature_name ?? "",
    relatedFeatureName: row.related_feature_name,
    reason: row.reason?.trim() ? row.reason : null,
    taskSummary: {
      carried: Math.max(0, Math.floor(row.task_carried ?? 0)),
      paused: Math.max(0, Math.floor(row.task_paused ?? 0)),
      deleted: Math.max(0, Math.floor(row.task_deleted ?? 0)),
    },
    createdAt: row.created_at,
  };
}

export function featureLogSummary(log: ProjectFeatureLog, locale: "ja" | "en"): string {
  const from = log.featureName || (locale === "en" ? "A feature" : "機能");
  const to = log.relatedFeatureName || (locale === "en" ? "another feature" : "別の機能");
  if (locale === "en") {
    if (log.type === "added") return `Added ${from}`;
    if (log.type === "renamed") return `Renamed ${from} to ${to}`;
    if (log.type === "replaced") return `Replaced ${from} with ${to}`;
    if (log.type === "paused") return `Paused ${from}`;
    if (log.type === "dropped") return `Dropped ${from}`;
    return `Changed the status of ${from}`;
  }
  if (log.type === "added") return `${from}を追加`;
  if (log.type === "renamed") return `${from}の名前を、${to}に変更`;
  if (log.type === "replaced") return `${from}を、${to}に置き換え`;
  if (log.type === "paused") return `${from}を保留`;
  if (log.type === "dropped") return `${from}をやめた`;
  return `${from}の状態を変更`;
}

export function featureLogImpact(log: ProjectFeatureLog, locale: "ja" | "en"): string {
  const { carried, paused, deleted } = log.taskSummary;
  if (carried + paused + deleted === 0) return "";
  if (locale === "en") {
    const parts = [
      carried ? `${carried} carried` : "",
      paused ? `${paused} paused` : "",
      deleted ? `${deleted} deleted` : "",
    ].filter(Boolean);
    return parts.join(" · ");
  }
  const parts = [
    carried ? `引き継ぎ ${carried}` : "",
    paused ? `保留 ${paused}` : "",
    deleted ? `削除 ${deleted}` : "",
  ].filter(Boolean);
  return parts.join(" · ");
}

export type IssueChoice = "carry" | "pause" | "delete";

export type RouteIssue = {
  id: string;
  title: string;
  status: string;
  featureId: string | null;
  pausedAt?: string | null;
  pausedReason?: string | null;
  pausedFromStatus?: string | null;
};

export type RouteChangeInput = {
  action: "pause" | "drop" | "replace";
  featureId: string;
  reason: string;
  newName?: string;
  existingFeatureId?: string | null;
  choices: Record<string, IssueChoice>;
};

export type RouteChangeResult = {
  features: ProjectFeature[];
  issues: RouteIssue[];
  log: ProjectFeatureLog;
};

function nowIso(): string {
  return new Date().toISOString();
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `feat_${Math.random().toString(36).slice(2)}_${Date.now()}`;
}

/** 未完了で、その機能にひも付く課題だけ。完了・保留・中止は対象外。 */
export function openIssuesForFeature(issues: readonly RouteIssue[], featureId: string): RouteIssue[] {
  return issues.filter(
    (issue) => issue.featureId === featureId && issue.status !== "done" && issue.status !== "cancelled" && issue.status !== "paused",
  );
}

export function featureIssueCounts(
  issues: readonly { featureId?: string | null; status: string }[],
  featureId: string,
): { open: number; total: number } {
  const linked = issues.filter(
    (issue) => issue.featureId === featureId && issue.status !== "cancelled" && issue.status !== "paused",
  );
  return {
    open: linked.filter((issue) => issue.status !== "done").length,
    total: linked.length,
  };
}

/**
 * 置き換え・保留・やめるを、失敗時に何も変えない前提の計算として行う。
 * 本番の保存は同じ規則を DB の1トランザクションで実行する。
 */
export function applyFeatureRouteChange(
  projectId: string,
  features: readonly ProjectFeature[],
  issues: readonly RouteIssue[],
  input: RouteChangeInput,
): RouteChangeResult {
  const current = features.find((feature) => feature.id === input.featureId);
  if (!current) throw new Error("機能が見つかりません");
  const reason = clipFeatureReason(input.reason);
  const stamp = nowIso();
  const open = openIssuesForFeature(issues, current.id);
  const openIds = new Set(open.map((issue) => issue.id));

  let nextFeatures = features.map((feature) => ({ ...feature }));
  let related: ProjectFeature | null = null;
  let logType: FeatureLogType = input.action === "pause" ? "paused" : "dropped";

  if (input.action === "replace") {
    logType = "replaced";
    const existingId = input.existingFeatureId?.trim() || "";
    if (existingId) {
      const picked = nextFeatures.find((feature) => feature.id === existingId);
      if (!picked || picked.id === current.id) throw new Error("置き換え先の機能を選べません");
      if (!isActiveFeature(picked) && !canAddActiveFeature(nextFeatures.filter((feature) => feature.id !== current.id))) {
        throw new Error(`作る予定・作成中・完成は${FEATURE_ACTIVE_LIMIT}個までです`);
      }
      related = { ...picked, status: isActiveFeature(picked) ? picked.status : "planned", updatedAt: stamp };
      nextFeatures = nextFeatures.map((feature) => (feature.id === picked.id ? related! : feature));
    } else {
      const name = clipFeatureName(input.newName ?? "");
      if (!name) throw new Error("新しい機能名を入れてください");
      const remaining = nextFeatures.filter((feature) => feature.id !== current.id);
      if (!canAddActiveFeature(remaining) && isActiveFeature(current)) {
        // 古い機能をやめるので、アクティブ枠は1つ空く
      } else if (!canAddActiveFeature(remaining) && !isActiveFeature(current)) {
        throw new Error(`作る予定・作成中・完成は${FEATURE_ACTIVE_LIMIT}個までです`);
      }
      const order = nextFeatures.reduce((max, feature) => Math.max(max, feature.order), -1) + 1;
      related = {
        id: newId(),
        projectId,
        name,
        memo: "",
        status: "planned",
        order,
        createdAt: stamp,
        updatedAt: stamp,
      };
      nextFeatures = [...nextFeatures, related];
    }
  }

  const nextStatus: FeatureStatus = input.action === "pause" ? "paused" : "dropped";
  nextFeatures = nextFeatures.map((feature) =>
    feature.id === current.id ? { ...feature, status: nextStatus, updatedAt: stamp } : feature,
  );

  const summary: FeatureTaskSummary = { carried: 0, paused: 0, deleted: 0 };
  const nextIssues: RouteIssue[] = [];
  for (const issue of issues) {
    if (!openIds.has(issue.id)) {
      nextIssues.push({ ...issue });
      continue;
    }
    const choice = input.choices[issue.id] ?? "pause";
    if (choice === "carry") {
      if (input.action !== "replace" || !related) throw new Error("引き継ぎ先がありません");
      summary.carried += 1;
      nextIssues.push({ ...issue, featureId: related.id });
      continue;
    }
    if (choice === "delete") {
      summary.deleted += 1;
      continue;
    }
    summary.paused += 1;
    nextIssues.push({
      ...issue,
      status: "paused",
      pausedAt: stamp,
      pausedReason: reason || null,
      pausedFromStatus: issue.status,
    });
  }

  const log: ProjectFeatureLog = {
    id: newId(),
    projectId,
    type: logType,
    featureId: current.id,
    relatedFeatureId: related?.id ?? null,
    featureName: current.name,
    relatedFeatureName: related?.name ?? null,
    reason: reason || null,
    taskSummary: summary,
    createdAt: stamp,
  };

  return { features: sortFeatures(nextFeatures), issues: nextIssues, log };
}

export function restorePausedIssue(
  issue: RouteIssue,
  features: readonly ProjectFeature[],
  restoreFeature: boolean,
): { issue: RouteIssue; features: ProjectFeature[] } {
  if (issue.status !== "paused") throw new Error("保留中の課題ではありません");
  const back = issue.pausedFromStatus && issue.pausedFromStatus !== "paused" && issue.pausedFromStatus !== "done"
    ? issue.pausedFromStatus
    : "todo";
  const nextIssue: RouteIssue = {
    ...issue,
    status: back,
    pausedAt: null,
    pausedReason: null,
    pausedFromStatus: null,
  };
  if (!restoreFeature || !issue.featureId) return { issue: nextIssue, features: [...features] };
  const stamp = nowIso();
  return {
    issue: nextIssue,
    features: features.map((feature) =>
      feature.id === issue.featureId && feature.status === "dropped"
        ? { ...feature, status: "planned", updatedAt: stamp }
        : feature,
    ),
  };
}
