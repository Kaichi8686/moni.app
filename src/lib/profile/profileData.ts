import type { SupabaseClient } from "@supabase/supabase-js";
import { isAppAdminEmail } from "@/lib/auth/appAdmin";
import { resolveMemberAvatarUrl } from "@/lib/memberAvatar";
import { ageFromBirthday } from "@/lib/profile/birthday";
import { resolveProfileBio } from "@/lib/profile/resolveBio";
import { parseStringTagArray } from "@/lib/profile/skillsTraits";
import { parseInterestFields } from "@/lib/profile/interestFields";
import { parseSocialIssues } from "@/lib/profile/socialIssues";
import type { FollowListUser, ProfileProjectHighlight, ProfileView } from "@/lib/profile/types";
import { profileUsername } from "@/lib/profile/username";

const PROFILE_SELECTS = [
  "id,display_name,goal,avatar_url,background_url,bio,website,school,location,skills,traits,social_issues,interest_fields,birthday,age,gender,country,axis_line",
  "id,display_name,goal,avatar_url,background_url,bio,website,school,location,skills,traits,social_issues,interest_fields,birthday,age,gender,country",
  "id,display_name,goal,avatar_url,background_url,bio,website,school,location,skills,traits,social_issues,birthday,age,gender,country",
  "id,display_name,goal,avatar_url,background_url,bio,website,school,location,skills,traits,birthday,age,gender,country",
  "id,display_name,goal,avatar_url,background_url,bio,website,school,location,skills,traits,age,gender,country",
  "id,display_name,goal,avatar_url,background_url,bio,website,school,location,skills,traits,social_issues,interest_fields",
  "id,display_name,goal,avatar_url,background_url,bio,website,school,location,skills,traits,social_issues",
  "id,display_name,goal,avatar_url,background_url,bio,website,school,location,skills,traits",
  "id,display_name,goal,avatar_url,bio,website,school,location,skills,traits,social_issues,interest_fields,birthday,age,gender,country",
  "id,display_name,goal,avatar_url,bio,website,school,location,skills,traits,social_issues,birthday,age,gender,country",
  "id,display_name,goal,avatar_url,bio,website,school,location,skills,traits,birthday,age,gender,country",
  "id,display_name,goal,avatar_url,bio,website,school,location,skills,traits,age,gender,country",
  "id,display_name,goal,avatar_url,bio,website,school,location,skills,traits,age,country",
  "id,display_name,goal,avatar_url,bio,website,school,location,skills,traits",
  "id,display_name,goal,avatar_url,bio,website,school,location,skills",
  "id,display_name,goal,avatar_url,bio,website,school,location",
  "id,display_name,goal,avatar_url,bio,website",
  "id,display_name,goal,avatar_url",
  "id,display_name,goal",
];

async function fetchProfileRow(client: SupabaseClient, userId: string) {
  for (const sel of PROFILE_SELECTS) {
    const res = await client.from("profiles").select(sel).eq("id", userId).maybeSingle();
    if (!res.error && res.data) return res.data as unknown as Record<string, unknown>;
    const missing =
      res.error?.code === "42703" ||
      /does not exist/i.test(res.error?.message ?? "");
    if (!missing) break;
  }
  return null;
}

/** profiles 行が無いときに作成（ホームの loadRole と同等） */
export async function ensureProfileRow(client: SupabaseClient, userId: string): Promise<boolean> {
  const existing = await fetchProfileRow(client, userId);
  if (existing) return true;

  const { data: userData, error: userErr } = await client.auth.getUser();
  if (userErr) return false;
  const u = userData.user;
  if (!u || u.id !== userId) return false;

  const meta = (u.user_metadata as { display_name?: string } | undefined)?.display_name?.trim();
  const fallbackName = meta || u.email?.split("@")[0] || "ユーザー";
  const initialRole = isAppAdminEmail(u.email) ? "admin" : "child";
  const { error } = await client.from("profiles").upsert({
    id: userId,
    role: initialRole,
    display_name: fallbackName,
    goal: "",
  });
  return !error;
}

export async function loadProfileView(
  client: SupabaseClient,
  userId: string,
): Promise<ProfileView | null> {
  const row = await fetchProfileRow(client, userId);
  if (!row) return null;
  const displayName = ((row.display_name as string) || "ユーザー").trim() || "ユーザー";

  const [{ count: followerCount }, { count: followingCount }] = await Promise.all([
    client.from("follows").select("*", { count: "exact", head: true }).eq("following_id", userId),
    client.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", userId),
  ]);

  const avatarUrl = resolveMemberAvatarUrl(userId, (row.avatar_url as string | null) ?? null);
  const backgroundRaw = (row.background_url as string | null | undefined)?.trim() || null;

  const school = (row.school as string | null | undefined)?.trim() || null;
  const location = (row.location as string | null | undefined)?.trim() || null;
  const skills = parseStringTagArray(row.skills);
  const traits = parseStringTagArray(row.traits);
  const socialIssues = parseSocialIssues(row.social_issues);
  const interestFields = parseInterestFields(row.interest_fields);
  const birthdayRaw = (row.birthday as string | null | undefined)?.trim()?.slice(0, 10) || null;
  const birthday = birthdayRaw && /^\d{4}-\d{2}-\d{2}$/.test(birthdayRaw) ? birthdayRaw : null;
  const ageFromDob = ageFromBirthday(birthday);
  const ageRaw = row.age;
  const ageLegacy =
    typeof ageRaw === "number" && Number.isFinite(ageRaw)
      ? ageRaw
      : typeof ageRaw === "string" && /^\d+$/.test(ageRaw)
        ? Number(ageRaw)
        : null;
  const age = ageFromDob ?? ageLegacy;
  const country = (row.country as string | null | undefined)?.trim()?.toUpperCase() || null;
  const genderRaw = (row.gender as string | null | undefined)?.trim() || null;
  const gender =
    genderRaw === "male" || genderRaw === "female" || genderRaw === "other" || genderRaw === "prefer_not"
      ? genderRaw
      : null;

  return {
    id: userId,
    displayName,
    username: profileUsername(displayName, userId),
    avatarUrl,
    backgroundUrl: backgroundRaw,
    bio: resolveProfileBio(row as { bio?: string | null; goal?: string | null }),
    axisLine: typeof row.axis_line === "string" ? row.axis_line.trim() : "",
    website: (row.website as string | null)?.trim() || null,
    ...(school ? { school } : {}),
    ...(location ? { location } : {}),
    ...(birthday ? { birthday } : {}),
    ...(age != null ? { age } : {}),
    ...(gender ? { gender } : {}),
    ...(country ? { country } : {}),
    ...(skills.length ? { skills } : {}),
    ...(traits.length ? { traits } : {}),
    ...(socialIssues.length ? { socialIssues } : {}),
    ...(interestFields.length ? { interestFields } : {}),
    followerCount: followerCount ?? 0,
    followingCount: followingCount ?? 0,
  };
}

export async function loadProfileProjects(
  client: SupabaseClient,
  userId: string,
): Promise<ProfileProjectHighlight[]> {
  const { data: memberRows } = await client
    .from("project_members")
    .select("project_id, role, projects(id,name,description,thumbnail_url)")
    .eq("user_id", userId)
    .limit(12);

  if (!memberRows?.length) return [];

  return memberRows
    .map((row) => {
      const raw = row.projects as unknown;
      const p = (Array.isArray(raw) ? raw[0] : raw) as {
        id: string;
        name: string;
        description?: string | null;
        thumbnail_url: string | null;
      } | null;
      if (!p?.id) return null;
      const description = (p.description ?? "").trim();
      const thumbnailUrl = p.thumbnail_url?.trim() || null;
      const item: ProfileProjectHighlight = {
        id: p.id,
        name: p.name,
        icon: thumbnailUrl ? "🖼" : "📁",
        thumbnailUrl,
        role: (row as { role?: string }).role ?? "member",
        description: description ? description.slice(0, 60) : undefined,
      };
      return item;
    })
    .filter((x): x is ProfileProjectHighlight => x !== null);
}

export async function loadFollowList(
  client: SupabaseClient,
  profileId: string,
  type: "followers" | "following",
  viewerId: string | null,
): Promise<FollowListUser[]> {
  const idsRes =
    type === "followers"
      ? await client.from("follows").select("follower_id").eq("following_id", profileId)
      : await client.from("follows").select("following_id").eq("follower_id", profileId);

  const ids =
    type === "followers"
      ? ((idsRes.data ?? []) as Array<{ follower_id: string }>).map((r) => r.follower_id)
      : ((idsRes.data ?? []) as Array<{ following_id: string }>).map((r) => r.following_id);

  if (ids.length === 0) return [];

  const { data: profiles } = await client
    .from("profiles")
    .select("id,display_name,goal,avatar_url,bio")
    .in("id", ids);

  let followingSet = new Set<string>();
  let pendingSet = new Set<string>();
  if (viewerId) {
    const [{ data: f }, { data: p }] = await Promise.all([
      client.from("follows").select("following_id").eq("follower_id", viewerId).in("following_id", ids),
      client
        .from("follow_requests")
        .select("following_id")
        .eq("follower_id", viewerId)
        .eq("status", "pending")
        .in("following_id", ids),
    ]);
    followingSet = new Set((f ?? []).map((r) => r.following_id as string));
    pendingSet = new Set((p ?? []).map((r) => r.following_id as string));
  }

  return (profiles ?? []).map((row) => {
    const displayName = ((row.display_name as string) || "ユーザー").trim() || "ユーザー";
    const id = row.id as string;
    return {
      id,
      displayName,
      username: profileUsername(displayName, id),
      avatarUrl: resolveMemberAvatarUrl(id, (row.avatar_url as string | null) ?? null),
      isFollowing: followingSet.has(id),
      isPending: pendingSet.has(id),
    };
  });
}

export async function isFollowingUser(
  client: SupabaseClient,
  viewerId: string,
  targetId: string,
): Promise<boolean> {
  const { data } = await client
    .from("follows")
    .select("follower_id")
    .eq("follower_id", viewerId)
    .eq("following_id", targetId)
    .maybeSingle();
  return Boolean(data);
}

export async function hasPendingFollowRequest(
  client: SupabaseClient,
  viewerId: string,
  targetId: string,
): Promise<boolean> {
  const { data } = await client
    .from("follow_requests")
    .select("id")
    .eq("follower_id", viewerId)
    .eq("following_id", targetId)
    .eq("status", "pending")
    .maybeSingle();
  return Boolean(data);
}

export async function loadProfileAxisLine(
  client: SupabaseClient,
  userId: string,
): Promise<string> {
  const { data, error } = await client.from("profiles").select("axis_line").eq("id", userId).maybeSingle();
  if (error) return "";
  const line = (data as { axis_line?: string | null } | null)?.axis_line;
  return typeof line === "string" ? line.trim() : "";
}

export async function saveProfileAxisLine(
  client: SupabaseClient,
  userId: string,
  line: string,
): Promise<boolean> {
  const axisLine = line.trim();
  if (!axisLine) return false;
  const { error } = await client.from("profiles").update({ axis_line: axisLine }).eq("id", userId);
  return !error;
}
