import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_AVATAR_LOOK, normalizeAvatarLook } from "@/lib/project-office/avatarLooks";
import type { AvatarLook, OfficePresenceMeta } from "@/lib/project-office/types";

type PresenceListener = (users: OfficePresenceMeta[]) => void;

const channels = new Map<string, RealtimeChannel>();
const listeners = new Map<string, Set<PresenceListener>>();

function channelKey(projectId: string) {
  return `project-office:${projectId}`;
}

function parseMeta(raw: unknown, key: string): OfficePresenceMeta | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  const userId = (typeof m.userId === "string" && m.userId) || key;
  const displayName = typeof m.displayName === "string" ? m.displayName.trim() : "";
  if (!userId || !displayName) return null;
  const facingRaw = m.facing;
  const facing =
    facingRaw === "up" || facingRaw === "left" || facingRaw === "right" || facingRaw === "down"
      ? facingRaw
      : "down";
  return {
    userId,
    displayName,
    avatarLook: normalizeAvatarLook(m.avatarLook ?? DEFAULT_AVATAR_LOOK),
    x: typeof m.x === "number" ? m.x : 4,
    y: typeof m.y === "number" ? m.y : 3,
    facing,
    controlling: Boolean(m.controlling),
    updatedAt: typeof m.updatedAt === "number" ? m.updatedAt : Date.now(),
  };
}

function listPresence(channel: RealtimeChannel): OfficePresenceMeta[] {
  const state = channel.presenceState() as Record<string, unknown[]>;
  const byUser = new Map<string, OfficePresenceMeta>();
  for (const [key, metas] of Object.entries(state)) {
    for (const meta of metas ?? []) {
      const parsed = parseMeta(meta, key);
      if (!parsed) continue;
      const prev = byUser.get(parsed.userId);
      if (!prev || parsed.updatedAt >= prev.updatedAt) {
        byUser.set(parsed.userId, parsed);
      }
    }
  }
  return Array.from(byUser.values());
}

function emit(projectId: string) {
  const ch = channels.get(channelKey(projectId));
  const set = listeners.get(projectId);
  if (!set) return;
  const users = ch ? listPresence(ch) : [];
  for (const listener of set) listener(users);
}

export function subscribeOfficePresence(
  projectId: string,
  listener: PresenceListener,
): () => void {
  let set = listeners.get(projectId);
  if (!set) {
    set = new Set();
    listeners.set(projectId, set);
  }
  set.add(listener);
  const ch = channels.get(channelKey(projectId));
  listener(ch ? listPresence(ch) : []);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) {
      listeners.delete(projectId);
    }
  };
}

export async function bindOfficePresence(opts: {
  client: SupabaseClient;
  projectId: string;
  userId: string;
  displayName: string;
  avatarLook: AvatarLook;
  x: number;
  y: number;
  facing: OfficePresenceMeta["facing"];
  controlling: boolean;
}): Promise<RealtimeChannel | null> {
  const key = channelKey(opts.projectId);
  let channel = channels.get(key);
  if (!channel) {
    channel = opts.client.channel(key, {
      config: { presence: { key: opts.userId } },
    });
    channel.on("presence", { event: "sync" }, () => emit(opts.projectId));
    channel.on("presence", { event: "join" }, () => emit(opts.projectId));
    channel.on("presence", { event: "leave" }, () => emit(opts.projectId));
    await new Promise<void>((resolve) => {
      channel!.subscribe((status) => {
        if (status === "SUBSCRIBED") resolve();
      });
    });
    channels.set(key, channel);
  }

  await channel.track({
    userId: opts.userId,
    displayName: opts.displayName.trim() || "ユーザー",
    avatarLook: opts.avatarLook,
    x: opts.x,
    y: opts.y,
    facing: opts.facing,
    controlling: opts.controlling,
    updatedAt: Date.now(),
  } satisfies OfficePresenceMeta);

  emit(opts.projectId);
  return channel;
}

export async function updateOfficePresenceTrack(
  projectId: string,
  patch: Partial<OfficePresenceMeta> & { userId: string; displayName: string; avatarLook: AvatarLook },
) {
  const channel = channels.get(channelKey(projectId));
  if (!channel) return;
  await channel.track({
    userId: patch.userId,
    displayName: patch.displayName,
    avatarLook: patch.avatarLook,
    x: patch.x ?? 4,
    y: patch.y ?? 3,
    facing: patch.facing ?? "down",
    controlling: Boolean(patch.controlling),
    updatedAt: Date.now(),
  } satisfies OfficePresenceMeta);
}

export async function unbindOfficePresence(projectId: string, userId?: string) {
  const key = channelKey(projectId);
  const channel = channels.get(key);
  if (!channel) return;
  try {
    if (userId) await channel.untrack();
  } catch {
    /* ignore */
  }
  // Keep channel if others still listening; only remove when no listeners
  if (!listeners.get(projectId)?.size) {
    try {
      await channel.unsubscribe();
    } catch {
      /* ignore */
    }
    channels.delete(key);
  }
}
