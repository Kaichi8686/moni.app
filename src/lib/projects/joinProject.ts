import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * サーバー専用（service role）。本人をプロジェクトとグループチャットに参加させる。
 * すでにメンバーなら役割は変えない。失敗時はエラー文を返す。
 */
export async function joinProject(
  admin: SupabaseClient,
  projectId: string,
  userId: string,
  projectName: string,
): Promise<string | null> {
  const { error: mErr } = await admin.from("project_members").upsert(
    { project_id: projectId, user_id: userId, role: "member" },
    { onConflict: "project_id,user_id", ignoreDuplicates: true },
  );
  if (mErr) return mErr.message || "参加に失敗しました";

  try {
    const { data: profile } = await admin
      .from("profiles")
      .select("display_name")
      .eq("id", userId)
      .maybeSingle();
    const memberName =
      ((profile?.display_name as string | null | undefined)?.trim() || "ユーザー") as string;
    await admin.from("project_activity_events").insert({
      project_id: projectId,
      user_id: userId,
      kind: "member",
      body: `${memberName}さんが参加しました`.slice(0, 500),
    });
  } catch (e) {
    console.warn("[joinProject] activity log skipped", e);
  }

  // プロジェクト全員グループラインへ参加させる
  try {
    const { data: existingConv } = await admin
      .from("conversations")
      .select("id")
      .eq("type", "project")
      .eq("project_id", projectId)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    let convId = (existingConv?.id as string | undefined) ?? null;
    if (!convId) {
      const { data: created } = await admin
        .from("conversations")
        .insert({
          type: "project",
          name: projectName,
          icon_emoji: "📁",
          project_id: projectId,
          created_by: userId,
        })
        .select("id")
        .single();
      convId = (created?.id as string | undefined) ?? null;
    }

    if (convId) {
      const { data: projectRow } = await admin
        .from("projects")
        .select("owner_id")
        .eq("id", projectId)
        .maybeSingle();
      const { data: memberRows } = await admin
        .from("project_members")
        .select("user_id")
        .eq("project_id", projectId);
      const memberIds = new Set<string>([userId]);
      if (projectRow?.owner_id) memberIds.add(projectRow.owner_id as string);
      for (const row of memberRows ?? []) memberIds.add(row.user_id as string);
      await admin.from("conversation_members").upsert(
        [...memberIds].map((id) => ({
          conversation_id: convId!,
          user_id: id,
          role: "member",
        })),
        { onConflict: "conversation_id,user_id", ignoreDuplicates: true },
      );
    }
  } catch (e) {
    console.warn("[joinProject] project conversation sync skipped", e);
  }
  return null;
}
