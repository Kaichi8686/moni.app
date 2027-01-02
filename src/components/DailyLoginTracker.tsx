"use client";

import { useEffect } from "react";
import { recordUserActivity } from "@/lib/gamification/recordUserActivity";
import { todayKeyJapan } from "@/lib/projects/teamActivityStreak";
import { supabase } from "@/lib/supabase";

/** 活動記録 = ログインしてアプリを開いた日。1日1回（東京暦）だけ記録する */
export function DailyLoginTracker() {
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let uid: string | null = null;

    const record = () => {
      if (!uid) return;
      const key = `moni:login-day:${uid}`;
      const today = todayKeyJapan();
      try {
        if (window.localStorage.getItem(key) === today) return;
        window.localStorage.setItem(key, today);
      } catch {
        /* localStorage が使えなくても記録は続ける */
      }
      void recordUserActivity(client, uid, 1).catch(() => undefined);
    };

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      uid = session?.user.id ?? null;
      record();
    });
    const onVisible = () => {
      if (document.visibilityState === "visible") record();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      sub.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return null;
}
