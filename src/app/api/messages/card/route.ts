import { recordIssueDone } from "@/lib/projects/recordIssueDone";
import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAuthedUserId } from "@/lib/auth/getAuthedUserId";
import { applyCardAction, isScheduledMessage, type CardAction } from "@/lib/messages/cardActions";
import { joinProject } from "@/lib/projects/joinProject";
import { describeSupabaseAdminConfig, getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { parseCoachingContext } from "@/lib/projects/coachingContext";
import { assigneeWriteFields, issueAssigneeIds, withAssigneeLabels } from "@/lib/workspace/issueAssignees";
import { mapIssueRow, type IssueRowDb } from "@/lib/workspace/mapRows";
import { missionSizeFromLabels } from "@/lib/workspace/missionSize";
import { resolveGenreMeta } from "@/lib/workspace/taskGenres";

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
    case "task_link":
      return typeof a.taskId === "string" && UUID_RE.test(a.taskId) ? { type: a.type, taskId: a.taskId } : null;
    case "schedule_toggle":
    case "collab_withdraw":
    case "task_toggle":
    case "task_claim":
      return { type: a.type };
    default:
      return null;
  }
}

const tokyoDay = (iso: unknown) =>
  typeof iso === "string" ? new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }) : undefined;

/** ミッションタブに登録された内容を、カードに出す形で読む。本人が参加していないプロジェクトなら null */
async function readLinkedMission(
  admin: SupabaseClient,
  taskId: string,
  userId: string,
): Promise<Record<string, unknown> | null> {
  const { data: row } = await admin.from("project_issues").select("*").eq("id", taskId).maybeSingle();
  if (!row || !(await belongsToProject(admin, row.project_id as string, userId))) return null;
  const issue = mapIssueRow(row as IssueRowDb);
  const assigneeIds = issueAssigneeIds(issue);
  const [{ data: project }, { data: profiles }] = await Promise.all([
    admin.from("projects").select("name, coaching_context").eq("id", issue.projectId).maybeSingle(),
    admin.from("profiles").select("id, display_name").in("id", assigneeIds),
  ]);
  const names = new Map((profiles ?? []).map((p) => [p.id as string, p.display_name as string | null]));
  return {
    title: issue.title,
    description: issue.workspaceText || undefined,
    genre: issue.genre,
    genre_name: resolveGenreMeta(issue.genre, parseCoachingContext(project?.coaching_context).customTaskGenres).ja,
    size: missionSizeFromLabels(issue.labels) ?? undefined,
    begin_at: tokyoDay(issue.beginAt),
    due_date: tokyoDay(issue.dueDate),
    assignees: assigneeIds.map((id) => ({ id, name: names.get(id)?.trim() || "メンバー" })),
    project_id: issue.projectId,
    project_name: (project?.name as string | undefined) ?? undefined,
    phase_id: issue.phaseId,
    status: issue.status === "done" ? "done" : "created",
  };
}

async function belongsToProject(admin: SupabaseClient, projectId: string, userId: string): Promise<boolean> {
  const [{ data: project }, { data: member }] = await Promise.all([
    admin.from("projects").select("owner_id").eq("id", projectId).maybeSingle(),
    admin.from("project_members").select("user_id").eq("project_id", projectId).eq("user_id", userId).maybeSingle(),
  ]);
  return project?.owner_id === userId || Boolean(member);
}

/**
 * コラボ依頼の返事やミッションの完了など、カードの操作を保存する。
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

  if (action.type === "task_link") {
    const mission = await readLinkedMission(admin, action.taskId, auth.userId);
    if (!mission) return reply("プロジェクトのメンバーだけが追加できます", 403);
    action.mission = mission;
  }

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
      .select("id, conversation_id, sender_id, content_type, metadata, updated_at, is_deleted, scheduled_at")
      .eq("id", messageId)
      .maybeSingle();
    const waiting = message?.scheduled_at && new Date(message.scheduled_at as string) > new Date();
    if (!message || message.is_deleted || waiting) return reply("メッセージが見つかりません", 404);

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
      ? await admin.from("project_issues").select("id, project_id, title, status, labels").eq("id", linkedId).maybeSingle()
      : { data: null };
    if (issue) {
      // metadata は送信者が書いた値。登録先の課題を触ってよいかは本人の所属で確かめる
      if (!(await belongsToProject(admin, issue.project_id as string, auth.userId))) {
        return reply("プロジェクトのメンバーだけが操作できます", 403);
      }
      // 完了の切り替えは、押した人に見えていたカードの状態から決める
      if (action.type !== "task_toggle") metadata.status = issue.status === "done" ? "done" : "created";
    }

    const senderId = message.sender_id as string;
    const result = applyCardAction(message.content_type as string, metadata, action, {
      userId: auth.userId,
      userName,
      senderId,
      isDirect: conversation?.type === "direct",
      isScheduled: isScheduledMessage(metadata, message.scheduled_at as string | null),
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
            ? result.metadata.status === "done"
              ? { status: "done", submitted_at: new Date().toISOString() }
              : { status: "todo", submitted_at: null }
            : {
                assignee_id: assignees.assignee_id,
                labels: withAssigneeLabels(issue.labels as string[] | null, assignees.assignee_ids),
              };
        const updateIssue = (fields: Record<string, unknown>) =>
          admin
            .from("project_issues")
            .update({ ...fields, updated_at: new Date().toISOString() })
            .eq("id", issue.id);
        let { error: issueError } = await updateIssue(patch);
        // submitted_at 列がまだ無い環境では、状態だけ更新する
        if (issueError && "status" in patch && /submitted_at|schema cache|42703/i.test(issueError.message)) {
          ({ error: issueError } = await updateIssue({ status: patch.status }));
        }
        if (issueError) return reply("ミッションタブを更新できませんでした", 500);
        if (action.type === "task_toggle" && result.metadata.status === "done" && issue.status !== "done") {
          await recordIssueDone(admin, {
            projectId: issue.project_id as string,
            userId: auth.userId,
            title: issue.title as string,
          }).catch(() => undefined);
        }
      }
      return NextResponse.json({ metadata: result.metadata });
    }
  }
  return reply("ほかの人が操作中です。もう一度お試しください", 409);
}
