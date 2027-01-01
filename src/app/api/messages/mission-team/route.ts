import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAuthedUserId } from "@/lib/auth/getAuthedUserId";
import { missionTeamConversationId, missionTeamMembers } from "@/lib/messages/missionTeamId";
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

type TeamState = { exists: boolean; memberIds: string[]; canOpen: boolean; started: boolean };

/** チャットがあるか、この人が開けるか。読めなければ null */
async function readState({ admin, userId, conversationId }: Team): Promise<TeamState | null> {
  const [conversation, members, left] = await Promise.all([
    admin.from("conversations").select("id").eq("id", conversationId).maybeSingle(),
    admin.from("conversation_members").select("user_id").eq("conversation_id", conversationId),
    admin
      .from("conversation_member_events")
      .select("user_id")
      .eq("conversation_id", conversationId)
      .eq("event", "left"),
  ]);
  if (conversation.error || members.error || left.error) {
    console.error("mission-team state", conversation.error ?? members.error ?? left.error);
    return null;
  }
  const memberIds = members.data.map((m) => m.user_id as string);
  return {
    exists: Boolean(conversation.data),
    memberIds,
    // 自分で抜けた人は戻れる。作るときに選ばれなかった人は、招待されるまで入れない
    canOpen: memberIds.includes(userId) || left.data.some((m) => m.user_id === userId),
    // 会話だけできてメンバーを入れられなかったときは false。もう一度作る操作でやり直せる
    started: memberIds.length > 0 || left.data.length > 0,
  };
}

/** チームチャットがもうあるか、自分が開けるか */
export async function GET(req: NextRequest) {
  const team = await readTeam(req, req.nextUrl.searchParams.get("issueId"));
  if (team instanceof NextResponse) return team;
  const state = await readState(team);
  if (!state) return reply("チームを読み込めませんでした", 500);
  const exists = state.exists && state.started;
  return NextResponse.json({ exists, canOpen: exists && state.canOpen });
}

/** チームチャットを、送られてきた名前とメンバーで作る。もうあれば、その会話を返す */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as {
    issueId?: unknown;
    name?: unknown;
    memberIds?: unknown;
  } | null;
  const team = await readTeam(req, body?.issueId);
  if (team instanceof NextResponse) return team;
  const { admin, userId, conversationId } = team;

  let state = await readState(team);
  if (!state) return reply("チームを読み込めませんでした", 500);
  let toAdd: string[] = [];

  if (!state.exists || !state.started) {
    toAdd = missionTeamMembers(userId, team.peopleIds, body?.memberIds);
    if (toAdd.length < 2) return reply("自分のほかに1人以上選んでください", 400);
    const typed = typeof body?.name === "string" ? body.name.trim() : "";
    const name = [...(typed || team.title.trim())].slice(0, MAX_GROUP_NAME).join("") || "ミッションのチーム";
    const { error } = state.exists
      ? await admin.from("conversations").update({ name }).eq("id", conversationId)
      : await admin.from("conversations").insert({
          id: conversationId,
          type: "group",
          name,
          // 💬 は「絵文字なし」のあつかいで、画面では人のアイコンになる
          icon_emoji: "💬",
          created_by: userId,
        });
    if (error?.code === "23505") {
      // ほかの人が同時に作った。その人が選んだメンバーのほうを使う
      toAdd = [];
      state = await readState(team);
      if (!state) return reply("チームを読み込めませんでした", 500);
    } else if (error) {
      console.error("mission-team create", error);
      return reply("チームを作れませんでした", 500);
    }
  }

  if (toAdd.length === 0) {
    if (!state.canOpen) return reply("このチームにはまだ入っていません。チームの人に招待リンクを送ってもらってください", 403);
    if (!state.memberIds.includes(userId)) toAdd = [userId];
  }
  if (toAdd.length > 0) {
    const nobody = state.memberIds.length === 0;
    const { error } = await admin.from("conversation_members").upsert(
      toAdd.map((id) => ({
        conversation_id: conversationId,
        user_id: id,
        role: id === userId && nobody ? "admin" : "member",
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
