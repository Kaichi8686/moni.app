"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  centerScreenOrigin,
  coverScaleForOrigin,
  type CubeExpandOrigin,
} from "@/lib/projects/cubeExpand";

const EASE_IN_OUT = [0.45, 0.05, 0.2, 1] as const;

type Props = {
  open: boolean;
  color: string;
  /** Fires once when the burst has covered the screen. */
  onCovered: () => void;
  /** Keep the full-bleed color on screen after cover (until open=false). */
  holdCover?: boolean;
};

function prefersReducedMotionNow() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
  );
}

/**
 * Solid color burst from the screen center (no flat plus graphic).
 * Used for both create and existing-project open transitions.
 */
export function CubeCenterExpandBurst({ open, color, onCovered, holdCover = true }: Props) {
  return (
    <AnimatePresence>
      {open ? (
        <BurstSession key="cube-burst" color={color} onCovered={onCovered} holdCover={holdCover} />
      ) : null}
    </AnimatePresence>
  );
}

function BurstSession({
  color,
  onCovered,
  holdCover,
}: {
  color: string;
  onCovered: () => void;
  holdCover: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const reduce = reduceMotion ?? prefersReducedMotionNow();
  const [origin] = useState<CubeExpandOrigin>(() => centerScreenOrigin());
  const [phase, setPhase] = useState<"expand" | "covered">(reduce ? "covered" : "expand");
  const coveredRef = useRef(false);
  const onCoveredRef = useRef(onCovered);

  useEffect(() => {
    onCoveredRef.current = onCovered;
  }, [onCovered]);

  useEffect(() => {
    if (phase !== "covered" || coveredRef.current) return;
    coveredRef.current = true;
    onCoveredRef.current();
  }, [phase]);

  useEffect(() => {
    if (reduce) return;
    const t = window.setTimeout(() => setPhase("covered"), 520);
    return () => window.clearTimeout(t);
  }, [reduce]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const coverScale = coverScaleForOrigin(origin);
  const gradient = `radial-gradient(circle at 42% 32%, ${lighten(color, 0.22)} 0%, ${color} 55%, ${darken(color, 0.12)} 100%)`;

  if (reduce) {
    return (
      <motion.div
        className="pointer-events-none fixed inset-0 z-[60]"
        style={{ background: color }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      />
    );
  }

  return (
    <motion.div
      className="pointer-events-none fixed inset-0 z-[60]"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
    >
      {phase === "expand" || holdCover ? (
        <motion.div
          aria-hidden
          className="absolute overflow-hidden"
          style={{
            left: origin.x,
            top: origin.y,
            width: origin.size,
            height: origin.size,
            marginLeft: -origin.size / 2,
            marginTop: -origin.size / 2,
            background: gradient,
            borderRadius: origin.size * 0.22,
            willChange: "transform",
            WebkitBackfaceVisibility: "hidden",
            backfaceVisibility: "hidden",
          }}
          initial={{ scale: 0.35, opacity: 0.92 }}
          animate={{ scale: coverScale, opacity: 1 }}
          transition={{ duration: 0.5, ease: EASE_IN_OUT }}
        />
      ) : null}

      {phase === "covered" && holdCover ? (
        <motion.div
          aria-hidden
          className="absolute inset-0"
          style={{ background: gradient }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.12 }}
        />
      ) : null}
    </motion.div>
  );
}

function lighten(hex: string, amount: number) {
  const { r, g, b } = parseHex(hex);
  return `rgb(${Math.round(r + (255 - r) * amount)}, ${Math.round(g + (255 - g) * amount)}, ${Math.round(b + (255 - b) * amount)})`;
}

function darken(hex: string, amount: number) {
  const { r, g, b } = parseHex(hex);
  return `rgb(${Math.round(r * (1 - amount))}, ${Math.round(g * (1 - amount))}, ${Math.round(b * (1 - amount))})`;
}

function parseHex(hex: string) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return {
    r: parseInt(full.slice(0, 2), 16) || 0,
    g: parseInt(full.slice(2, 4), 16) || 0,
    b: parseInt(full.slice(4, 6), 16) || 0,
  };
}
