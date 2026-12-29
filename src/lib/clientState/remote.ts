import { supabase, supabaseEnabled } from "@/lib/supabase";

export type ClientStateKind = "axis" | "why";

function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    error.code === "42703" ||
    /does not exist|schema cache/i.test(error.message ?? "")
  );
}

export async function readClientState(
  userId: string,
  kind: ClientStateKind,
): Promise<{ payload: unknown; missingTable: boolean; failed: boolean }> {
  if (!supabaseEnabled || !supabase || !userId) {
    return { payload: null, missingTable: false, failed: true };
  }
  const { data, error } = await supabase
    .from("user_client_states")
    .select("payload")
    .eq("user_id", userId)
    .eq("kind", kind)
    .maybeSingle();
  if (error) {
    return { payload: null, missingTable: isMissingTable(error), failed: !isMissingTable(error) };
  }
  return { payload: data?.payload ?? null, missingTable: false, failed: false };
}

export async function writeClientState(
  userId: string,
  kind: ClientStateKind,
  payload: unknown,
): Promise<boolean> {
  if (!supabaseEnabled || !supabase || !userId) return false;
  const { error } = await supabase.from("user_client_states").upsert(
    {
      user_id: userId,
      kind,
      payload,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,kind" },
  );
  return !error;
}
