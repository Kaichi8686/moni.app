"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { hasIncompleteWhy } from "@/lib/why/steps";
import { loadWhyState } from "@/lib/why/storage";
import { WHY_SYNC_EVENT, hydrateWhyState } from "@/lib/why/sync";
import { supabase, supabaseEnabled } from "@/lib/supabase";

type Props = {
  className?: string;
  /** banner: アイデアタブ上の細い案内 / card: ホーム・発見の入口 */
  variant?: "card" | "banner";
  /** card のとき、未完了でなければ通常の Why 開始カードを出す */
  showStartFallback?: boolean;
};

export function WhyResumeCard({
  className = "",
  variant = "card",
  showStartFallback = false,
}: Props) {
  const [incomplete, setIncomplete] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const check = (ownerId: string | null) => {
      if (cancelled) return;
      setIncomplete(hasIncompleteWhy(loadWhyState(ownerId)));
      setReady(true);
    };
    if (!supabaseEnabled || !supabase) {
      check(null);
      return;
    }
    let ownerId: string | null = null;
    const onSync = () => check(ownerId);
    window.addEventListener(WHY_SYNC_EVENT, onSync);
    void supabase.auth.getSession().then(async ({ data }) => {
      ownerId = data.session?.user?.id ?? null;
      if (ownerId) await hydrateWhyState(ownerId);
      check(ownerId);
    });
    return () => {
      cancelled = true;
      window.removeEventListener(WHY_SYNC_EVENT, onSync);
    };
  }, []);

  if (!ready) {
    if (showStartFallback && variant === "card") {
      return <WhyStartCard className={className} />;
    }
    return null;
  }

  if (!incomplete) {
    if (showStartFallback && variant === "card") {
      return <WhyStartCard className={className} />;
    }
    return null;
  }

  if (variant === "banner") {
    return (
      <Link
        href="/idea?spark=why"
        className={`block rounded-xl border border-[#EE7430]/30 bg-[#FFF7F2] px-3.5 py-3 text-sm transition active:scale-[0.99] ${className}`}
      >
        <p className="font-semibold text-[#1E2430]">軸づくりの続きから</p>
        <p className="mt-0.5 text-[13px] text-[#6B7280]">保存したところから再開できます</p>
      </Link>
    );
  }

  return (
    <Link
      href="/idea?spark=why"
      className={`mb-3 block shrink-0 overflow-hidden rounded-2xl border border-zinc-200 bg-gradient-to-br from-[#fafaf8] via-white to-[#fff4ef] p-3.5 shadow-sm transition active:scale-[0.99] ${className}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--startup-accent)]">
        Why
      </p>
      <p className="mt-1 text-sm font-semibold text-zinc-900">軸づくりの続きから</p>
      <p className="mt-1.5 text-sm font-semibold text-[var(--startup-accent)]">続きを開く →</p>
    </Link>
  );
}

function WhyStartCard({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/idea?spark=why"
      className={`mb-3 block shrink-0 overflow-hidden rounded-2xl border border-zinc-200 bg-gradient-to-br from-[#fafaf8] via-white to-[#fff4ef] p-3.5 shadow-sm transition active:scale-[0.99] ${className}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--startup-accent)]">
        Why
      </p>
      <p className="mt-1 text-sm font-semibold text-zinc-900">
        Why → How → What で、自分の軸をつくる
      </p>
      <p className="mt-1.5 text-sm font-semibold text-[var(--startup-accent)]">軸づくりを開く →</p>
    </Link>
  );
}
