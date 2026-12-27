import type { SupabaseClient } from "@supabase/supabase-js";
import { parseCoachingContext } from "@/lib/projects/coachingContext";
import {
  overviewGenreFromBusinessType,
  parseProjectOverview,
  type ProjectOverview,
} from "@/lib/projects/projectOverview";

/**
 * 概要の取得。将来、What / How / 工程の前提として読むための入口。
 * 根っこは含めない（WhyStatement を別途参照する）。
 */
export async function getProjectOverview(
  client: SupabaseClient,
  projectId: string,
): Promise<ProjectOverview | null> {
  const { data, error } = await client
    .from("projects")
    .select("id, business_type, coaching_context")
    .eq("id", projectId)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as { id: string; business_type?: string | null; coaching_context?: unknown };
  const genre = overviewGenreFromBusinessType(row.business_type);
  const ctx = parseCoachingContext(row.coaching_context);
  return parseProjectOverview(projectId, genre, ctx.projectOverview ?? null);
}
