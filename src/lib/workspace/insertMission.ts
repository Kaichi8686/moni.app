import type { SupabaseClient } from "@supabase/supabase-js";
import { assigneeWriteFields, withAssigneeLabels } from "@/lib/workspace/issueAssignees";
import { simplifyIssueText } from "@/lib/workspace/issuePlainLanguage";
import { packWorkDescription, withBeginLabel, withGenreLabel, type IssueWork } from "@/lib/workspace/issueWork";
import { serializeIssueWorkFiles } from "@/lib/workspace/issueWorkFiles";
import { withMissionSizeLabel, type MissionSize } from "@/lib/workspace/missionSize";
import type { Issue, TaskGenre } from "@/lib/workspace/types";

export type NewMission = {
  projectId: string;
  phaseId?: string | null;
  title: string;
  description?: string;
  status?: Issue["status"];
  priority?: Issue["priority"];
  assigneeIds?: string[] | null;
  genre?: TaskGenre;
  size?: MissionSize | null;
  beginAt?: string | null;
  dueDate?: string | null;
  workFiles?: IssueWork["workFiles"];
  featureId?: string | null;
};

/** ミッション（project_issues）を1つ作る。ミッションタブとメッセージの両方がこれを使う */
export async function insertMission(client: SupabaseClient, input: NewMission): Promise<string | null> {
  const genre = input.genre ?? "think";
  const workFiles = serializeIssueWorkFiles(input.workFiles ?? []);
  const assignees = assigneeWriteFields(input.assigneeIds);
  const baseLabels = withMissionSizeLabel(
    withBeginLabel(withGenreLabel(input.phaseId ? ["roadmap"] : [], genre), input.beginAt ?? null),
    input.size,
  );
  const workspaceText = (input.description ?? "").trim();
  const workForPack: IssueWork = {
    genre,
    workspaceText,
    workspaceBoard: null,
    workFiles,
    attachments: [],
    submittedAt: null,
    pinnedAt: null,
  };
  // 列が無い環境でも復元できるよう、作成時ファイルは description にも二重保存する
  const packedDescription = workFiles.length > 0 ? packWorkDescription(workForPack) : workspaceText;

  let payload: Record<string, unknown> = {
    project_id: input.projectId,
    phase_id: input.phaseId ?? null,
    title: simplifyIssueText(input.title.trim()),
    description: packedDescription,
    status: input.status ?? "todo",
    priority: input.priority ?? "medium",
    assignee_id: assignees.assignee_id,
    assignee_ids: assignees.assignee_ids,
    due_date: input.dueDate ?? null,
    begin_at: input.beginAt ?? null,
    labels: withAssigneeLabels(baseLabels, assignees.assignee_ids),
    genre,
    workspace_text: workspaceText,
    work_files_json: workFiles,
    attachment_urls: [],
    feature_id: input.featureId ?? null,
  };

  const insert = async (row: Record<string, unknown>) => {
    const { data, error } = await client.from("project_issues").insert(row).select("id").maybeSingle();
    return { id: (data?.id as string | undefined) ?? null, error };
  };

  let result = await insert(payload);
  if (result.error && /assignee_ids|schema cache|42703/i.test(result.error.message)) {
    payload = { ...payload };
    delete payload.assignee_ids;
    result = await insert(payload);
  }
  if (result.error && /work_files_json|schema cache|42703/i.test(result.error.message)) {
    payload = { ...payload, description: packedDescription };
    delete payload.work_files_json;
    result = await insert(payload);
  }
  if (result.error && /feature_id|schema cache|42703/i.test(result.error.message)) {
    payload = { ...payload };
    delete payload.feature_id;
    result = await insert(payload);
  }
  if (result.error && /genre|workspace_text|attachment_urls|begin_at|schema cache|42703/i.test(result.error.message)) {
    // 任意列だけ外す。作成時ファイルは work_files_json か packed description で残す
    payload = { ...payload };
    delete payload.genre;
    delete payload.workspace_text;
    delete payload.attachment_urls;
    delete payload.begin_at;
    delete payload.assignee_ids;
    if (!payload.work_files_json) payload.description = packedDescription;
    result = await insert(payload);
  }
  if (result.error) throw new Error(result.error.message);
  return result.id;
}
