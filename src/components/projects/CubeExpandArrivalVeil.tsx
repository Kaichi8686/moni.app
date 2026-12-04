"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { takeExpandColor } from "@/lib/projects/cubeExpand";

/** Fades out the cube-expand color after navigating into a project workspace. */
export function CubeExpandArrivalVeil() {
  const [color, setColor] = useState<string | null>(() =>
    typeof window !== "undefined" ? takeExpandColor() : null,
  );

  if (!color) return null;

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[80]"
      style={{ background: color }}
      initial={{ opacity: 1 }}
      animate={{ opacity: 0 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1], delay: 0.05 }}
      onAnimationComplete={() => setColor(null)}
    />
  );
}
