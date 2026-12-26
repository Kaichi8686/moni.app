import type { SupabaseClient } from "@supabase/supabase-js";
import {
  clipFeatureMemo,
  clipFeatureName,
  clipFeatureReason,
  FEATURE_ACTIVE_LIMIT,
  featureLinesFromOverview,
  mapFeatureLogRow,
  mapFeatureRow,
  type FeatureLogRowDb,
  type FeatureRowDb,
  type FeatureStatus,
  type IssueChoice,
  type ProjectFeature,
  type ProjectFeatureLog,
} from "@/lib/projects/projectFeatures";

function missingRelation(message: string): boolean {
  return /project_features|project_feature_logs|schema cache|42P01|42703/i.test(message);
}

export async function loadProjectFeatures(
  client: SupabaseClient,
  projectId: string,
): Promise<{ features: ProjectFeature[]; logs: ProjectFeatureLog[]; available: boolean }> {
  const featuresRes = await client
    .from("project_features")
    .select("id,project_id,name,memo,status,order,created_at,updated_at")
    .eq("project_id", projectId)
    .order("order", { ascending: true });
  if (featuresRes.error) {
    if (missingRelation(featuresRes.error.message)) return { features: [], logs: [], available: false };
    throw new Error(featuresRes.error.message);
  }
  const logsRes = await client
    .from("project_feature_logs")
    .select(
      "id,project_id,type,feature_id,related_feature_id,feature_name,related_feature_name,reason,task_carried,task_paused,task_deleted,created_at",
    )
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (logsRes.error && !missingRelation(logsRes.error.message)) throw new Error(logsRes.error.message);
  return {
    available: true,
    features: ((featuresRes.data ?? []) as FeatureRowDb[]).map(mapFeatureRow).filter((row): row is ProjectFeature => Boolean(row)),
    logs: ((logsRes.data ?? []) as FeatureLogRowDb[])
      .map(mapFeatureLogRow)
      .filter((row): row is ProjectFeatureLog => Boolean(row)),
  };
}

export async function migrateOverviewFeatures(
  client: SupabaseClient,
  projectId: string,
  overviewFeaturesText: string,
  alreadyMigrated: boolean,
): Promise<void> {
  if (alreadyMigrated) return;
  const existing = await loadProjectFeatures(client, projectId);
  if (!existing.available || existing.features.length > 0) return;
  const lines = featureLinesFromOverview(overviewFeaturesText);
  const rpc = await client.rpc("ensure_project_features_from_overview", {
    p_project_id: projectId,
    p_text: lines.join("\n"),
  });
  if (!rpc.error) return;
  if (!/ensure_project_features_from_overview|schema cache|42883/i.test(rpc.error.message)) {
    throw new Error(rpc.error.message);
  }
  if (lines.length === 0) return;
  const again = await loadProjectFeatures(client, projectId);
  if (again.features.length > 0) return;
  const stamp = new Date().toISOString();
  const { error } = await client.from("project_features").insert(
    lines.map((name, order) => ({
      project_id: projectId,
      name,
      memo: "",
      status: "planned",
      order,
      created_at: stamp,
      updated_at: stamp,
    })),
  );
  if (error) throw new Error(error.message);
}

export async function insertProjectFeature(
  client: SupabaseClient,
  input: { projectId: string; name: string; memo?: string; order: number },
): Promise<void> {
  const name = clipFeatureName(input.name);
  if (!name) throw new Error("機能の名前を入れてください");
  const stamp = new Date().toISOString();
  const { data, error } = await client
    .from("project_features")
    .insert({
      project_id: input.projectId,
      name,
      memo: clipFeatureMemo(input.memo ?? ""),
      status: "planned",
      order: input.order,
      created_at: stamp,
      updated_at: stamp,
    })
    .select("id")
    .maybeSingle();
  if (error) throw new Error(error.message);
  const { error: logError } = await client.from("project_feature_logs").insert({
    project_id: input.projectId,
    type: "added",
    feature_id: data?.id ?? null,
    feature_name: name,
    task_carried: 0,
    task_paused: 0,
    task_deleted: 0,
  });
  if (logError) throw new Error(logError.message);
}

export async function updateProjectFeature(
  client: SupabaseClient,
  feature: ProjectFeature,
  patch: { name?: string; memo?: string; status?: FeatureStatus; order?: number },
): Promise<void> {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) {
    const name = clipFeatureName(patch.name);
    if (!name) throw new Error("機能の名前を入れてください");
    row.name = name;
  }
  if (patch.memo !== undefined) row.memo = clipFeatureMemo(patch.memo);
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.order !== undefined) row.order = patch.order;
  const { error } = await client.from("project_features").update(row).eq("id", feature.id).eq("project_id", feature.projectId);
  if (error) throw new Error(error.message);

  if (patch.name !== undefined && clipFeatureName(patch.name) !== feature.name) {
    const { error: logError } = await client.from("project_feature_logs").insert({
      project_id: feature.projectId,
      type: "renamed",
      feature_id: feature.id,
      related_feature_id: feature.id,
      feature_name: feature.name,
      related_feature_name: clipFeatureName(patch.name),
      task_carried: 0,
      task_paused: 0,
      task_deleted: 0,
    });
    if (logError) throw new Error(logError.message);
  } else if (patch.status !== undefined && patch.status !== feature.status) {
    const { error: logError } = await client.from("project_feature_logs").insert({
      project_id: feature.projectId,
      type: patch.status === "paused" ? "paused" : patch.status === "dropped" ? "dropped" : "status",
      feature_id: feature.id,
      feature_name: feature.name,
      related_feature_name: patch.status,
      task_carried: 0,
      task_paused: 0,
      task_deleted: 0,
    });
    if (logError) throw new Error(logError.message);
  }
}

export async function reorderProjectFeatures(
  client: SupabaseClient,
  projectId: string,
  orderedIds: string[],
): Promise<void> {
  const stamp = new Date().toISOString();
  for (let index = 0; index < orderedIds.length; index += 1) {
    const { error } = await client
      .from("project_features")
      .update({ order: index, updated_at: stamp })
      .eq("id", orderedIds[index])
      .eq("project_id", projectId);
    if (error) throw new Error(error.message);
  }
}

export async function applyFeatureRouteChangeRemote(
  client: SupabaseClient,
  input: {
    projectId: string;
    featureId: string;
    action: "pause" | "drop" | "replace";
    reason: string;
    newName?: string;
    existingFeatureId?: string | null;
    choices: Record<string, IssueChoice>;
  },
): Promise<void> {
  const { error } = await client.rpc("apply_feature_route_change", {
    p_project_id: input.projectId,
    p_feature_id: input.featureId,
    p_action: input.action,
    p_reason: clipFeatureReason(input.reason),
    p_new_name: input.newName ?? "",
    p_existing_feature_id: input.existingFeatureId || null,
    p_choices: input.choices,
  });
  if (error) throw new Error(error.message);
}

export async function restorePausedIssueRemote(
  client: SupabaseClient,
  projectId: string,
  issueId: string,
  restoreFeature: boolean,
): Promise<void> {
  const { error } = await client.rpc("restore_paused_issue", {
    p_project_id: projectId,
    p_issue_id: issueId,
    p_restore_feature: restoreFeature,
  });
  if (error) throw new Error(error.message);
}

export { FEATURE_ACTIVE_LIMIT };
