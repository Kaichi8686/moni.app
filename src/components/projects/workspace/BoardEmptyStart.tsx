"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

const CARDS = [
  { bg: "#C9E7FF", x: -58, y: 10, rotate: -10 },
  { bg: "#FBD3E4", x: 58, y: 6, rotate: 9 },
  { bg: "#FFF3A3", x: 0, y: -6, rotate: -1 },
];

/** 何も置いていない作業スペースの真ん中。言葉は出さず、重なったカードが開く動きで誘う。押すと1枚目を置く */
export function BoardEmptyStart({ onStart }: { onStart: () => void }) {
  const { tx } = useI18n();
  const still = useReducedMotion();
  const spring = still ? { duration: 0 } : { type: "spring" as const, stiffness: 210, damping: 19 };

  return (
    <motion.button
      type="button"
      data-board-ui
      aria-label={tx("カードを置く", "Place a card")}
      onClick={onStart}
      className="pointer-events-auto relative h-40 w-60 rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
      whileTap={still ? undefined : { scale: 0.95 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: still ? 0 : 0.16 } }}
    >
      {CARDS.map((card, index) => (
        <motion.span
          key={card.bg}
          aria-hidden
          className="absolute left-1/2 top-1/2 -ml-12 -mt-11 flex h-[88px] w-24 items-center justify-center rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.06),0_10px_24px_rgba(0,0,0,0.1)]"
          style={{ backgroundColor: card.bg }}
          initial={{ opacity: 0, x: 0, y: 26, rotate: 0, scale: 0.8 }}
          animate={{ opacity: 1, x: card.x, y: card.y, rotate: card.rotate, scale: 1 }}
          transition={{ ...spring, delay: still ? 0 : 0.12 + index * 0.07 }}
        >
          {index === CARDS.length - 1 ? (
            <span className="moni-breathe flex h-10 w-10 items-center justify-center rounded-full bg-zinc-900 text-white">
              <Plus className="h-5 w-5" strokeWidth={2.4} />
            </span>
          ) : null}
        </motion.span>
      ))}
    </motion.button>
  );
}
