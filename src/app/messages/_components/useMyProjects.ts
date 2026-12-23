"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type ProjectOption = { id: string; name: string };

/** 自分が作った、または参加しているプロジェクト。読み込み中は null */
export function useMyProjects(userId: string): ProjectOption[] | null {
  const [projects, setProjects] = useState<ProjectOption[] | null>(null);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let cancelled = false;
    void (async () => {
      const [{ data: owned }, { data: memberships }] = await Promise.all([
        client.from("projects").select("id, name").eq("owner_id", userId),
        client.from("project_members").select("project_id").eq("user_id", userId),
      ]);
      const byId = new Map((owned ?? []).map((p) => [p.id as string, p as ProjectOption]));
      const rest = (memberships ?? []).map((m) => m.project_id as string).filter((id) => !byId.has(id));
      if (rest.length) {
        const { data: joined } = await client.from("projects").select("id, name").in("id", rest);
        for (const p of joined ?? []) byId.set(p.id as string, p as ProjectOption);
      }
      if (!cancelled) setProjects([...byId.values()]);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return projects;
}
