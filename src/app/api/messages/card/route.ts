import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAuthedUserId } from "@/lib/auth/getAuthedUserId";
import { applyCardAction, type CardAction } from "@/lib/messages/cardActions";
import { joinProject } from "@/lib/projects/joinProject";
import { describeSupabaseAdminConfig, getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { assigneeWriteFields, withAssigneeLabels } from "@/lib/workspace/issueAssignees";

export const runtime = "nodejs";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const reply = (error: string, status: number) => NextResponse.json({ error }, { status });

function parseAction(raw: unknown): CardAction | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  switch (a.type) {
    case "collab_respond":
      return a.status === "accepted" || a.status === "declined" ? { type: a.type, status: a.status } : null;
    case "task_check":
      return typeof a.itemId === "string" ? { type: a.type, itemId: a.itemId } : null;
    case "collab_withdraw":
    case "task_toggle":
    case "task_claim":
      return { type: a.type };
    default:
      return null;
  }
}

async function belongsToProject(admin: SupabaseClient, projectId: string, userId: string): Promise<boolean> {
  const [{ data: project }, { data: member }] = await Promise.all([
    admin.from("projects").select("owner_id").eq("id", projectId).maybeSingle(),
    admin.from("project_members").select("user_id").eq("project_id", projectId).eq("user_id", userId).maybeSingle(),
  ]);
  return project?.owner_id === userId || Boolean(member);
}

/**
 * コラボ依頼の返事やタスクの完了など、カードの操作を保存する。
 * messages の RLS は送信者しか更新を許さないため、受け取った人の操作はここで検証して書く。
 */
export async function POST(req: NextRequest) {
  const auth = await getAuthedUserId(req);
  if (!auth.ok) return reply(auth.message, auth.status);
  const admin = getSupabaseAdmin();
  if (!admin) return reply(describeSupabaseAdminConfig(), 503);

  const body = (await req.json().catch(() => null)) as { messageId?: unknown; action?: unknown } | null;
  const messageId = typeof body?.messageId === "string" ? body.messageId : "";
  const action = parseAction(body?.action);
  if (!UUID_RE.test(messageId) || !action) return reply("不正なリクエストです", 400);

  const { data: profile } = await admin
    .from("profiles")
    .select("display_name")
    .eq("id", auth.userId)
    .maybeSingle();
  const userName = (profile?.display_name as string | null | undefined)?.trim() || "ユーザー";

  // 同時に操作されても上書きし合わないよう、読んだ時点から変わっていたらやり直す
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: message } = await admin
      .from("messages")
      .select("id, conversation_id, sender_id, content_type, metadata, updated_at, is_deleted")
      .eq("id", messageId)
      .maybeSingle();
    if (!message || message.is_deleted) return reply("メッセージが見つかりません", 404);

    const [{ data: membership }, { data: conversation }] = await Promise.all([
      admin
        .from("conversation_members")
        .select("user_id")
        .eq("conversation_id", message.conversation_id)
        .eq("user_id", auth.userId)
        .maybeSingle(),
      admin.from("conversations").select("type").eq("id", message.conversation_id).maybeSingle(),
    ]);
    if (!membership) return reply("メッセージが見つかりません", 404);

    const metadata = (message.metadata ?? {}) as Record<string, unknown>;
    const linkedId =
      message.content_type === "task_card" && typeof metadata.task_id === "string" && UUID_RE.test(metadata.task_id)
        ? metadata.task_id
        : null;
    const { data: issue } = linkedId
      ? await admin.from("project_issues").select("id, project_id, status, labels").eq("id", linkedId).maybeSingle()
      : { data: null };
    if (issue) {
      // metadata は送信者が書いた値。登録先の課題を触ってよいかは本人の所属で確かめる
      if (!(await belongsToProject(admin, issue.project_id as string, auth.userId))) {
        return reply("プロジェクトのメンバーだけが操作できます", 403);
      }
      metadata.status = issue.status === "done" ? "done" : "created";
    }

    const senderId = message.sender_id as string;
    const result = applyCardAction(message.content_type as string, metadata, action, {
      userId: auth.userId,
      userName,
      senderId,
      isDirect: conversation?.type === "direct",
    });
    if (!result.ok) return reply(result.error, 409);

    if (action.type === "collab_respond" && action.status === "accepted" && metadata.project_id) {
      const projectId = String(metadata.project_id);
      // 送信者が招待できないプロジェクトを metadata に書いても参加できないようにする
      if (!UUID_RE.test(projectId) || !(await belongsToProject(admin, projectId, senderId))) {
        return reply("このプロジェクトには参加できません", 403);
      }
      if (!(await belongsToProject(admin, projectId, auth.userId))) {
        const { data: project } = await admin.from("projects").select("name").eq("id", projectId).maybeSingle();
        const error = await joinProject(
          admin,
          projectId,
          auth.userId,
          (project?.name as string | undefined)?.trim() || "プロジェクト",
        );
        if (error) return reply(error, 500);
      }
    }

    const { data: saved, error } = await admin
      .from("messages")
      .update({ metadata: result.metadata, updated_at: new Date().toISOString() })
      .eq("id", messageId)
      .eq("updated_at", message.updated_at)
      .select("id");
    if (error) return reply("保存できませんでした", 500);
    if (saved?.length) {
      if (issue && (action.type === "task_toggle" || action.type === "task_claim")) {
        const assignees = assigneeWriteFields([auth.userId]);
        const patch =
          action.type === "task_toggle"
            ? { status: result.metadata.status === "done" ? "done" : "todo" }
            : {
                assignee_id: assignees.assignee_id,
                labels: withAssigneeLabels(issue.labels as string[] | null, assignees.assignee_ids),
              };
        const { error: issueError } = await admin
          .from("project_issues")
          .update({ ...patch, updated_at: new Date().toISOString() })
          .eq("id", issue.id);
        if (issueError) return reply("プロジェクトのタスクを更新できませんでした", 500);
      }
      return NextResponse.json({ metadata: result.metadata });
    }
  }
  return reply("ほかの人が操作中です。もう一度お試しください", 409);
}
