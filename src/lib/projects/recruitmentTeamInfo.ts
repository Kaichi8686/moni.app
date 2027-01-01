import type { SupabaseClient } from "@supabase/supabase-js";

/** 募集に付けるオーナーのひとこと。DB にはキーだけを保存する */
export const RECRUIT_VIBES = [
  { key: "beginner_ok", ja: "初心者歓迎", en: "Beginners welcome" },
  { key: "easygoing", ja: "ゆるくやってます", en: "Easygoing" },
  { key: "serious", ja: "本気でやってます", en: "Seriously committed" },
  { key: "little_time_ok", ja: "少しの時間でもOK", en: "A little time is fine" },
  { key: "online_only", ja: "オンラインだけでOK", en: "Online only is fine" },
  { key: "teens", ja: "中高生が中心", en: "Mostly teens" },
] as const;

/** 参加申請で選べるメッセージ */
export const JOIN_REASONS = [
  { key: "interested", ja: "テーマに興味があります", en: "I'm interested in the theme" },
  { key: "skilled", ja: "得意なことで手伝えます", en: "I can help with what I'm good at" },
  { key: "beginner", ja: "初心者だけどやってみたいです", en: "I'm new, but I'd like to try" },
  { key: "talk_first", ja: "まず話を聞きたいです", en: "I'd like to talk first" },
] as const;

export function toggleItem(list: string[], item: string): string[] {
  return list.includes(item) ? list.filter((v) => v !== item) : [...list, item];
}

/** 取得できなかった項目は null / 空（画面では出さない） */
export type RecruitmentTeamInfo = {
  memberCount: number | null;
  weeklyDone: number | null;
  vibes: string[];
};

export async function fetchRecruitmentVibes(client: SupabaseClient, recruitmentId: string): Promise<string[] | null> {
  const { data, error } = await client
    .from("project_recruitments")
    .select("vibes")
    .eq("id", recruitmentId)
    .maybeSingle();
  if (error || !data) return null;
  return (data.vibes as string[] | null) ?? [];
}

export async function saveRecruitmentVibes(
  client: SupabaseClient,
  recruitmentId: string,
  vibes: string[],
): Promise<void> {
  const { data, error } = await client
    .from("project_recruitments")
    .update({ vibes })
    .eq("id", recruitmentId)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("recruitment not updated");
}

/** 個人が分かる情報（名前・顔）は取得しない */
export async function fetchRecruitmentTeamInfo(
  client: SupabaseClient,
  input: { recruitmentId: string; projectId: string },
): Promise<RecruitmentTeamInfo> {
  const [members, done, vibes] = await Promise.all([
    client
      .from("project_members")
      .select("user_id", { count: "exact", head: true })
      .eq("project_id", input.projectId),
    client.rpc("recruitment_weekly_done_count", { p_project_id: input.projectId }),
    fetchRecruitmentVibes(client, input.recruitmentId),
  ]);
  return {
    memberCount: members.error ? null : members.count,
    weeklyDone: done.error ? null : (done.data as number | null),
    vibes: vibes ?? [],
  };
}
