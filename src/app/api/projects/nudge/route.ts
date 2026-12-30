import { NextResponse, type NextRequest } from "next/server";
import { getAuthedUserId } from "@/lib/auth/getAuthedUserId";
import { resolveActivityDisplayName } from "@/lib/projects/projectActivity";
import { todayKeyJapan } from "@/lib/projects/teamActivityStreak";
import { sendPushToUser } from "@/lib/push/serverPush";
import { describeSupabaseAdminConfig, getSupabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * まだ今日進めていない仲間に声をかける（アプリ内のお知らせ＋プッシュ）。
 * しつこくならないよう、1人が1つのプロジェクトで受け取るのは1日1回まで。
 */
export async function POST(req: NextRequest) {
  const auth = await getAuthedUserId(req);
  if (!auth.ok) return NextResponse.json({ error: auth.message }, { status: auth.status });
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ error: describeSupabaseAdminConfig() }, { status: 503 });

  const body = (await req.json().catch(() => null)) as { projectId?: unknown; memberId?: unknown } | null;
  const projectId = typeof body?.projectId === "string" ? body.projectId : "";
  const memberId = typeof body?.memberId === "string" ? body.memberId : "";
  if (!UUID_RE.test(projectId) || !UUID_RE.test(memberId) || memberId === auth.userId) {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }

  const [{ data: project }, { data: members }] = await Promise.all([
    admin.from("projects").select("name,owner_id").eq("id", projectId).maybeSingle(),
    admin.from("project_members").select("user_id").eq("project_id", projectId).in("user_id", [auth.userId, memberId]),
  ]);
  const belongs = (id: string) => project?.owner_id === id || (members ?? []).some((m) => m.user_id === id);
  if (!project || !belongs(auth.userId) || !belongs(memberId)) {
    return NextResponse.json({ error: "プロジェクトのメンバーだけが使えます" }, { status: 403 });
  }

  const { data: sent, error: sentError } = await admin
    .from("project_notifications")
    .select("id")
    .eq("user_id", memberId)
    .eq("project_id", projectId)
    .eq("type", "member_nudge")
    .gte("created_at", `${todayKeyJapan()}T00:00:00+09:00`)
    .limit(1);
  if (sentError) return NextResponse.json({ error: "送れませんでした" }, { status: 500 });
  if (sent && sent.length > 0) return NextResponse.json({ ok: true, already: true });

  const name = await resolveActivityDisplayName(admin, auth.userId);
  const text = `${name}さんが待っています。今日、ひとつだけ進めてみませんか？`;
  const { error } = await admin
    .from("project_notifications")
    .insert({ user_id: memberId, project_id: projectId, type: "member_nudge", body: text });
  if (error) return NextResponse.json({ error: "送れませんでした" }, { status: 500 });

  const { data: prefs } = await admin.from("profiles").select("notify_push").eq("id", memberId).maybeSingle();
  if (prefs?.notify_push) {
    await sendPushToUser(memberId, {
      title: (project.name as string | null)?.trim() || "プロジェクト",
      body: text,
      url: `/projects/${projectId}/overview`,
    });
  }
  return NextResponse.json({ ok: true });
}
