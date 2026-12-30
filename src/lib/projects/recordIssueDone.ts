import type { SupabaseClient } from "@supabase/supabase-js";
import { recordUserActivity } from "@/lib/gamification/recordUserActivity";
import { OFFICE_POINTS_ISSUE_DONE } from "@/lib/project-office/constants";
import { awardOfficePoints } from "@/lib/project-office/store";
import { logProjectActivity } from "@/lib/projects/projectActivity";
import { todayKeyJapan } from "@/lib/projects/teamActivityStreak";

/**
 * ミッションを終えたときの記録（活動ログ・連続記録・建物のポイント）。
 * 終え方がどの画面でも、必ずここを通す。取り消して終え直しても、同じ日には1回しか数えない。
 */
export async function recordIssueDone(
  client: SupabaseClient,
  input: { projectId: string; userId: string; title: string },
): Promise<void> {
  const body = `ミッションを完了: ${input.title}`.slice(0, 500);
  const { data: already } = await client
    .from("project_activity_events")
    .select("id")
    .eq("project_id", input.projectId)
    .eq("kind", "issue_done")
    .eq("body", body)
    .gte("created_at", `${todayKeyJapan()}T00:00:00+09:00`)
    .limit(1);
  if (already && already.length > 0) return;

  await logProjectActivity(client, {
    projectId: input.projectId,
    userId: input.userId,
    kind: "issue_done",
    body,
  });
  await Promise.allSettled([
    recordUserActivity(client, input.userId),
    awardOfficePoints(client, input.projectId, OFFICE_POINTS_ISSUE_DONE),
  ]);
}
