import type { SupabaseClient } from "@supabase/supabase-js";
import type { TaskCardMetadata } from "@/lib/types/messages";
import { dateInputToIso } from "@/lib/workspace/issueWork";
import { withAssigneeLabels } from "@/lib/workspace/issueAssignees";

/** チャットのタスクを、プロジェクトのタスク一覧（project_issues）に登録する */
export async function createProjectTask(
  client: SupabaseClient,
  projectId: string,
  task: TaskCardMetadata,
): Promise<{ ok: true; id: string } | { ok: false }> {
  const assigneeIds = (task.assignees ?? []).map((a) => a.id);
  const description = [task.description, ...(task.checklist ?? []).map((c) => `・${c.text}`)]
    .filter(Boolean)
    .join("\n");
  const { data, error } = await client
    .from("project_issues")
    .insert({
      project_id: projectId,
      title: task.title,
      description,
      status: "todo",
      priority: task.priority ?? "no_priority",
      assignee_id: assigneeIds[0] ?? null,
      labels: withAssigneeLabels([], assigneeIds),
      due_date: task.due_date ? (dateInputToIso(task.due_date) ?? task.due_date) : null,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("createProjectTask", error);
    return { ok: false };
  }
  return { ok: true, id: data.id as string };
}

export async function deleteProjectTask(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.from("project_issues").delete().eq("id", id);
  if (error) console.error("deleteProjectTask", error);
}
