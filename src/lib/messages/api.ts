import type { SupabaseClient } from "@supabase/supabase-js";
import type { InboxConversation, Message, MessageContentType, MessageSender } from "@/lib/types/messages";
import { deliveredFilter } from "@/lib/messages/scheduled";
import { mapInboxRow, mapMessageRow, profileToSender } from "@/lib/messages/mappers";
import { INBOX_READ_EVENT } from "@/lib/messages/unreadCount";
import { loadMutualFollowList } from "@/lib/profile/followActions";
import { isFollowingUser } from "@/lib/profile/profileData";

export type DirectConversationResult =
  | { ok: true; conversationId: string }
  | { ok: false; reason: "not_mutual" | "error" };

/** 同じプロジェクト（オーナー or メンバー）に所属しているか */
export async function shareProjectMembership(
  client: SupabaseClient,
  userA: string,
  userB: string,
): Promise<boolean> {
  if (!userA || !userB || userA === userB) return false;

  const [{ data: ownedA }, { data: memA }] = await Promise.all([
    client.from("projects").select("id").eq("owner_id", userA).limit(80),
    client.from("project_members").select("project_id").eq("user_id", userA).limit(80),
  ]);
  const idsA = new Set<string>();
  for (const row of ownedA ?? []) idsA.add(row.id as string);
  for (const row of memA ?? []) idsA.add(row.project_id as string);
  if (idsA.size === 0) return false;

  const projectIds = [...idsA];
  const [{ data: ownedB }, { data: memB }] = await Promise.all([
    client.from("projects").select("id").eq("owner_id", userB).in("id", projectIds),
    client.from("project_members").select("project_id").eq("user_id", userB).in("project_id", projectIds),
  ]);
  if ((ownedB ?? []).length > 0) return true;
  if ((memB ?? []).length > 0) return true;
  return false;
}

/** 既存の 1:1 があるか（やりとり済み／空ルーム含む） */
export async function hasExistingDirectConversation(
  client: SupabaseClient,
  userId: string,
  otherUserId: string,
): Promise<boolean> {
  if (!userId || !otherUserId || userId === otherUserId) return false;
  const peers = await loadExistingDirectPeerIds(client, userId);
  return peers.has(otherUserId);
}

/** プロフィール側メール: フォロー中 / プロジェクト仲間 / 既存DM なら開始可 */
export async function canStartDirectMessage(
  client: SupabaseClient,
  userId: string,
  otherUserId: string,
): Promise<boolean> {
  if (!userId || !otherUserId || userId === otherUserId) return false;
  if (await isFollowingUser(client, userId, otherUserId)) return true;
  if (await shareProjectMembership(client, userId, otherUserId)) return true;
  if (await hasExistingDirectConversation(client, userId, otherUserId)) return true;
  return false;
}

async function mapPool<T, R>(items: T[], concurrency: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const idx = next;
      next += 1;
      results[idx] = await fn(items[idx]!);
    }
  });
  await Promise.all(workers);
  return results;
}

/** Find existing 1:1 conversation id between two users (client-side). */
async function findDirectConversationId(
  client: SupabaseClient,
  userId: string,
  otherUserId: string,
): Promise<string | null> {
  if (!userId || !otherUserId || userId === otherUserId) return null;
  const { data: myMemberships } = await client
    .from("conversation_members")
    .select("conversation_id")
    .eq("user_id", userId);
  const convIds = (myMemberships ?? []).map((m) => m.conversation_id as string);
  if (convIds.length === 0) return null;

  const { data: directs } = await client
    .from("conversations")
    .select("id")
    .eq("type", "direct")
    .in("id", convIds);
  const directIds = (directs ?? []).map((c) => c.id as string);
  if (directIds.length === 0) return null;

  const { data: peerRows } = await client
    .from("conversation_members")
    .select("conversation_id")
    .eq("user_id", otherUserId)
    .in("conversation_id", directIds)
    .limit(1);
  return (peerRows?.[0]?.conversation_id as string | undefined) ?? null;
}

function newConversationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const n = (Math.random() * 16) | 0;
    const v = ch === "x" ? n : (n & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Create a 1:1 when the RPC still requires mutual follow (older DB).
 * Pre-generate id and skip `.select()` — SELECT RLS only allows members, so
 * insert+returning fails before the creator is added as a member.
 */
async function createDirectConversationClient(
  client: SupabaseClient,
  userId: string,
  otherUserId: string,
): Promise<string | null> {
  const convId = newConversationId();
  const { error: convErr } = await client.from("conversations").insert({
    id: convId,
    type: "direct",
    created_by: userId,
  });
  if (convErr) {
    console.error("createDirectConversationClient conv", convErr);
    return null;
  }

  const { error: selfErr } = await client.from("conversation_members").insert({
    conversation_id: convId,
    user_id: userId,
    role: "admin",
  });
  if (selfErr) {
    console.error("createDirectConversationClient self", selfErr);
    return null;
  }

  const { error: peerErr } = await client.from("conversation_members").insert({
    conversation_id: convId,
    user_id: otherUserId,
    role: "member",
  });
  if (peerErr) {
    console.error("createDirectConversationClient peer", peerErr);
    return null;
  }
  return convId;
}

/** Server route that can use service role when client RLS / old RPC blocks create. */
async function createDirectConversationViaApi(
  client: SupabaseClient,
  otherUserId: string,
): Promise<DirectConversationResult | null> {
  if (typeof window === "undefined") return null;
  const { data: sessionData } = await client.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) return null;
  try {
    const res = await fetch("/api/messages/direct", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ peerUserId: otherUserId }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      conversationId?: string;
      reason?: "not_mutual" | "error";
    };
    if (res.ok && json.conversationId) {
      return { ok: true, conversationId: json.conversationId };
    }
    if (json.reason === "not_mutual" || res.status === 403) {
      return { ok: false, reason: "not_mutual" };
    }
    return { ok: false, reason: "error" };
  } catch (e) {
    console.error("createDirectConversationViaApi", e);
    return null;
  }
}

export async function getOrCreateDirectConversation(
  client: SupabaseClient,
  otherUserId: string,
  opts?: { skipClientGate?: boolean },
): Promise<DirectConversationResult> {
  const { data: sessionData } = await client.auth.getSession();
  const uid = sessionData.session?.user.id;
  if (!uid) return { ok: false, reason: "error" };

  // RPC 側でフォロー中／プロジェクト仲間／既存DMを判定。クライアントは先に弾いて無駄な RPC を減らす。
  // Bulk ensure paths already know the peer is allowed — skip the expensive gate there.
  if (!opts?.skipClientGate) {
    const allowed = await canStartDirectMessage(client, uid, otherUserId);
    if (!allowed) {
      // UI 上はフォロー中でも判定が揺れることがあるので API（service role）で最終確認
      const viaApi = await createDirectConversationViaApi(client, otherUserId);
      if (viaApi) return viaApi;
      return { ok: false, reason: "not_mutual" };
    }
  }

  const { data, error } = await client.rpc("get_or_create_direct_conversation", {
    p_other_user_id: otherUserId,
  });
  if (!error && data) {
    return { ok: true, conversationId: data as string };
  }

  // 本番RPCが旧「相互フォロー必須」のままでも開けるようにする
  const existing = await findDirectConversationId(client, uid, otherUserId);
  if (existing) return { ok: true, conversationId: existing };

  const created = await createDirectConversationClient(client, uid, otherUserId);
  if (created) return { ok: true, conversationId: created };

  const viaApi = await createDirectConversationViaApi(client, otherUserId);
  if (viaApi) return viaApi;

  if (error) console.error("get_or_create_direct_conversation", error);
  return { ok: false, reason: "error" };
}

async function loadMyProjectIds(client: SupabaseClient, userId: string): Promise<string[]> {
  const [{ data: owned }, { data: memberRows }] = await Promise.all([
    client.from("projects").select("id").eq("owner_id", userId).limit(80),
    client.from("project_members").select("project_id").eq("user_id", userId).limit(80),
  ]);
  const ids = new Set<string>();
  for (const row of owned ?? []) ids.add(row.id as string);
  for (const row of memberRows ?? []) ids.add(row.project_id as string);
  return [...ids];
}

/** 参加中プロジェクトのグループラインを inbox に揃える（全員参加を同期） */
export async function ensureMyProjectConversations(
  client: SupabaseClient,
  userId: string,
): Promise<string[]> {
  const ids = await loadMyProjectIds(client, userId);
  const results = await mapPool(ids, 4, (projectId) => getOrCreateProjectConversation(client, projectId));
  return results.filter((id): id is string => Boolean(id));
}

/** 参加プロジェクトのメンバー全員と 1:1 を inbox に揃える（未作成分のみ） */
export async function ensureMyProjectPeerDirectConversations(
  client: SupabaseClient,
  userId: string,
  onlyProjectId?: string,
): Promise<string[]> {
  const projectIds = onlyProjectId
    ? [onlyProjectId]
    : await loadMyProjectIds(client, userId);
  if (projectIds.length === 0) return [];

  const peerIds = new Set<string>();
  const [{ data: owned }, { data: memberRows }] = await Promise.all([
    client.from("projects").select("id, owner_id").in("id", projectIds),
    client.from("project_members").select("project_id, user_id").in("project_id", projectIds),
  ]);
  for (const row of owned ?? []) {
    const ownerId = row.owner_id as string;
    if (ownerId && ownerId !== userId) peerIds.add(ownerId);
  }
  for (const row of memberRows ?? []) {
    const mid = row.user_id as string;
    if (mid && mid !== userId) peerIds.add(mid);
  }
  if (peerIds.size === 0) return [];

  const existingPeers = await loadExistingDirectPeerIds(client, userId);
  const missing = [...peerIds].filter((id) => !existingPeers.has(id));
  if (missing.length === 0) return [];

  // Peers already share a project — skip canStartDirectMessage gate per peer.
  const results = await mapPool(missing, 4, (peerId) =>
    getOrCreateDirectConversation(client, peerId, { skipClientGate: true }),
  );
  return results.filter((r): r is Extract<DirectConversationResult, { ok: true }> => r.ok).map((r) => r.conversationId);
}

/** 1プロジェクト分のグループライン＋メンバー 1:1 を inbox に揃える */
export async function ensureProjectScopedMail(
  client: SupabaseClient,
  userId: string,
  projectId: string,
): Promise<void> {
  await getOrCreateProjectConversation(client, projectId);
  await ensureMyProjectPeerDirectConversations(client, userId, projectId);
}

/** 既存の 1:1 相手 userId 一覧（すでに inbox にある人） */
async function loadExistingDirectPeerIds(
  client: SupabaseClient,
  userId: string,
): Promise<Set<string>> {
  const { data: memberships } = await client
    .from("conversation_members")
    .select("conversation_id")
    .eq("user_id", userId);
  const convIds = (memberships ?? []).map((m) => m.conversation_id as string);
  if (convIds.length === 0) return new Set();

  const { data: directConvs } = await client
    .from("conversations")
    .select("id")
    .eq("type", "direct")
    .in("id", convIds);
  const directIds = (directConvs ?? []).map((c) => c.id as string);
  if (directIds.length === 0) return new Set();

  const { data: members } = await client
    .from("conversation_members")
    .select("conversation_id, user_id")
    .in("conversation_id", directIds);

  const peers = new Set<string>();
  for (const row of members ?? []) {
    const uid = row.user_id as string;
    if (uid !== userId) peers.add(uid);
  }
  return peers;
}

/** 相互フォロー相手の 1:1 メールを inbox に自動作成／表示する（未作成分のみ） */
export async function ensureMyMutualDirectConversations(
  client: SupabaseClient,
  userId: string,
): Promise<string[]> {
  const peers = await loadMutualFollowList(client, userId);
  if (peers.length === 0) return [];

  const existingPeers = await loadExistingDirectPeerIds(client, userId);
  const missing = peers.filter((p) => !existingPeers.has(p.id));
  if (missing.length === 0) return [];

  // Mutual follow already verified by loadMutualFollowList — skip per-peer gate.
  const results = await mapPool(missing, 4, (peer) =>
    getOrCreateDirectConversation(client, peer.id, { skipClientGate: true }),
  );
  return results.filter((r): r is Extract<DirectConversationResult, { ok: true }> => r.ok).map((r) => r.conversationId);
}

export async function getOrCreateProjectConversation(
  client: SupabaseClient,
  projectId: string,
): Promise<string | null> {
  const { data, error } = await client.rpc("get_or_create_project_conversation", {
    p_project_id: projectId,
  });
  if (!error && data) {
    // 旧 RPC でもクライアント側で可能な範囲のメンバー同期を試す（admin RLS）
    try {
      const { data: session } = await client.auth.getSession();
      const uid = session.session?.user.id;
      if (uid) {
        const { data: project } = await client
          .from("projects")
          .select("owner_id")
          .eq("id", projectId)
          .maybeSingle();
        await syncProjectConversationMembers(
          client,
          data as string,
          projectId,
          uid,
          (project?.owner_id as string | null) ?? null,
        );
      }
    } catch {
      /* ignore */
    }
    return data as string;
  }

  // RPC 未適用時のフォールバック
  const { data: session } = await client.auth.getSession();
  const uid = session.session?.user.id;
  if (!uid) return null;

  const { data: existing } = await client
    .from("conversations")
    .select("id")
    .eq("type", "project")
    .eq("project_id", projectId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  const { data: project } = await client.from("projects").select("id, name, owner_id").eq("id", projectId).maybeSingle();
  if (!project) {
    console.error("get_or_create_project_conversation", error);
    return null;
  }

  let convId = existing?.id as string | undefined;
  if (!convId) {
    const { data: created, error: createErr } = await client
      .from("conversations")
      .insert({
        type: "project",
        name: ((project.name as string | null)?.trim() || "プロジェクト") as string,
        icon_emoji: "📁",
        project_id: projectId,
        created_by: uid,
      })
      .select("id")
      .single();

    if (createErr || !created?.id) {
      console.error("create project conversation", createErr ?? error);
      return null;
    }
    convId = created.id as string;
  } else {
    const nextName = ((project.name as string | null)?.trim() || "").trim();
    if (nextName) {
      await client.from("conversations").update({ name: nextName }).eq("id", convId);
    }
  }

  await syncProjectConversationMembers(client, convId, projectId, uid, project.owner_id as string);
  return convId;
}

/** プロジェクト会話にオーナー＋全メンバーを参加させる */
export async function syncProjectConversationMembers(
  client: SupabaseClient,
  conversationId: string,
  projectId: string,
  actorUserId?: string | null,
  ownerId?: string | null,
): Promise<void> {
  let resolvedOwner = ownerId ?? null;
  if (!resolvedOwner) {
    const { data: project } = await client.from("projects").select("owner_id").eq("id", projectId).maybeSingle();
    resolvedOwner = (project?.owner_id as string | null) ?? null;
  }

  const { data: memberRows } = await client.from("project_members").select("user_id").eq("project_id", projectId);
  const memberIds = new Set<string>();
  if (resolvedOwner) memberIds.add(resolvedOwner);
  if (actorUserId) memberIds.add(actorUserId);
  for (const row of memberRows ?? []) memberIds.add(row.user_id as string);
  if (memberIds.size === 0) return;

  await client.from("conversation_members").upsert(
    [...memberIds].map((id) => ({
      conversation_id: conversationId,
      user_id: id,
      role: actorUserId && id === actorUserId ? "admin" : "member",
    })),
    { onConflict: "conversation_id,user_id", ignoreDuplicates: true },
  );
}

export async function createGroupConversation(
  client: SupabaseClient,
  name: string,
  memberIds: string[],
): Promise<string | null> {
  const { data, error } = await client.rpc("create_group_conversation", {
    p_name: name,
    p_member_ids: memberIds,
  });
  if (!error && data) return data as string;

  const { data: session } = await client.auth.getSession();
  const uid = session.session?.user.id;
  if (!uid) return null;

  const { data: created, error: createErr } = await client
    .from("conversations")
    .insert({
      type: "group",
      name: name.trim() || "グループ",
      icon_emoji: "💬",
      created_by: uid,
    })
    .select("id")
    .single();

  if (createErr || !created?.id) {
    console.error("create_group_conversation", createErr ?? error);
    return null;
  }

  const convId = created.id as string;
  const ids = [...new Set([uid, ...memberIds.filter((id) => id && id !== uid)])];
  await client.from("conversation_members").upsert(
    ids.map((id) => ({
      conversation_id: convId,
      user_id: id,
      role: id === uid ? "admin" : "member",
    })),
    { onConflict: "conversation_id,user_id", ignoreDuplicates: true },
  );

  return convId;
}

export async function fetchInboxConversations(
  client: SupabaseClient,
  userId: string,
): Promise<InboxConversation[]> {
  const { data: memberships, error: memErr } = await client
    .from("conversation_members")
    .select("conversation_id, last_read_at, is_pinned")
    .eq("user_id", userId);

  if (memErr || !memberships?.length) return [];

  const convIds = memberships.map((m) => m.conversation_id as string);
  const readMap = new Map(
    memberships.map((m) => [m.conversation_id as string, m.last_read_at as string]),
  );
  const pinnedMap = new Map(
    memberships.map((m) => [m.conversation_id as string, Boolean(m.is_pinned)]),
  );

  const { data: convs, error: convErr } = await client
    .from("conversations")
    .select("id, type, name, icon_emoji, project_id, last_message_at")
    .in("id", convIds)
    .order("last_message_at", { ascending: false });

  if (convErr || !convs?.length) return [];

  // Cap rows so inbox load does not pull the entire message history.
  const { data: lastMessages } = await client
    .from("messages")
    .select("id, conversation_id, sender_id, content, content_type, is_deleted, created_at")
    .in("conversation_id", convIds)
    .or(deliveredFilter())
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(convIds.length * 3, 60), 300));

  type LastMsgRow = {
    id: string;
    conversation_id: string;
    sender_id: string;
    content: string | null;
    content_type: MessageContentType;
    is_deleted: boolean;
    created_at: string;
  };
  const lastByConv = new Map<string, LastMsgRow>();
  for (const msg of (lastMessages ?? []) as LastMsgRow[]) {
    const cid = msg.conversation_id;
    if (!lastByConv.has(cid)) lastByConv.set(cid, msg);
  }

  const { data: allMembers } = await client
    .from("conversation_members")
    .select("conversation_id, user_id")
    .in("conversation_id", convIds);

  const membersByConv = new Map<string, string[]>();
  for (const m of allMembers ?? []) {
    const cid = m.conversation_id as string;
    const list = membersByConv.get(cid) ?? [];
    list.push(m.user_id as string);
    membersByConv.set(cid, list);
  }

  const peerIds = new Set<string>();
  for (const c of convs) {
    if (c.type === "direct") {
      const members = membersByConv.get(c.id as string) ?? [];
      const other = members.find((id) => id !== userId);
      if (other) peerIds.add(other);
    }
  }

  const profileIds = [...peerIds];
  const { data: profiles } = profileIds.length
    ? await client.from("profiles").select("id, display_name, avatar_url").in("id", profileIds)
    : { data: [] as { id: string; display_name: string | null; avatar_url: string | null }[] };

  const profileMap = new Map((profiles ?? []).map((p) => [p.id as string, profileToSender(p)]));

  const projectIds = [
    ...new Set(
      convs
        .filter((c) => c.type === "project" && typeof c.project_id === "string" && c.project_id)
        .map((c) => c.project_id as string),
    ),
  ];
  const { data: projectRows } = projectIds.length
    ? await client.from("projects").select("id, thumbnail_url").in("id", projectIds)
    : { data: [] as { id: string; thumbnail_url: string | null }[] };
  const thumbnailByProject = new Map(
    (projectRows ?? []).map((p) => [
      p.id as string,
      ((p.thumbnail_url as string | null)?.trim() || null) as string | null,
    ]),
  );

  // Only hit count queries for threads that might have unread (last msg after last_read).
  const unreadCandidates = convIds.filter((cid) => {
    const last = lastByConv.get(cid);
    // 最後の1通が取り消されていても、その前の未読は数える（件数の集計では取り消し分を除く）
    if (!last || last.sender_id === userId) return false;
    const lastRead = readMap.get(cid);
    if (!lastRead) return true;
    return new Date(last.created_at).getTime() > new Date(lastRead).getTime();
  });
  const unreadCounts = await mapPool(unreadCandidates, 6, async (cid) => {
    const lastRead = readMap.get(cid) ?? new Date(0).toISOString();
    const { count } = await client
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", cid)
      .gt("created_at", lastRead)
      .neq("sender_id", userId)
      .eq("is_deleted", false)
      .or(deliveredFilter());
    return [cid, count ?? 0] as const;
  });
  const unreadMap = new Map(unreadCounts);

  return convs.map((c) => {
    const id = c.id as string;
    const last = lastByConv.get(id);
    const members = membersByConv.get(id) ?? [];
    const otherId = members.find((mid) => mid !== userId);
    const projectId = (c.project_id as string | null) ?? null;

    // 予約送信は last_message_at を未来にするので、届いた最新メッセージの時刻を使う
    return mapInboxRow({ ...c, last_message_at: last?.created_at ?? c.last_message_at }, {
      thumbnailUrl:
        c.type === "project" && projectId ? (thumbnailByProject.get(projectId) ?? null) : null,
      unreadCount: unreadMap.get(id) ?? 0,
      isPinned: pinnedMap.get(id) ?? false,
      otherUser: c.type === "direct" && otherId ? profileMap.get(otherId) : undefined,
      memberCount: members.length,
      otherMemberIds: members.filter((mid) => mid !== userId),
      lastMessage: last
        ? {
            content: (last.content as string | null) ?? undefined,
            contentType: last.content_type as MessageContentType,
            isDeleted: Boolean(last.is_deleted),
            senderId: last.sender_id as string,
          }
        : undefined,
    });
  });
}

export async function fetchConversationMessages(
  client: SupabaseClient,
  conversationId: string,
): Promise<Message[]> {
  const { data: rows, error } = await client
    .from("messages")
    .select(
      "id, conversation_id, sender_id, content, content_type, metadata, reply_to_id, is_edited, is_deleted, pinned_at, scheduled_at, created_at",
    )
    .eq("conversation_id", conversationId)
    .or(deliveredFilter())
    .order("created_at", { ascending: true });

  if (error || !rows?.length) return [];

  const senderIds = [...new Set(rows.map((r) => r.sender_id as string))];
  const { data: profiles } = await client
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in("id", senderIds);

  const senderMap = new Map((profiles ?? []).map((p) => [p.id as string, profileToSender(p)]));

  const messageIds = rows.map((r) => r.id as string);
  const { data: reactionRows } = await client
    .from("message_reactions")
    .select("message_id, user_id, emoji, created_at")
    .in("message_id", messageIds);

  const reactionsByMessage = new Map<string, Message["reactions"]>();
  for (const r of reactionRows ?? []) {
    const mid = r.message_id as string;
    const list = reactionsByMessage.get(mid) ?? [];
    list.push({
      messageId: mid,
      userId: r.user_id as string,
      emoji: r.emoji as string,
      createdAt: r.created_at as string,
    });
    reactionsByMessage.set(mid, list);
  }

  // プロジェクト側で完了・再開されたミッションを、カードにも反映する
  const taskIds = rows
    .filter((row) => row.content_type === "task_card")
    .map((row) => (row.metadata as { task_id?: unknown } | null)?.task_id)
    .filter((id): id is string => typeof id === "string" && id.length > 0);
  if (taskIds.length > 0) {
    const { data: issues } = await client.from("project_issues").select("id, status").in("id", taskIds);
    const statusById = new Map((issues ?? []).map((issue) => [issue.id as string, issue.status as string]));
    for (const row of rows) {
      const meta = row.metadata as { task_id?: string } | null;
      const status = meta?.task_id ? statusById.get(meta.task_id) : undefined;
      if (status) row.metadata = { ...meta, status: status === "done" ? "done" : "created" };
    }
  }

  const byId = new Map<string, Message>();
  const mapped: Message[] = [];

  for (const row of rows) {
    const sender = senderMap.get(row.sender_id as string) ?? {
      id: row.sender_id as string,
      displayName: "ユーザー",
    };
    const msg = mapMessageRow(
      row,
      sender,
      reactionsByMessage.get(row.id as string) ?? [],
    );
    byId.set(msg.id, msg);
    mapped.push(msg);
  }

  for (const msg of mapped) {
    if (msg.replyToId) {
      msg.replyTo = byId.get(msg.replyToId);
    }
  }

  return mapped;
}

export async function markConversationRead(
  client: SupabaseClient,
  conversationId: string,
  userId: string,
): Promise<void> {
  await client
    .from("conversation_members")
    .update({ last_read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .eq("user_id", userId);
  window.dispatchEvent(new Event(INBOX_READ_EVENT));
}

export async function sendMessage(
  client: SupabaseClient,
  params: {
    conversationId: string;
    senderId: string;
    content?: string;
    replyToId?: string;
    contentType?: MessageContentType;
    metadata?: Record<string, unknown>;
  },
): Promise<Message | null> {
  const { data, error } = await client
    .from("messages")
    .insert({
      conversation_id: params.conversationId,
      sender_id: params.senderId,
      content: params.content ?? null,
      content_type: params.contentType ?? "text",
      metadata: params.metadata ?? {},
      reply_to_id: params.replyToId ?? null,
    })
    .select(
      "id, conversation_id, sender_id, content, content_type, metadata, reply_to_id, is_edited, is_deleted, pinned_at, scheduled_at, created_at",
    )
    .single();

  if (error || !data) {
    console.error("sendMessage", error);
    return null;
  }

  const { data: profile } = await client
    .from("profiles")
    .select("id, display_name, avatar_url")
    .eq("id", params.senderId)
    .maybeSingle();

  const sender = profile
    ? profileToSender(profile)
    : { id: params.senderId, displayName: "あなた" };

  return mapMessageRow(data, sender, []);
}

/** @deprecated use sendMessage */
export const sendTextMessage = (
  client: SupabaseClient,
  params: {
    conversationId: string;
    senderId: string;
    content: string;
    replyToId?: string;
    contentType?: MessageContentType;
    metadata?: Record<string, unknown>;
  },
) => sendMessage(client, { ...params, content: params.content });

export async function fetchMemberReadMap(
  client: SupabaseClient,
  conversationId: string,
): Promise<Map<string, string>> {
  const { data } = await client
    .from("conversation_members")
    .select("user_id, last_read_at")
    .eq("conversation_id", conversationId);
  return new Map((data ?? []).map((r) => [r.user_id as string, r.last_read_at as string]));
}

export async function ensureInviteCode(client: SupabaseClient, conversationId: string): Promise<string | null> {
  const { data, error } = await client.rpc("ensure_conversation_invite_code", {
    p_conversation_id: conversationId,
  });
  if (error) {
    console.error("ensure_invite_code", error);
    return null;
  }
  return data as string;
}

export async function joinByInviteCode(client: SupabaseClient, code: string): Promise<string | null> {
  const { data, error } = await client.rpc("join_conversation_by_invite", { p_invite_code: code });
  if (error) {
    console.error("join_by_invite", error);
    return null;
  }
  return data as string;
}

/** グループを抜ける（プロジェクトのチャットは対象外） */
export async function leaveGroupConversation(client: SupabaseClient, conversationId: string): Promise<boolean> {
  const { error } = await client.rpc("leave_group_conversation", { p_conversation_id: conversationId });
  if (error) {
    console.error("leave_group_conversation", error);
    return false;
  }
  window.dispatchEvent(new Event(INBOX_READ_EVENT));
  return true;
}

export async function softDeleteMessage(client: SupabaseClient, messageId: string): Promise<boolean> {
  const { error } = await client.from("messages").update({ is_deleted: true }).eq("id", messageId);
  return !error;
}

export async function editMessageText(
  client: SupabaseClient,
  messageId: string,
  content: string,
): Promise<boolean> {
  const { error } = await client
    .from("messages")
    .update({ content, is_edited: true, updated_at: new Date().toISOString() })
    .eq("id", messageId);
  return !error;
}

export async function toggleReaction(
  client: SupabaseClient,
  messageId: string,
  userId: string,
  emoji: string,
): Promise<void> {
  const { data: existing } = await client
    .from("message_reactions")
    .select("emoji")
    .eq("message_id", messageId)
    .eq("user_id", userId)
    .eq("emoji", emoji)
    .maybeSingle();

  if (existing) {
    await client
      .from("message_reactions")
      .delete()
      .eq("message_id", messageId)
      .eq("user_id", userId)
      .eq("emoji", emoji);
  } else {
    await client.from("message_reactions").insert({
      message_id: messageId,
      user_id: userId,
      emoji,
    });
  }
}

export async function pinMessage(
  client: SupabaseClient,
  messageId: string,
  userId: string,
  conversationId: string,
): Promise<boolean> {
  const { data: pinned } = await client
    .from("messages")
    .select("id")
    .eq("conversation_id", conversationId)
    .not("pinned_at", "is", null);

  if ((pinned?.length ?? 0) >= 3) return false;

  const { error } = await client
    .from("messages")
    .update({ pinned_at: new Date().toISOString(), pinned_by: userId })
    .eq("id", messageId);

  return !error;
}

export async function fetchPinnedMessages(
  client: SupabaseClient,
  conversationId: string,
): Promise<Message[]> {
  const all = await fetchConversationMessages(client, conversationId);
  return all.filter((m) => m.pinnedAt && !m.isDeleted);
}

export async function fetchConversationHeader(
  client: SupabaseClient,
  conversationId: string,
  userId: string,
): Promise<{
  id: string;
  title: string;
  subtitle?: string;
  type: string;
  memberCount: number;
  otherUser?: MessageSender;
  projectId?: string | null;
  iconEmoji?: string | null;
  thumbnailUrl?: string | null;
} | null> {
  const { data: conv } = await client
    .from("conversations")
    .select("id, type, name, icon_emoji, project_id")
    .eq("id", conversationId)
    .maybeSingle();

  if (!conv) return null;

  const { data: members } = await client
    .from("conversation_members")
    .select("user_id")
    .eq("conversation_id", conversationId);

  const memberIds = (members ?? []).map((m) => m.user_id as string);
  const count = memberIds.length;

  if (conv.type === "direct") {
    const otherId = memberIds.find((id) => id !== userId);
    if (!otherId) return { id: conversationId, title: "メッセージ", type: conv.type as string, memberCount: count };
    const { data: profile } = await client
      .from("profiles")
      .select("id, display_name, avatar_url")
      .eq("id", otherId)
      .maybeSingle();
    const otherUser = profile ? profileToSender(profile) : { id: otherId, displayName: "ユーザー" };
    return { id: conversationId, title: otherUser.displayName, type: conv.type as string, memberCount: count, otherUser };
  }

  const projectId = conv.type === "project" ? (conv.project_id as string | null) : null;
  const { data: project } = projectId
    ? await client.from("projects").select("thumbnail_url").eq("id", projectId).maybeSingle()
    : { data: null };

  return {
    id: conversationId,
    projectId,
    iconEmoji: conv.icon_emoji as string | null,
    thumbnailUrl: (project?.thumbnail_url as string | null | undefined)?.trim() || null,
    title: (conv.name as string | null)?.trim() || "グループ",
    subtitle: `${count}人`,
    type: conv.type as string,
    memberCount: count,
  };
}
