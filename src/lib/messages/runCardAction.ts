import { supabase } from "@/lib/supabase";
import type { CardAction } from "@/lib/messages/cardActions";

export async function runCardAction(
  messageId: string,
  action: CardAction,
): Promise<{ ok: true; metadata: Record<string, unknown> } | { ok: false; error: string }> {
  const { data } = (await supabase?.auth.getSession()) ?? { data: null };
  const token = data?.session?.access_token;
  if (!token) return { ok: false, error: "ログインが必要です" };
  try {
    const res = await fetch("/api/messages/card", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ messageId, action }),
    });
    const json = (await res.json().catch(() => ({}))) as { metadata?: Record<string, unknown>; error?: string };
    if (!res.ok || !json.metadata) return { ok: false, error: json.error || "保存できませんでした" };
    return { ok: true, metadata: json.metadata };
  } catch {
    return { ok: false, error: "通信に失敗しました" };
  }
}
