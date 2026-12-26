import type { SupabaseClient } from "@supabase/supabase-js";
import { deliveredFilter } from "@/lib/messages/scheduled";

/** 会話を既読にしたとき、タブバーの赤い点をすぐ見直すための合図 */
export const INBOX_READ_EVENT = "moni:inbox-read";

/** 新メッセージ（conversations / messages）の未読合計 */
export async function fetchInboxUnreadCount(
  client: SupabaseClient,
  userId: string,
): Promise<number> {
  const { data: memberships, error } = await client
    .from("conversation_members")
    .select("conversation_id, last_read_at")
    .eq("user_id", userId);

  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") return 0;
    console.error("fetchInboxUnreadCount", error);
    return 0;
  }
  if (!memberships?.length) return 0;

  const readMap = new Map(
    memberships.map((m) => [m.conversation_id as string, (m.last_read_at as string | null) ?? null]),
  );
  const convIds = [...readMap.keys()];

  // Prefer last_message_at so we skip count queries for already-read threads.
  const { data: convs } = await client
    .from("conversations")
    .select("id, last_message_at")
    .in("id", convIds);

  const candidates = (convs ?? [])
    .filter((c) => {
      const lastAt = c.last_message_at as string | null;
      if (!lastAt) return false;
      const lastRead = readMap.get(c.id as string);
      if (!lastRead) return true;
      return new Date(lastAt).getTime() > new Date(lastRead).getTime();
    })
    .map((c) => c.id as string);

  // 予約送信は届いた瞬間に last_message_at が動かないので、別に拾う
  const { data: delivered } = await client
    .from("messages")
    .select("conversation_id, created_at")
    .in("conversation_id", convIds)
    .neq("sender_id", userId)
    .eq("is_deleted", false)
    .lte("scheduled_at", new Date().toISOString())
    .order("scheduled_at", { ascending: false })
    .limit(50);
  for (const m of delivered ?? []) {
    const cid = m.conversation_id as string;
    const lastRead = readMap.get(cid);
    const unread = !lastRead || new Date(m.created_at as string) > new Date(lastRead);
    if (unread && !candidates.includes(cid)) candidates.push(cid);
  }

  if (candidates.length === 0) return 0;

  let next = 0;
  const counts = new Array<number>(candidates.length).fill(0);
  const workers = Array.from({ length: Math.min(6, candidates.length) }, async () => {
    while (next < candidates.length) {
      const idx = next;
      next += 1;
      const cid = candidates[idx]!;
      const lastRead = readMap.get(cid) ?? "1970-01-01T00:00:00.000Z";
      const { count, error: countErr } = await client
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", cid)
        .gt("created_at", lastRead)
        .neq("sender_id", userId)
        .eq("is_deleted", false)
        .or(deliveredFilter());
      counts[idx] = countErr ? 0 : (count ?? 0);
    }
  });
  await Promise.all(workers);

  return counts.reduce((sum, n) => sum + n, 0);
}
