import type { SupabaseClient } from "@supabase/supabase-js";
import {
  decidedAxisLine,
  isAxisReady,
  loadBestAxisState,
  restoreDecidedAxis,
} from "@/lib/axis-onboarding/storage";
import { loadProfileAxisLine, saveProfileAxisLine } from "@/lib/profile/profileData";

/** 端末の確定済み軸、なければプロフィールの一文で判定する */
export async function resolveAxisReady(
  client: SupabaseClient | null,
  ownerId: string | null,
): Promise<boolean> {
  const local = loadBestAxisState(ownerId);
  if (isAxisReady(local)) {
    const line = decidedAxisLine(ownerId);
    if (client && ownerId && line) {
      void saveProfileAxisLine(client, ownerId, line);
    }
    return true;
  }
  if (local.why?.status === "confirmed") return false;
  if (!client || !ownerId) return false;
  const remote = await loadProfileAxisLine(client, ownerId);
  if (!remote) return false;
  restoreDecidedAxis(remote, ownerId);
  return true;
}
