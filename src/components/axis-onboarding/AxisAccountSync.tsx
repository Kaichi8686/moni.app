"use client";

import { useEffect } from "react";
import { hydrateAxisState } from "@/lib/axis-onboarding/sync";
import { hydrateWhyState } from "@/lib/why/sync";
import { supabase, supabaseEnabled } from "@/lib/supabase";

/** ログイン中なら、この端末の根っこ/Why をアカウント側と揃える。 */
export function AxisAccountSync() {
  useEffect(() => {
    if (!supabaseEnabled || !supabase) return;
    const sync = (userId: string | null) => {
      if (!userId) return;
      void hydrateAxisState(userId);
      void hydrateWhyState(userId);
    };
    void supabase.auth.getSession().then(({ data }) => {
      sync(data.session?.user.id ?? null);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      sync(session?.user.id ?? null);
    });
    return () => {
      data.subscription.unsubscribe();
    };
  }, []);

  return null;
}
