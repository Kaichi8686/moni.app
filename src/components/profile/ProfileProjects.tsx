"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { supabase } from "@/lib/supabase";

type Item = { id: string; name: string };

export function ProfileProjects({ userId, isOwnProfile }: { userId: string; isOwnProfile: boolean }) {
  const { tx } = useI18n();
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!supabase) return;
      const { data: mems } = await supabase.from("project_members").select("project_id").eq("user_id", userId);
      const ids = (mems ?? []).map((m: { project_id: string }) => m.project_id);
      if (!ids.length) {
        if (!cancelled) setItems([]);
        return;
      }
      const { data } = await supabase.from("projects").select("id,name").in("id", ids).limit(20);
      if (!cancelled) setItems((data ?? []) as Item[]);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (items === null) return null;
  if (!items.length && !isOwnProfile) return null;

  return (
    <section className="flex flex-col gap-2.5 rounded-2xl border border-[#e1e6ec] bg-white px-4 py-3.5">
      <div className="flex items-center justify-between">
        <h2 className="text-[14px] font-bold text-[#1B2430]">{tx("参加中のプロジェクト", "Projects")}</h2>
        {isOwnProfile ? (
          <Link href="/projects" className="inline-flex min-h-[44px] items-center text-[12px] text-[#1F3A5F] hover:underline">
            {tx("すべて見る", "See all")}
          </Link>
        ) : null}
      </div>
      {items.length ? (
        <div className="grid grid-cols-2 gap-2">
          {items.slice(0, 4).map((p) => (
            <Link
              key={p.id}
              href={`/projects/${p.id}/overview`}
              className="truncate rounded-xl border border-[#E3E8EF] px-3 py-2.5 text-[13px] font-bold text-[#1B2430] hover:bg-[#f7f9fb]"
            >
              {p.name}
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-[13px] text-[#5B6675]">{tx("まだ参加しているプロジェクトはありません", "No projects yet")}</p>
      )}
    </section>
  );
}
