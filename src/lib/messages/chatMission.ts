import type { SupabaseClient } from "@supabase/supabase-js";
import type { TaskCardMetadata } from "@/lib/types/messages";
import { insertMission } from "@/lib/workspace/insertMission";
import { dateInputToIso } from "@/lib/workspace/issueWork";
import { isMissionSize } from "@/lib/workspace/missionSize";

/** チャットのミッションを、プロジェクトのミッションタブ（project_issues）に登録する。失敗したら null */
export async function addMissionToProject(
  client: SupabaseClient,
  mission: TaskCardMetadata,
): Promise<string | null> {
  if (!mission.project_id) return null;
  try {
    return await insertMission(client, {
      projectId: mission.project_id,
      phaseId: mission.phase_id ?? null,
      title: mission.title,
      description: mission.description,
      assigneeIds: (mission.assignees ?? []).map((a) => a.id),
      genre: mission.genre,
      size: isMissionSize(mission.size) ? mission.size : null,
      beginAt: dateInputToIso(mission.begin_at ?? ""),
      dueDate: dateInputToIso(mission.due_date ?? ""),
    });
  } catch (error) {
    console.error("addMissionToProject", error);
    return null;
  }
}

export async function removeProjectMission(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.from("project_issues").delete().eq("id", id);
  if (error) console.error("removeProjectMission", error);
}
