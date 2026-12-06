import type { SupabaseClient } from "@supabase/supabase-js";
import {
  LOCAL_AVATAR_LOOK_KEY,
  LOCAL_OFFICE_KEY,
  OFFICE_SHOP_CATALOG,
} from "@/lib/project-office/constants";
import { DEFAULT_AVATAR_LOOK, normalizeAvatarLook } from "@/lib/project-office/avatarLooks";
import { expansionLevelForPoints } from "@/lib/project-office/expansion";
import type {
  AvatarLook,
  OfficeItemId,
  PlacedOfficeItem,
  ProjectOfficeState,
} from "@/lib/project-office/types";

type LocalOfficeMap = Record<string, ProjectOfficeState>;

function isMissingSchema(err: { message?: string; code?: string } | null | undefined): boolean {
  const m = (err?.message ?? "").toLowerCase();
  return (
    m.includes("does not exist") ||
    m.includes("42p01") ||
    m.includes("42703") ||
    m.includes("schema cache") ||
    m.includes("avatar_look") ||
    m.includes("project_offices") ||
    m.includes("total_earned")
  );
}

function emptyOffice(projectId: string): ProjectOfficeState {
  return {
    projectId,
    points: 0,
    totalEarned: 0,
    expansionLevel: 0,
    purchasedItems: [],
    placedItems: [],
    updatedAt: new Date().toISOString(),
  };
}

function readLocalMap(): LocalOfficeMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(LOCAL_OFFICE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as LocalOfficeMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalMap(map: LocalOfficeMap) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCAL_OFFICE_KEY, JSON.stringify(map));
  } catch {
    /* ignore quota */
  }
}

function normalizeItemId(id: unknown): OfficeItemId | null {
  if (typeof id !== "string") return null;
  return OFFICE_SHOP_CATALOG.some((item) => item.id === id) ? (id as OfficeItemId) : null;
}

function normalizePlaced(raw: unknown): PlacedOfficeItem[] {
  if (!Array.isArray(raw)) return [];
  const out: PlacedOfficeItem[] = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    const itemId = normalizeItemId(r.itemId);
    if (!itemId) continue;
    const id = typeof r.id === "string" && r.id ? r.id : crypto.randomUUID();
    const x = typeof r.x === "number" ? r.x : 0;
    const y = typeof r.y === "number" ? r.y : 0;
    out.push({ id, itemId, x, y });
  }
  return out;
}

function spentPoints(purchased: OfficeItemId[]): number {
  return OFFICE_SHOP_CATALOG
    .filter((item) => purchased.includes(item.id))
    .reduce((sum, item) => sum + item.cost, 0);
}

function normalizeOffice(projectId: string, raw: Record<string, unknown> | null): ProjectOfficeState {
  if (!raw) return emptyOffice(projectId);
  const purchased = Array.isArray(raw.purchased_items)
    ? ((raw.purchased_items as unknown[]).map(normalizeItemId).filter(Boolean) as OfficeItemId[])
    : Array.isArray(raw.purchasedItems)
      ? ((raw.purchasedItems as unknown[]).map(normalizeItemId).filter(Boolean) as OfficeItemId[])
      : [];
  const points = Math.max(0, Number(raw.points) || 0);
  const explicitTotal = Number(raw.total_earned ?? raw.totalEarned);
  const totalEarned = Math.max(
    Number.isFinite(explicitTotal) ? explicitTotal : 0,
    points + spentPoints(purchased),
  );
  return {
    projectId,
    points,
    totalEarned,
    expansionLevel: Math.max(
      Number(raw.expansion_level) || 0,
      Number(raw.expansionLevel) || 0,
      expansionLevelForPoints(totalEarned),
    ),
    purchasedItems: purchased,
    placedItems: normalizePlaced(raw.placed_items ?? raw.placedItems),
    updatedAt:
      (typeof raw.updated_at === "string" && raw.updated_at) ||
      (typeof raw.updatedAt === "string" && raw.updatedAt) ||
      new Date().toISOString(),
  };
}

export function loadLocalOffice(projectId: string): ProjectOfficeState {
  const map = readLocalMap();
  return normalizeOffice(projectId, (map[projectId] as unknown as Record<string, unknown>) ?? null);
}

export function saveLocalOffice(state: ProjectOfficeState) {
  const map = readLocalMap();
  map[state.projectId] = state;
  writeLocalMap(map);
}

export async function loadProjectOffice(
  client: SupabaseClient | null,
  projectId: string,
): Promise<ProjectOfficeState> {
  const local = loadLocalOffice(projectId);
  if (!client) return local;

  const { data, error } = await client
    .from("project_offices")
    .select("*")
    .eq("project_id", projectId)
    .maybeSingle();

  if (error) {
    if (isMissingSchema(error)) return local;
    return local;
  }

  if (!data) {
    if (local.totalEarned > 0 || local.purchasedItems.length > 0) return local;
    return emptyOffice(projectId);
  }

  const remote = normalizeOffice(projectId, data as Record<string, unknown>);
  const purchased = Array.from(new Set([...remote.purchasedItems, ...local.purchasedItems]));
  const totalEarned = Math.max(remote.totalEarned, local.totalEarned);
  const points = Math.max(remote.points, local.points, totalEarned - spentPoints(purchased));
  const placed =
    remote.placedItems.length >= local.placedItems.length ? remote.placedItems : local.placedItems;
  const merged: ProjectOfficeState = {
    projectId,
    points,
    totalEarned,
    expansionLevel: expansionLevelForPoints(totalEarned),
    purchasedItems: purchased,
    placedItems: placed,
    updatedAt: new Date().toISOString(),
  };
  saveLocalOffice(merged);
  return merged;
}

async function upsertRemote(client: SupabaseClient, state: ProjectOfficeState): Promise<boolean> {
  const row = {
    project_id: state.projectId,
    points: state.points,
    expansion_level: expansionLevelForPoints(state.totalEarned),
    purchased_items: state.purchasedItems,
    placed_items: state.placedItems,
    updated_at: new Date().toISOString(),
  };
  // total_earned 列が無い環境でも動くよう、まずフル upsert、失敗時は列なしで再試行
  const withTotal = { ...row, total_earned: state.totalEarned };
  let { error } = await client.from("project_offices").upsert(withTotal, { onConflict: "project_id" });
  if (error && /total_earned|42703|schema cache/i.test(error.message)) {
    ({ error } = await client.from("project_offices").upsert(row, { onConflict: "project_id" }));
  }
  if (error) {
    if (!isMissingSchema(error)) {
      console.warn("[project-office] upsert failed", error.message);
    }
    return false;
  }
  return true;
}

export async function awardOfficePoints(
  client: SupabaseClient | null,
  projectId: string,
  amount: number,
): Promise<ProjectOfficeState> {
  const current = await loadProjectOffice(client, projectId);
  if (amount <= 0) return current;
  const totalEarned = current.totalEarned + amount;
  const next: ProjectOfficeState = {
    ...current,
    points: current.points + amount,
    totalEarned,
    expansionLevel: expansionLevelForPoints(totalEarned),
    updatedAt: new Date().toISOString(),
  };
  saveLocalOffice(next);
  if (client) await upsertRemote(client, next);
  return next;
}

export async function purchaseOfficeItem(
  client: SupabaseClient | null,
  projectId: string,
  itemId: OfficeItemId,
): Promise<{ ok: true; state: ProjectOfficeState } | { ok: false; reason: string }> {
  const catalog = OFFICE_SHOP_CATALOG.find((item) => item.id === itemId);
  if (!catalog) return { ok: false, reason: "unknown_item" };

  const current = await loadProjectOffice(client, projectId);
  if (current.purchasedItems.includes(itemId)) {
    return { ok: false, reason: "already_owned" };
  }
  if (current.points < catalog.cost) {
    return { ok: false, reason: "insufficient_points" };
  }
  const level = expansionLevelForPoints(current.totalEarned);
  if (level < catalog.minLevel) {
    return { ok: false, reason: "level_locked" };
  }

  const placeX = 2 + (current.placedItems.length % Math.max(3, level + 3));
  const placeY = 2 + Math.floor(current.placedItems.length / Math.max(3, level + 3));
  const placed: PlacedOfficeItem = {
    id: crypto.randomUUID(),
    itemId,
    x: placeX,
    y: placeY,
  };

  const next: ProjectOfficeState = {
    ...current,
    points: current.points - catalog.cost,
    expansionLevel: level,
    purchasedItems: [...current.purchasedItems, itemId],
    placedItems: [...current.placedItems, placed],
    updatedAt: new Date().toISOString(),
  };

  saveLocalOffice(next);
  if (client) await upsertRemote(client, next);
  return { ok: true, state: next };
}

export function lifetimeOfficePoints(state: ProjectOfficeState): number {
  return state.totalEarned;
}

export function loadLocalAvatarLook(userId: string | null): AvatarLook {
  if (typeof window === "undefined" || !userId) return DEFAULT_AVATAR_LOOK;
  try {
    const raw = localStorage.getItem(`${LOCAL_AVATAR_LOOK_KEY}:${userId}`);
    if (!raw) return DEFAULT_AVATAR_LOOK;
    return normalizeAvatarLook(JSON.parse(raw));
  } catch {
    return DEFAULT_AVATAR_LOOK;
  }
}

export function saveLocalAvatarLook(userId: string, look: AvatarLook) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`${LOCAL_AVATAR_LOOK_KEY}:${userId}`, JSON.stringify(look));
  } catch {
    /* ignore */
  }
}

export async function loadAvatarLook(
  client: SupabaseClient | null,
  userId: string,
): Promise<AvatarLook> {
  const local = loadLocalAvatarLook(userId);
  if (!client) return local;
  const { data, error } = await client
    .from("profiles")
    .select("avatar_look")
    .eq("id", userId)
    .maybeSingle();
  if (error || !data) {
    if (error && !isMissingSchema(error)) {
      console.warn("[project-office] avatar_look load", error.message);
    }
    return local;
  }
  const look = normalizeAvatarLook((data as { avatar_look?: unknown }).avatar_look);
  saveLocalAvatarLook(userId, look);
  return look;
}

export async function saveAvatarLook(
  client: SupabaseClient | null,
  userId: string,
  look: AvatarLook,
): Promise<AvatarLook> {
  const normalized = normalizeAvatarLook(look);
  saveLocalAvatarLook(userId, normalized);
  if (!client) return normalized;
  const { error } = await client
    .from("profiles")
    .update({ avatar_look: normalized })
    .eq("id", userId);
  if (error && !isMissingSchema(error)) {
    console.warn("[project-office] avatar_look save", error.message);
  }
  return normalized;
}
