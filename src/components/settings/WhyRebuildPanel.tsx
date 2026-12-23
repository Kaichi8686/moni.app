"use client";

import { useEffect, useState } from "react";
import { loadBestAxisState, statementLine } from "@/lib/axis-onboarding/storage";
import { supabase, supabaseEnabled } from "@/lib/supabase";

export function WhyRebuildPanel() {
  const [ready, setReady] = useState(false);
  const [line, setLine] = useState("");

  useEffect(() => {
    const load = (uid: string | null) => {
      const state = loadBestAxisState(uid);
      if (state.why?.status !== "confirmed") {
        setReady(false);
        return;
      }
      setReady(true);
      setLine(statementLine(state.why));
    };
    load(null);
    if (!supabaseEnabled || !supabase) return;
    void supabase.auth.getSession().then(({ data }) => load(data.session?.user?.id ?? null));
  }, []);

  if (!ready) return null;

  return (
    <div className="border-t border-[#E5E7EB] px-4 py-4 sm:px-6">
      <p className="text-[12px] text-[#9CA3AF]">軸</p>
      <p className="mt-1 text-[14px] leading-relaxed text-[#1A1A1A]">{line}</p>
      <p className="mt-1 text-[12px] text-[#6B7280]">軸は最初に一度だけ決めます。</p>
    </div>
  );
}
