import type { SupabaseClient } from "@supabase/supabase-js";
import {
  parseGoalJourneyStage,
  type GoalJourneyStage,
} from "@/lib/projects/goalJourneyRules";

export type GoalJourney = {
  projectId: string;
  bigGoal: string;
  stage: GoalJourneyStage;
};

export type GoalEndorsement = {
  userId: string;
  createdAt: string;
};

export type GoalSubgoal = {
  id: string;
  projectId: string;
  title: string;
  createdBy: string;
  sortOrder: number;
  leaderId: string | null;
};

export type GoalSubgoalMember = {
  projectId: string;
  subgoalId: string;
  userId: string;
  joinedAt: string;
};

export type GoalChallenge = {
  id: string;
  projectId: string;
  subgoalId: string;
  title: string;
  detail: string;
  assigneeId: string | null;
  createdBy: string;
  status: "open" | "done";
  mergedInto: string | null;
};

export type GoalChallengeNote = {
  challengeId: string;
  userId: string;
  note: string;
};

export type GoalJourneyBundle = {
  journey: GoalJourney | null;
  endorsements: GoalEndorsement[];
  subgoals: GoalSubgoal[];
  memberships: GoalSubgoalMember[];
  challenges: GoalChallenge[];
  notes: GoalChallengeNote[];
};

export function isMissingGoalJourneyTable(message: string | undefined): boolean {
  const text = (message ?? "").toLowerCase();
  return (
    text.includes("project_goal_") ||
    text.includes("project_subgoal") ||
    text.includes("does not exist") ||
    text.includes("42p01") ||
    text.includes("schema cache")
  );
}

function asStage(raw: unknown): GoalJourneyStage {
  return parseGoalJourneyStage(raw);
}

export async function loadGoalJourney(
  client: SupabaseClient,
  projectId: string,
): Promise<GoalJourneyBundle> {
  const [journeyRes, endorseRes, subgoalRes, memberRes, challengeRes] = await Promise.all([
    client.from("project_goal_journeys").select("project_id, big_goal, stage").eq("project_id", projectId).maybeSingle(),
    client.from("project_goal_endorsements").select("user_id, created_at").eq("project_id", projectId),
    client
      .from("project_subgoals")
      .select("id, project_id, title, created_by, sort_order, leader_id")
      .eq("project_id", projectId)
      .order("sort_order", { ascending: true }),
    client.from("project_subgoal_members").select("project_id, subgoal_id, user_id, joined_at").eq("project_id", projectId),
    client
      .from("project_goal_challenges")
      .select("id, project_id, subgoal_id, title, detail, assignee_id, created_by, status, merged_into")
      .eq("project_id", projectId)
      .order("created_at", { ascending: true }),
  ]);

  const firstError =
    journeyRes.error || endorseRes.error || subgoalRes.error || memberRes.error || challengeRes.error;
  if (firstError) throw new Error(firstError.message);

  const challengeIds = ((challengeRes.data ?? []) as { id: string }[]).map((row) => row.id);
  let notes: GoalChallengeNote[] = [];
  if (challengeIds.length > 0) {
    const notesRes = await client
      .from("project_goal_challenge_notes")
      .select("challenge_id, user_id, note")
      .in("challenge_id", challengeIds);
    if (notesRes.error) throw new Error(notesRes.error.message);
    notes = ((notesRes.data ?? []) as { challenge_id: string; user_id: string; note: string | null }[]).map(
      (row) => ({
        challengeId: row.challenge_id,
        userId: row.user_id,
        note: row.note ?? "",
      }),
    );
  }

  const journeyRow = journeyRes.data as { project_id: string; big_goal: string | null; stage: string } | null;

  return {
    journey: journeyRow
      ? {
          projectId: journeyRow.project_id,
          bigGoal: (journeyRow.big_goal ?? "").trim(),
          stage: asStage(journeyRow.stage),
        }
      : null,
    endorsements: ((endorseRes.data ?? []) as { user_id: string; created_at: string }[]).map((row) => ({
      userId: row.user_id,
      createdAt: row.created_at,
    })),
    subgoals: ((subgoalRes.data ?? []) as {
      id: string;
      project_id: string;
      title: string;
      created_by: string;
      sort_order: number;
      leader_id: string | null;
    }[]).map((row) => ({
      id: row.id,
      projectId: row.project_id,
      title: row.title,
      createdBy: row.created_by,
      sortOrder: row.sort_order,
      leaderId: row.leader_id,
    })),
    memberships: ((memberRes.data ?? []) as {
      project_id: string;
      subgoal_id: string;
      user_id: string;
      joined_at: string;
    }[]).map((row) => ({
      projectId: row.project_id,
      subgoalId: row.subgoal_id,
      userId: row.user_id,
      joinedAt: row.joined_at,
    })),
    challenges: ((challengeRes.data ?? []) as {
      id: string;
      project_id: string;
      subgoal_id: string;
      title: string;
      detail: string | null;
      assignee_id: string | null;
      created_by: string;
      status: string;
      merged_into: string | null;
    }[]).map((row) => ({
      id: row.id,
      projectId: row.project_id,
      subgoalId: row.subgoal_id,
      title: row.title,
      detail: row.detail ?? "",
      assigneeId: row.assignee_id,
      createdBy: row.created_by,
      status: row.status === "done" ? "done" : "open",
      mergedInto: row.merged_into,
    })),
    notes,
  };
}

export async function saveBigGoal(
  client: SupabaseClient,
  projectId: string,
  bigGoal: string,
  ownerId: string,
): Promise<void> {
  const title = bigGoal.trim();
  if (!title) throw new Error("大きな目標を書いてください");
  const { data: existing, error: readError } = await client
    .from("project_goal_journeys")
    .select("project_id")
    .eq("project_id", projectId)
    .maybeSingle();
  if (readError) throw new Error(readError.message);
  const { error } = existing
    ? await client
        .from("project_goal_journeys")
        .update({ big_goal: title, updated_at: new Date().toISOString() })
        .eq("project_id", projectId)
    : await client.from("project_goal_journeys").insert({
        project_id: projectId,
        big_goal: title,
        stage: "gather",
      });
  if (error) throw new Error(error.message);
  const { error: endorseError } = await client.from("project_goal_endorsements").upsert(
    { project_id: projectId, user_id: ownerId },
    { onConflict: "project_id,user_id" },
  );
  if (endorseError) throw new Error(endorseError.message);
}

export async function setGoalJourneyStage(
  client: SupabaseClient,
  projectId: string,
  stage: GoalJourneyStage,
): Promise<void> {
  const { error } = await client
    .from("project_goal_journeys")
    .update({ stage, updated_at: new Date().toISOString() })
    .eq("project_id", projectId);
  if (error) throw new Error(error.message);
}

export async function endorseBigGoal(client: SupabaseClient, projectId: string, userId: string): Promise<void> {
  const { error } = await client.from("project_goal_endorsements").upsert(
    { project_id: projectId, user_id: userId },
    { onConflict: "project_id,user_id" },
  );
  if (error) throw new Error(error.message);
}

export async function addSubgoal(
  client: SupabaseClient,
  input: { projectId: string; title: string; userId: string; sortOrder: number },
): Promise<void> {
  const title = input.title.trim();
  if (!title) throw new Error("細かな目標を書いてください");
  const { error } = await client.from("project_subgoals").insert({
    project_id: input.projectId,
    title,
    created_by: input.userId,
    sort_order: input.sortOrder,
  });
  if (error) throw new Error(error.message);
}

export async function removeSubgoal(client: SupabaseClient, subgoalId: string): Promise<void> {
  const { error } = await client.from("project_subgoals").delete().eq("id", subgoalId);
  if (error) throw new Error(error.message);
}

export async function joinSubgoalGroup(
  client: SupabaseClient,
  input: { projectId: string; subgoalId: string; userId: string },
): Promise<void> {
  const { error: leaveError } = await client
    .from("project_subgoal_members")
    .delete()
    .eq("project_id", input.projectId)
    .eq("user_id", input.userId);
  if (leaveError) throw new Error(leaveError.message);
  const { error } = await client.from("project_subgoal_members").insert({
    project_id: input.projectId,
    subgoal_id: input.subgoalId,
    user_id: input.userId,
  });
  if (error) throw new Error(error.message);
}

export async function setSubgoalLeader(
  client: SupabaseClient,
  subgoalId: string,
  leaderId: string,
): Promise<void> {
  const { error } = await client.from("project_subgoals").update({ leader_id: leaderId }).eq("id", subgoalId);
  if (error) throw new Error(error.message);
}

export async function addGoalChallenge(
  client: SupabaseClient,
  input: {
    projectId: string;
    subgoalId: string;
    title: string;
    detail?: string;
    userId: string;
    assigneeId?: string | null;
  },
): Promise<string> {
  const title = input.title.trim();
  if (!title) throw new Error("課題を書いてください");
  const { data, error } = await client
    .from("project_goal_challenges")
    .insert({
      project_id: input.projectId,
      subgoal_id: input.subgoalId,
      title,
      detail: (input.detail ?? "").trim(),
      created_by: input.userId,
      assignee_id: input.assigneeId ?? null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return (data as { id: string }).id;
}

export async function assignGoalChallenge(
  client: SupabaseClient,
  challengeId: string,
  assigneeId: string | null,
): Promise<void> {
  const { error } = await client
    .from("project_goal_challenges")
    .update({ assignee_id: assigneeId, updated_at: new Date().toISOString() })
    .eq("id", challengeId);
  if (error) throw new Error(error.message);
}

export async function setGoalChallengeStatus(
  client: SupabaseClient,
  challengeId: string,
  status: "open" | "done",
): Promise<void> {
  const { error } = await client
    .from("project_goal_challenges")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", challengeId);
  if (error) throw new Error(error.message);
}

export async function mergeGoalChallenge(
  client: SupabaseClient,
  input: { sourceId: string; targetId: string; userId: string; note: string },
): Promise<void> {
  const { error } = await client
    .from("project_goal_challenges")
    .update({ merged_into: input.targetId, updated_at: new Date().toISOString() })
    .eq("id", input.sourceId);
  if (error) throw new Error(error.message);
  const note = input.note.trim();
  if (!note) return;
  const { error: noteError } = await client.from("project_goal_challenge_notes").upsert(
    { challenge_id: input.targetId, user_id: input.userId, note },
    { onConflict: "challenge_id,user_id" },
  );
  if (noteError) throw new Error(noteError.message);
}

export async function noteGoalChallenge(
  client: SupabaseClient,
  input: { challengeId: string; userId: string; note: string },
): Promise<void> {
  const { error } = await client.from("project_goal_challenge_notes").upsert(
    {
      challenge_id: input.challengeId,
      user_id: input.userId,
      note: input.note.trim(),
    },
    { onConflict: "challenge_id,user_id" },
  );
  if (error) throw new Error(error.message);
}
