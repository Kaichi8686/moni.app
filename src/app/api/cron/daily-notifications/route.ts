import { NextResponse } from "next/server";
import { verifyCronRequest } from "@/lib/auth/verifyCronSecret";
import { loadLiveStreaks } from "@/lib/gamification/loadMomentum";
import { sendPushToUser } from "@/lib/push/serverPush";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

/** Vercel Cron: 毎朝8時 JST 想定 — Authorization: Bearer CRON_SECRET */
export async function GET(req: Request) {
  const auth = verifyCronRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized", hint: auth.reason }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: "DB unavailable" }, { status: 503 });

  const today = new Date().toISOString().slice(0, 10);
  const { data: profiles } = await admin
    .from("profiles")
    .select("id,today_action_json,notify_push")
    .eq("notify_push", true)
    .not("today_action_json", "is", null)
    .limit(500);

  let sentTotal = 0;
  const notified = new Set<string>();
  for (const p of profiles ?? []) {
    const raw = p.today_action_json as { date?: string; action?: string } | null;
    if (raw?.date !== today || !raw.action) continue;
    const r = await sendPushToUser(p.id as string, {
      title: "今日の1アクション",
      body: raw.action,
      url: "/idea?tab=qna&view=board",
    });
    sentTotal += r.sent;
    notified.add(p.id as string);
  }

  // 続いている人に、今日の分を思い出してもらう（1日1通まで）
  const streaks = await loadLiveStreaks(admin);
  const { data: optedIn } =
    streaks.size > 0
      ? await admin.from("profiles").select("id").eq("notify_push", true).in("id", [...streaks.keys()])
      : { data: [] };
  for (const p of optedIn ?? []) {
    const id = p.id as string;
    if (notified.has(id)) continue;
    const r = await sendPushToUser(id, {
      title: `${streaks.get(id)}日連続で進めています`,
      body: "今日もひとつ進めて、記録をつなごう。",
      url: "/projects",
    });
    sentTotal += r.sent;
  }

  return NextResponse.json({ ok: true, sentTotal, users: profiles?.length ?? 0 });
}
