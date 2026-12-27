"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { prefersReducedMotion } from "@/lib/ui/confetti";

const VEIL_IN_MS = 340;
const VEIL_OUT_MS = 420;

/**
 * アイデアタブ「育てる」と同じうっすらベール切替（色は薄いオレンジ）。
 * in: 0 → 0.88 / out: 0.88 → 0（画面差し替えはベールの裏で行う）
 */
export function SceneVeil({ phase, className = "z-[310]" }: { phase: "in" | "out"; className?: string }) {
  return (
    <motion.div
      key={phase === "in" ? "brief-veil-in" : "brief-veil-out"}
      className={`pointer-events-none fixed inset-0 bg-[#FFF4E8] ${className}`}
      initial={{ opacity: phase === "in" ? 0 : 0.88 }}
      animate={{ opacity: phase === "in" ? 0.88 : 0 }}
      transition={{
        duration: phase === "in" ? 0.34 : 0.4,
        ease: phase === "in" ? "easeInOut" : "easeOut",
      }}
      aria-hidden
    />
  );
}

/** ベールをかける → 裏で画面を差し替える → ベールを引く。かけている途中の呼び出しは無視する */
export function useSceneVeil(): { veil: ReactNode; runVeil: (swap: () => void) => void } {
  const [phase, setPhase] = useState<"idle" | "in" | "out">("idle");
  const timers = useRef<number[]>([]);
  const covering = useRef(false);

  useEffect(
    () => () => {
      for (const id of timers.current) window.clearTimeout(id);
      // 開発時の二重マウントでも、次から押せるように戻す
      timers.current = [];
      covering.current = false;
    },
    [],
  );

  const runVeil = useCallback((swap: () => void) => {
    if (covering.current) return;
    if (prefersReducedMotion()) {
      swap();
      return;
    }
    for (const id of timers.current) window.clearTimeout(id);
    covering.current = true;
    setPhase("in");
    timers.current = [
      window.setTimeout(() => {
        covering.current = false;
        swap();
        setPhase("out");
        timers.current = [window.setTimeout(() => setPhase("idle"), VEIL_OUT_MS)];
      }, VEIL_IN_MS),
    ];
  }, []);

  return {
    veil:
      phase === "idle"
        ? null
        : createPortal(<SceneVeil key={phase} phase={phase} className="z-[430]" />, document.body),
    runVeil,
  };
}
