import type { SupabaseClient } from "@supabase/supabase-js";
import { deliveredFilter } from "@/lib/messages/scheduled";

export type UnreadConversation = {
  count: number;
  /** プロジェクトのグループなら、そのプロジェクト */
  projectId: string | null;
  /** 1対1なら、相手 */
  peerId: string | null;
};
export type UnreadMap = ReadonlyMap<string, UnreadConversation>;

/** 未読がある会話だけを返す。読み込めなければ例外（未読なしと区別する） */
export async function fetchUnread(client: SupabaseClient, userId: string): Promise<UnreadMap> {
  const { data: memberships, error } = await client
    .from("conversation_members")
    .select("conversation_id, last_read_at")
    .eq("user_id", userId);
  if (error) throw error;
  if (!memberships?.length) return new Map();

  const readMap = new Map(
    memberships.map((m) => [m.conversation_id as string, (m.last_read_at as string | null) ?? null]),
  );
  const convIds = [...readMap.keys()];
  const isNewer = (id: string, at: string | null) => {
    const lastRead = readMap.get(id);
    return Boolean(at) && (!lastRead || new Date(at!) > new Date(lastRead));
  };

  const [{ data: convs, error: convError }, { data: delivered }] = await Promise.all([
    client.from("conversations").select("id, type, project_id, last_message_at").in("id", convIds),
    // 予約送信は届いた瞬間に last_message_at が動かないので、別に拾う
    client
      .from("messages")
      .select("conversation_id, created_at")
      .in("conversation_id", convIds)
      .neq("sender_id", userId)
      .eq("is_deleted", false)
      .lte("scheduled_at", new Date().toISOString())
      .order("scheduled_at", { ascending: false })
      .limit(50),
  ]);
  if (convError) throw convError;

  // last_message_at を先に見て、読み終わった会話の件数は数えに行かない
  const candidates = new Set(
    (convs ?? []).filter((c) => isNewer(c.id as string, c.last_message_at as string | null)).map((c) => c.id as string),
  );
  for (const m of delivered ?? []) {
    if (isNewer(m.conversation_id as string, m.created_at as string)) candidates.add(m.conversation_id as string);
  }

  const counts = new Map<string, number>();
  const queue = [...candidates];
  await Promise.all(
    Array.from({ length: Math.min(6, queue.length) }, async () => {
      for (let id = queue.pop(); id; id = queue.pop()) {
        const { count, error: countError } = await client
          .from("messages")
          .select("id", { count: "exact", head: true })
          .eq("conversation_id", id)
          .gt("created_at", readMap.get(id) ?? "1970-01-01T00:00:00.000Z")
          .neq("sender_id", userId)
          .eq("is_deleted", false)
          .or(deliveredFilter());
        if (countError) throw countError;
        if (count) counts.set(id, count);
      }
    }),
  );
  if (counts.size === 0) return new Map();

  const unreadConvs = (convs ?? []).filter((c) => counts.has(c.id as string));
  const directIds = unreadConvs.filter((c) => c.type === "direct").map((c) => c.id as string);
  const { data: peers } = directIds.length
    ? await client
        .from("conversation_members")
        .select("conversation_id, user_id")
        .in("conversation_id", directIds)
        .neq("user_id", userId)
    : { data: [] };
  const peerByConv = new Map((peers ?? []).map((p) => [p.conversation_id as string, p.user_id as string]));

  return new Map(
    unreadConvs.map((c) => {
      const id = c.id as string;
      return [
        id,
        {
          count: counts.get(id) ?? 0,
          projectId: c.type === "project" ? ((c.project_id as string | null) ?? null) : null,
          peerId: peerByConv.get(id) ?? null,
        },
      ];
    }),
  );
}

/** 新メッセージ（conversations / messages）の未読合計 */
export async function fetchInboxUnreadCount(client: SupabaseClient, userId: string): Promise<number> {
  try {
    return [...(await fetchUnread(client, userId)).values()].reduce((sum, c) => sum + c.count, 0);
  } catch (error) {
    console.error("fetchInboxUnreadCount", error);
    return 0;
  }
}
