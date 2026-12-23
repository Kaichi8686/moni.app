"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AxisOnboardingApp } from "@/components/axis-onboarding/AxisOnboardingApp";
import { resolveAxisReady } from "@/lib/axis-onboarding/resolveAxisReady";
import { supabase, supabaseEnabled } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";

function shouldBypassAxis(pathname: string): boolean {
  if (pathname === "/login" || pathname.startsWith("/login/")) return true;
  if (pathname.startsWith("/dev")) return true;
  if (pathname.startsWith("/shift")) return true;
  if (pathname.startsWith("/bunkasai")) return true;
  if (pathname.startsWith("/auth")) return true;
  if (pathname.startsWith("/api")) return true;
  return false;
}

/**
 * ログイン後・初期設定のあと、軸が未確定ならアプリ本体の前に軸決めを出す。
 * 一度決めた軸はやり直さない。
 */
export function AxisGate({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/";
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!supabaseEnabled);
  const [axisReady, setAxisReady] = useState<boolean | null>(null);

  const bypass = shouldBypassAxis(pathname);

  useEffect(() => {
    if (!supabase || !supabaseEnabled) return;
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      setSession(data.session ?? null);
      setAuthReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setAuthReady(true);
      setAxisReady(next ? null : true);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (bypass || !authReady) return;
    if (supabaseEnabled && !session) return;
    let cancelled = false;
    const ownerId = session?.user.id ?? null;
    void resolveAxisReady(supabase, ownerId).then((ready) => {
      if (!cancelled) setAxisReady(ready);
    });
    return () => {
      cancelled = true;
    };
  }, [authReady, bypass, session]);

  if (bypass || !authReady) {
    return <>{children}</>;
  }

  if (supabaseEnabled && !session) {
    return <>{children}</>;
  }

  if (axisReady === null) {
    return <main className="min-h-[100dvh] bg-[#f6f5f2]" aria-busy="true" />;
  }

  if (!axisReady) {
    return (
      <AxisOnboardingApp
        required
        onExit={() => {
          setAxisReady(true);
        }}
      />
    );
  }

  return <>{children}</>;
}
