"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  hasIncompleteShape,
  hasSavedSeed,
  loadShapeState,
} from "@/lib/shape/storage";
import { loadBestWhyState } from "@/lib/why/storage";
import { WHY_SYNC_EVENT, hydrateWhyState } from "@/lib/why/sync";
import { supabase, supabaseEnabled } from "@/lib/supabase";

type Props = {
  className?: string;
  variant?: "card" | "banner";
};

type Mode = "none" | "resume" | "seed" | "start" | "review";

export function ShapeResumeCard({ className = "", variant = "banner" }: Props) {
  const [mode, setMode] = useState<Mode>("none");

  useEffect(() => {
    let cancelled = false;
    const check = (ownerId: string | null) => {
      if (cancelled) return;
      const why = loadBestWhyState(ownerId);
      const shape = loadShapeState(ownerId);
      if (!why.statement?.confirmedAt) {
        setMode("none");
        return;
      }
      if (hasIncompleteShape(shape) || shape?.phase === "deferred") {
        setMode(shape?.phase === "deferred" ? "seed" : "resume");
        return;
      }
      if (hasSavedSeed(shape)) {
        // 確定後も何度でも見直す・やり直せる
        setMode("review");
        return;
      }
      setMode("start");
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

  if (mode === "none") return null;

  const href = "/idea?spark=shape";
  const title =
    mode === "resume"
      ? "How / What の続きから"
      : mode === "seed"
        ? "種を書く"
        : mode === "review"
          ? "3つの輪を見る・やり直す"
          : "How と What へ進む";
  const sub =
    mode === "resume"
      ? "保存したところから再開できます"
      : mode === "seed"
        ? "作りたいものの種を、一行で書けます"
        : mode === "review"
          ? "軸・How・種の確認や、最初からのやり直しができます"
          : "軸の次に、実行の仕方と種を考えます";

  if (variant === "banner") {
    return (
      <Link
        href={href}
        className={`mt-2 block rounded-xl border border-[#EE7430]/30 bg-[#FFF7F2] px-3.5 py-3 text-sm transition active:scale-[0.99] ${className}`}
      >
        <p className="font-semibold text-[#1E2430]">{title}</p>
        <p className="mt-0.5 text-[13px] text-[#6B7280]">{sub}</p>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      className={`mb-3 block shrink-0 overflow-hidden rounded-2xl border border-zinc-200 bg-gradient-to-br from-[#fafaf8] via-white to-[#fff4ef] p-3.5 shadow-sm transition active:scale-[0.99] ${className}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--startup-accent)]">
        Shape
      </p>
      <p className="mt-1 text-sm font-semibold text-zinc-900">{title}</p>
      <p className="mt-1.5 text-sm font-semibold text-[var(--startup-accent)]">開く →</p>
    </Link>
  );
}
