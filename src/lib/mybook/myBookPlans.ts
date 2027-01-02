import type { SupabaseClient } from "@supabase/supabase-js";

export type MyBookPlan = {
  id: string;
  planDate: string;
  planTime: string;
  title: string;
};

const LOCAL_KEY = (userId: string) => `moni-mybook-plans-${userId}`;

function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205" || /does not exist|could not find the table/i.test(error.message ?? "");
}

function byDateTime(a: MyBookPlan, b: MyBookPlan) {
  return a.planDate.localeCompare(b.planDate) || a.planTime.localeCompare(b.planTime);
}

function readLocal(userId: string): MyBookPlan[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LOCAL_KEY(userId)) ?? "[]") as MyBookPlan[];
    return Array.isArray(parsed) ? parsed.sort(byDateTime) : [];
  } catch {
    return [];
  }
}

function writeLocal(userId: string, plans: MyBookPlan[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_KEY(userId), JSON.stringify(plans.slice(-1000)));
}

export async function loadMyBookPlans(client: SupabaseClient, userId: string): Promise<MyBookPlan[]> {
  const { data, error } = await client
    .from("my_book_plans")
    .select("id,plan_date,plan_time,title")
    .eq("user_id", userId)
    .order("plan_date", { ascending: true })
    .limit(1000);
  if (error) {
    if (isMissingTable(error)) return readLocal(userId);
    throw new Error(error.message);
  }
  return (data ?? [])
    .map((r) => ({
      id: r.id as string,
      planDate: String(r.plan_date).slice(0, 10),
      planTime: (r.plan_time as string) ?? "",
      title: (r.title as string) ?? "",
    }))
    .sort(byDateTime);
}

export async function addMyBookPlan(
  client: SupabaseClient,
  userId: string,
  input: Omit<MyBookPlan, "id">,
): Promise<void> {
  const { error } = await client
    .from("my_book_plans")
    .insert({ user_id: userId, plan_date: input.planDate, plan_time: input.planTime, title: input.title });
  if (!error) return;
  if (!isMissingTable(error)) throw new Error(error.message);
  const list = readLocal(userId);
  list.push({ ...input, id: crypto.randomUUID() });
  writeLocal(userId, list);
}

export async function deleteMyBookPlan(client: SupabaseClient, userId: string, id: string): Promise<void> {
  const { error } = await client.from("my_book_plans").delete().eq("user_id", userId).eq("id", id);
  if (!error) return;
  if (!isMissingTable(error)) throw new Error(error.message);
  writeLocal(userId, readLocal(userId).filter((p) => p.id !== id));
}
