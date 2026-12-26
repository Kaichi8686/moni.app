import type { SupabaseClient } from "@supabase/supabase-js";
import { profileToSender } from "@/lib/messages/mappers";

export type MemberEvent = {
  id: number;
  /** 退会などでプロフィールが無いときは null */
  name: string | null;
  event: "joined" | "left";
  createdAt: string;
};

/** 会話の参加・退出の履歴（新しい順・最大200件）。読み込めないときは null */
export async function fetchMemberEvents(
  client: SupabaseClient,
  conversationId: string,
): Promise<MemberEvent[] | null> {
  const { data, error } = await client
    .from("conversation_member_events")
    .select("id, user_id, event, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(200);
  if (error) {
    console.warn("fetchMemberEvents", error);
    return null;
  }
  if (!data.length) return [];

  const ids = [...new Set(data.map((r) => r.user_id as string))];
  const { data: profiles } = await client
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in("id", ids);
  const names = new Map((profiles ?? []).map((p) => [p.id as string, profileToSender(p).displayName]));

  return data.map((r) => ({
    id: r.id as number,
    name: names.get(r.user_id as string) ?? null,
    event: r.event as MemberEvent["event"],
    createdAt: r.created_at as string,
  }));
}
