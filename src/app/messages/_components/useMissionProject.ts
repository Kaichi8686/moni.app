"use client";

import { useEffect, useState } from "react";
import { parseCoachingContext } from "@/lib/projects/coachingContext";
import type { ProjectMemberRow } from "@/lib/projects/types";
import { isPhaseCompleted } from "@/lib/roadmap/nearHorizon";
import { buildStepJourney } from "@/lib/roadmap/stepJourney";
import { supabase } from "@/lib/supabase";
import { buildMembers, nestPhasesWithIssues, type PhaseRowDb, type ProfileLite } from "@/lib/workspace/mapRows";
import type { CustomTaskGenreDef } from "@/lib/workspace/types";

export type MissionProject = {
  id: string;
  members: Array<{ id: string; name: string }>;
  /** まだ達成していないステップ。道に並ぶ順 */
  steps: Array<{ id: string; title: string }>;
  currentStepId: string | null;
  customGenres: CustomTaskGenreDef[];
};

/** ミッションを入れる先のプロジェクト。読み込み中は null */
export function useMissionProject(projectId: string): MissionProject | null {
  const [project, setProject] = useState<MissionProject | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client || !projectId) return;
    let cancelled = false;
    void (async () => {
      const [{ data: row }, { data: memberRows }, { data: phaseRows }] = await Promise.all([
        client.from("projects").select("owner_id, coaching_context").eq("id", projectId).maybeSingle(),
        client.from("project_members").select("project_id, user_id, role").eq("project_id", projectId),
        client.from("project_phases").select("*").eq("project_id", projectId).order("order", { ascending: true }),
      ]);
      const ownerId = (row?.owner_id as string | undefined) ?? "";
      const rows = (memberRows ?? []) as ProjectMemberRow[];
      if (ownerId && !rows.some((m) => m.user_id === ownerId)) {
        rows.unshift({ project_id: projectId, user_id: ownerId, role: "owner", joined_at: "" });
      }
      const { data: profiles } = await client
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", rows.map((m) => m.user_id));
      if (cancelled) return;
      const byId = Object.fromEntries(((profiles ?? []) as ProfileLite[]).map((p) => [p.id, p]));
      const context = parseCoachingContext(row?.coaching_context);
      const journey = buildStepJourney(
        nestPhasesWithIssues((phaseRows ?? []) as PhaseRowDb[], []),
        context.roadmapWaypointIds,
        context.waypointReachedSteps,
        context.stepsAfterWaypoint,
      );
      setProject({
        id: projectId,
        members: buildMembers(rows, byId, ownerId).map(({ id, name }) => ({ id, name })),
        steps: journey.nodes
          .filter((node) => !isPhaseCompleted(node.phase.status))
          .map(({ phase }) => ({ id: phase.id, title: phase.title })),
        currentStepId: journey.currentStepId,
        customGenres: context.customTaskGenres ?? [],
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  // 選び直した直後は、前のプロジェクトの内容を見せない
  return project?.id === projectId ? project : null;
}
