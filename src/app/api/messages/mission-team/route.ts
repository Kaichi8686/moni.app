import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAuthedUserId } from "@/lib/auth/getAuthedUserId";
import { missionTeamConversationId, missionTeamToAdd } from "@/lib/messages/missionTeamId";
import { describeSupabaseAdminConfig, getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { issueAssigneeIds } from "@/lib/workspace/issueAssignees";
import { mapIssueRow, type IssueRowDb } from "@/lib/workspace/mapRows";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_GROUP_NAME = 40;

const reply = (error: string, status: number) => NextResponse.json({ error }, { status });

type Team = { admin: SupabaseClient; userId: string; title: string; peopleIds: string[]; conversationId: string };

/** ログイン中の人がミッションの「やる人」なら、チームの情報を返す。だめなら返事を返す */
async function readTeam(req: NextRequest, issueId: unknown): Promise<Team | NextResponse> {
  const auth = await getAuthedUserId(req);
  if (!auth.ok) return reply(auth.message, auth.status);
  const admin = getSupabaseAdmin();
  if (!admin) return reply(describeSupabaseAdminConfig(), 503);
  if (typeof issueId !== "string" || !UUID_RE.test(issueId)) return reply("不正なリクエストです", 400);

  const { data: row, error } = await admin.from("project_issues").select("*").eq("id", issueId).maybeSingle();
  if (error) return reply("ミッションを読み込めませんでした", 500);
  if (!row) return reply("ミッションが見つかりません", 404);
  const issue = mapIssueRow(row as IssueRowDb);

  // やる人の一覧には、プロジェクトを抜けた人が残っていることがあるので、今のメンバーだけにしぼる
  const [project, members] = await Promise.all([
    admin.from("projects").select("owner_id").eq("id", issue.projectId).maybeSingle(),
    admin.from("project_members").select("user_id").eq("project_id", issue.projectId),
  ]);
  if (project.error || members.error) return reply("メンバーを読み込めませんでした", 500);
  const memberIds = new Set([project.data?.owner_id, ...members.data.map((m) => m.user_id)]);
  const peopleIds = issueAssigneeIds(issue).filter((id) => memberIds.has(id));
  if (!peopleIds.includes(auth.userId)) return reply("このミッションをやる人だけが使えます", 403);

  return {
    admin,
    userId: auth.userId,
    title: issue.title,
    peopleIds,
    conversationId: missionTeamConversationId(issue.id),
  };
}

/** チームチャットがもうあるか */
export async function GET(req: NextRequest) {
  const team = await readTeam(req, req.nextUrl.searchParams.get("issueId"));
  if (team instanceof NextResponse) return team;
  const { data, error } = await team.admin
    .from("conversations")
    .select("id")
    .eq("id", team.conversationId)
    .maybeSingle();
  if (error) return reply("チームを読み込めませんでした", 500);
  return NextResponse.json({ exists: Boolean(data) });
}

/** チームチャットを作る。もうあれば、あとからやる人になった人を足して、その会話を返す */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { issueId?: unknown } | null;
  const team = await readTeam(req, body?.issueId);
  if (team instanceof NextResponse) return team;
  const { admin, userId, peopleIds, conversationId } = team;

  const { data: existing, error: readError } = await admin
    .from("conversations")
    .select("id")
    .eq("id", conversationId)
    .maybeSingle();
  if (readError) return reply("チームを読み込めませんでした", 500);

  if (!existing) {
    if (peopleIds.length < 2) return reply("やる人が2人以上になると、チームを作れます", 400);
    const { error } = await admin.from("conversations").insert({
      id: conversationId,
      type: "group",
      name: [...team.title.trim()].slice(0, MAX_GROUP_NAME).join("") || "ミッションのチーム",
      icon_emoji: "🎯",
      created_by: userId,
    });
    // 23505: ほかの人が同時に作った。そのまま同じチャットに入る
    if (error && error.code !== "23505") {
      console.error("mission-team create", error);
      return reply("チームを作れませんでした", 500);
    }
  }

  const [current, left] = await Promise.all([
    admin.from("conversation_members").select("user_id, role").eq("conversation_id", conversationId),
    admin
      .from("conversation_member_events")
      .select("user_id")
      .eq("conversation_id", conversationId)
      .eq("event", "left")
      .in("user_id", peopleIds),
  ]);
  if (current.error) return reply("チームを読み込めませんでした", 500);
  // 履歴が読めなくてもチャットは使えるようにする
  if (left.error) console.warn("mission-team events", left.error);

  const hasAdmin = current.data.some((m) => m.role === "admin");
  const toAdd = missionTeamToAdd({
    callerId: userId,
    peopleIds,
    currentIds: current.data.map((m) => m.user_id as string),
    leftIds: (left.data ?? []).map((m) => m.user_id as string),
  });
  if (toAdd.length > 0) {
    const { error } = await admin.from("conversation_members").upsert(
      toAdd.map((id) => ({
        conversation_id: conversationId,
        user_id: id,
        role: id === userId && !hasAdmin ? "admin" : "member",
      })),
      { onConflict: "conversation_id,user_id", ignoreDuplicates: true },
    );
    if (error) {
      console.error("mission-team members", error);
      return reply("メンバーを追加できませんでした", 500);
    }
  }

  return NextResponse.json({ conversationId });
}
