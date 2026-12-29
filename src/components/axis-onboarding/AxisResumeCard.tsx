"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { hasIncompleteAxis, hasStartedAxis, loadBestAxisState } from "@/lib/axis-onboarding/storage";
import { AXIS_SYNC_EVENT, hydrateAxisState } from "@/lib/axis-onboarding/sync";
import { supabase, supabaseEnabled } from "@/lib/supabase";

type Props = {
  className?: string;
  variant?: "card" | "banner";
  showStartFallback?: boolean;
};

export function AxisResumeCard({
  className = "",
  variant = "card",
  showStartFallback = false,
}: Props) {
  const [mode, setMode] = useState<"loading" | "none" | "resume" | "start" | "pending">("loading");

  useEffect(() => {
    let cancelled = false;
    const check = (ownerId: string | null) => {
      if (cancelled) return;
      const state = loadBestAxisState(ownerId);
      if (state.why?.status === "pending") setMode("pending");
      else if (hasIncompleteAxis(state)) setMode("resume");
      else if (showStartFallback && !hasStartedAxis(state)) setMode("start");
      else if (showStartFallback) setMode("start");
      else setMode("none");
    };
    if (!supabaseEnabled || !supabase) {
      check(null);
      return;
    }
    let ownerId: string | null = null;
    const onSync = () => check(ownerId);
    window.addEventListener(AXIS_SYNC_EVENT, onSync);
    void supabase.auth.getSession().then(async ({ data }) => {
      ownerId = data.session?.user?.id ?? null;
      if (ownerId) await hydrateAxisState(ownerId);
      check(ownerId);
    });
    return () => {
      cancelled = true;
      window.removeEventListener(AXIS_SYNC_EVENT, onSync);
    };
  }, [showStartFallback]);

  if (mode === "loading" || mode === "none") {
    if (mode === "loading" && showStartFallback && variant === "card") {
      return <StartCard className={className} />;
    }
    if (mode === "none" && showStartFallback && variant === "card") {
      return <StartCard className={className} />;
    }
    return null;
  }

  if (mode === "start") return <StartCard className={className} />;

  if (mode === "pending") {
    return (
      <Link
        href="/idea?spark=axis"
        className={`mb-3 block shrink-0 rounded-2xl border border-[#EE7430]/30 bg-[#FFF7F2] p-3.5 ${className}`}
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--startup-accent)]">
          Axis
        </p>
        <p className="mt-1 text-sm font-semibold text-zinc-900">Whyの確定待ち</p>
        <p className="mt-1.5 text-sm font-semibold text-[var(--startup-accent)]">続きを開く →</p>
      </Link>
    );
  }

  if (variant === "banner") {
    return (
      <Link
        href="/idea?spark=axis"
        className={`block rounded-xl border border-[#EE7430]/30 bg-[#FFF7F2] px-3.5 py-3 text-sm transition active:scale-[0.99] ${className}`}
      >
        <p className="font-semibold text-[#1E2430]">根っこづくりの続きから</p>
        <p className="mt-0.5 text-[13px] text-[#6B7280]">置いた言葉から再開できます</p>
      </Link>
    );
  }

  return (
    <Link
      href="/idea?spark=axis"
      className={`mb-3 block shrink-0 overflow-hidden rounded-2xl border border-zinc-200 bg-gradient-to-br from-[#fafaf8] via-white to-[#fff4ef] p-3.5 shadow-sm transition active:scale-[0.99] ${className}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--startup-accent)]">
        Axis
      </p>
      <p className="mt-1 text-sm font-semibold text-zinc-900">根っこづくりの続きから</p>
      <p className="mt-1.5 text-sm font-semibold text-[var(--startup-accent)]">続きを開く →</p>
    </Link>
  );
}

function StartCard({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/idea?spark=axis"
      className={`mb-3 block shrink-0 overflow-hidden rounded-2xl border border-zinc-200 bg-gradient-to-br from-[#fafaf8] via-white to-[#fff4ef] p-3.5 shadow-sm transition active:scale-[0.99] ${className}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--startup-accent)]">
        Axis
      </p>
      <p className="mt-1 text-sm font-semibold text-zinc-900">
        根っこの一文をつくる
      </p>
      <p className="mt-1.5 text-sm font-semibold text-[var(--startup-accent)]">軸づくりを開く →</p>
    </Link>
  );
}
