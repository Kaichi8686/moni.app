"use client";

import confetti from "canvas-confetti";

/** 完了時の軽いフィードバック（モーション軽減は呼び出し側で判定してもよい） */
export function burstCelebration(options: { /** 全画面の上に出すとき */ zIndex?: number } = {}): void {
  if (typeof window === "undefined") return;
  void confetti({
    particleCount: 90,
    spread: 62,
    startVelocity: 36,
    ticks: 110,
    gravity: 1.05,
    origin: { y: 0.72 },
    ...(options.zIndex ? { zIndex: options.zIndex } : {}),
    colors: ["#FF5C35", "#FFB347", "#7CB342", "#42A5F5", "#FFF3D6"],
  });
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
}
