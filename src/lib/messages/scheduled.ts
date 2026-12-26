import type { SupabaseClient } from "@supabase/supabase-js";

/** 予約時刻がまだ来ていないメッセージを除く PostgREST の or 条件 */
export function deliveredFilter(now = new Date()): string {
  return `scheduled_at.is.null,scheduled_at.lte.${now.toISOString()}`;
}

export type ScheduledMessage = { id: string; content: string; scheduledAt: string };

/** 取り消した予約の送信時刻。deliveredFilter に永久にかからないので、相手には何も表示されない */
const NEVER = "9999-12-31T00:00:00.000Z";

export async function fetchScheduledMessages(
  client: SupabaseClient,
  conversationId: string,
  userId: string,
): Promise<ScheduledMessage[]> {
  const { data, error } = await client
    .from("messages")
    .select("id, content, scheduled_at")
    .eq("conversation_id", conversationId)
    .eq("sender_id", userId)
    .eq("is_deleted", false)
    .gt("scheduled_at", new Date().toISOString())
    .order("scheduled_at", { ascending: true });
  if (error) {
    console.error("fetchScheduledMessages", error);
    return [];
  }
  return (data ?? []).map((row) => ({
    id: row.id as string,
    content: (row.content as string | null) ?? "",
    scheduledAt: row.scheduled_at as string,
  }));
}

/** created_at も予約時刻にそろえ、届いたときに会話の最後へ並ぶようにする */
export async function scheduleMessage(
  client: SupabaseClient,
  params: { conversationId: string; senderId: string; content: string; replyToId?: string; scheduledAt: string },
): Promise<boolean> {
  const { error } = await client.from("messages").insert({
    conversation_id: params.conversationId,
    sender_id: params.senderId,
    content: params.content,
    content_type: "text",
    metadata: { scheduled: true },
    reply_to_id: params.replyToId ?? null,
    scheduled_at: params.scheduledAt,
    created_at: params.scheduledAt,
  });
  if (error) console.error("scheduleMessage", error);
  return !error;
}

/** まだ送られていない自分の予約だけを更新する。送信後なら false */
async function updatePending(
  client: SupabaseClient,
  id: string,
  patch: Record<string, unknown>,
): Promise<boolean> {
  const { data, error } = await client
    .from("messages")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("is_deleted", false)
    .gt("scheduled_at", new Date().toISOString())
    .select("id");
  if (error) console.error("updatePending", error);
  return !error && (data?.length ?? 0) > 0;
}

export const rescheduleMessage = (client: SupabaseClient, id: string, content: string, scheduledAt: string) =>
  updatePending(client, id, { content, scheduled_at: scheduledAt, created_at: scheduledAt });

export const sendScheduledNow = (client: SupabaseClient, id: string) =>
  updatePending(client, id, {
    scheduled_at: null,
    created_at: new Date().toISOString(),
    metadata: { scheduled: true },
  });

export const cancelScheduled = (client: SupabaseClient, id: string) =>
  updatePending(client, id, { is_deleted: true, content: null, scheduled_at: NEVER });
