import { supabase, supabaseEnabled } from "@/lib/supabase";

/**
 * 軸・Why・Shape などの localStorage 状態を Supabase に同期し、
 * PC とスマホなど別端末でも同じ進み具合を見られるようにする。
 */

const PREFIXES = ["moni.axis.v1:", "moni.why.v3:", "moni.shape.v2:"] as const;
const TS_PREFIX = "moni.cloud.ts:";

function syncedKeys(userId: string): string[] {
  return PREFIXES.map((p) => `${p}${userId}`);
}

function isSyncedKey(key: string): string | null {
  for (const p of PREFIXES) {
    if (key.startsWith(p)) {
      const id = key.slice(p.length);
      return id && id !== "guest" ? id : null;
    }
  }
  return null;
}

function localTs(key: string): number {
  const raw = window.localStorage.getItem(TS_PREFIX + key);
  const n = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(n) ? n : 0;
}

const pending = new Map<string, ReturnType<typeof setTimeout>>();

async function upsert(userId: string, key: string): Promise<void> {
  if (!supabase) return;
  const raw = window.localStorage.getItem(key);
  if (!raw) return;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return;
  }
  const updatedAt =
    window.localStorage.getItem(TS_PREFIX + key) ?? new Date().toISOString();
  await supabase
    .from("user_app_state")
    .upsert(
      { user_id: userId, key, value, updated_at: updatedAt },
      { onConflict: "user_id,key" },
    );
}

/** save 直後に呼ぶ。ユーザーのキーなら少し待ってからクラウドへ送る。 */
export function markLocalStateChanged(key: string): void {
  if (typeof window === "undefined") return;
  const userId = isSyncedKey(key);
  if (!userId) return;
  window.localStorage.setItem(TS_PREFIX + key, new Date().toISOString());
  if (!supabaseEnabled || !supabase) return;
  const prev = pending.get(key);
  if (prev) clearTimeout(prev);
  pending.set(
    key,
    setTimeout(() => {
      pending.delete(key);
      void upsert(userId, key).catch(() => {});
    }, 600),
  );
}

const pulls = new Map<string, Promise<void>>();

async function doPull(userId: string): Promise<void> {
  if (!supabase) return;
  const keys = syncedKeys(userId);
  const { data, error } = await supabase
    .from("user_app_state")
    .select("key, value, updated_at")
    .eq("user_id", userId)
    .in("key", keys);
  if (error) return;
  const remote = new Map<string, { value: unknown; updated_at: string }>();
  for (const row of data ?? []) {
    remote.set(row.key as string, row as { value: unknown; updated_at: string });
  }
  for (const key of keys) {
    const r = remote.get(key);
    const hasLocal = window.localStorage.getItem(key) != null;
    const lts = localTs(key);
    const rts = r ? Date.parse(r.updated_at) || 0 : 0;
    if (r && (!hasLocal || rts > lts)) {
      window.localStorage.setItem(key, JSON.stringify(r.value));
      window.localStorage.setItem(TS_PREFIX + key, r.updated_at);
    } else if (hasLocal && (!r || lts > rts)) {
      // 既存端末のデータを初回アップロード
      if (!lts) window.localStorage.setItem(TS_PREFIX + key, new Date().toISOString());
      await upsert(userId, key).catch(() => {});
    }
  }
}

/** ログインユーザーのクラウド状態を localStorage に取り込む（タイムアウト付き）。 */
export async function pullCloudState(userId: string | null | undefined): Promise<void> {
  if (typeof window === "undefined" || !userId || !supabaseEnabled || !supabase) return;
  let p = pulls.get(userId);
  if (!p) {
    p = doPull(userId).catch(() => {});
    pulls.set(userId, p);
  }
  await Promise.race([p, new Promise<void>((res) => setTimeout(res, 4000))]);
}
