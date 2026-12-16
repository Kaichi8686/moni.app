import type { SupabaseClient } from "@supabase/supabase-js";

export type ProjectNotificationType =
  | "join_request_received"
  | "join_request_accepted"
  | "join_request_rejected"
  | "project_invited"
  | "project_invite"
  | "project_invite_accepted"
  | "project_invite_declined"
  | "project_invite_resolved"
  | "vote_started"
  | "vote_ended"
  | "member_added"
  | "recruitment_applied"
  | "issue_submitted"
  | "roadmap_achieved";

/** 自分宛の結果・招待だけ。他人の行動やワークスペース通知はホームのお知らせに出さない */
const SELF_PROJECT_NOTIFICATION_TYPES = new Set<string>([
  "project_invite",
  "project_invite_resolved",
  "project_invited",
  "join_request_accepted",
  "join_request_rejected",
]);

export function isSelfProjectNotification(type: string): boolean {
  return SELF_PROJECT_NOTIFICATION_TYPES.has(type);
}

export async function markProjectNotificationsRead(
  client: SupabaseClient,
  notificationIds: string[],
): Promise<void> {
  if (notificationIds.length === 0) return;
  const { error } = await client
    .from("project_notifications")
    .update({ read_at: new Date().toISOString() })
    .in("id", notificationIds)
    .is("read_at", null);
  if (error && error.code !== "42P01" && error.code !== "PGRST205") {
    throw error;
  }
}
