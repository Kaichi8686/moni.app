"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  CREATE_CUBE_COLOR,
  coverScaleForOrigin,
  defaultCreateOrigin,
  type CreateExpandOrigin,
} from "@/lib/projects/createExpandOrigin";

type Phase = "press" | "expand" | "form" | "closing";

type Props = {
  open: boolean;
  origin: CreateExpandOrigin | null;
  onClose: () => void;
  /** When true, skip the expand morph (e.g. deep-link ?create=1). */
  skipExpand?: boolean;
  children: ReactNode;
};

const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const EASE_IN_OUT = [0.45, 0.05, 0.2, 1] as const;

function prefersReducedMotionNow() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
  );
}

/**
 * Duolingo-style expand: orange plus box grows into a full-screen wash, then
 * the create sheet settles on top. Children keep existing create/save UI.
 */
export function CreateProjectExpandOverlay({
  open,
  origin,
  onClose,
  skipExpand = false,
  children,
}: Props) {
  return (
    <AnimatePresence>
      {open ? (
        <CreateExpandSession
          key="create-expand-session"
          origin={origin}
          onClose={onClose}
          skipExpand={skipExpand}
        >
          {children}
        </CreateExpandSession>
      ) : null}
    </AnimatePresence>
  );
}

function CreateExpandSession({
  origin,
  onClose,
  skipExpand,
  children,
}: {
  origin: CreateExpandOrigin | null;
  onClose: () => void;
  skipExpand: boolean;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const reduce = reduceMotion ?? prefersReducedMotionNow();
  const skipMorph = Boolean(reduce || skipExpand);

  const [phase, setPhase] = useState<Phase>(() => (skipMorph ? "form" : "press"));
  /** During close: lift dim first, then shrink — avoids a bright flash. */
  const [closeShrink, setCloseShrink] = useState(false);
  const [liveOrigin] = useState<CreateExpandOrigin>(() => origin ?? defaultCreateOrigin());
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    if (phase === "press" || phase === "expand") return;
    if (skipMorph) {
      onCloseRef.current();
      return;
    }
    closingRef.current = true;
    setCloseShrink(false);
    setPhase("closing");
  }, [phase, skipMorph]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") requestClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestClose]);

  useEffect(() => {
    if (skipMorph) return;
    if (phase !== "press") return;
    const t = window.setTimeout(() => setPhase("expand"), 150);
    return () => window.clearTimeout(t);
  }, [phase, skipMorph]);

  useEffect(() => {
    if (skipMorph) return;
    if (phase !== "expand") return;
    const t = window.setTimeout(() => setPhase("form"), 560);
    return () => window.clearTimeout(t);
  }, [phase, skipMorph]);

  useEffect(() => {
    if (phase !== "closing" || skipMorph) return;
    const t = window.setTimeout(() => setCloseShrink(true), 180);
    return () => window.clearTimeout(t);
  }, [phase, skipMorph]);

  const coverScale = coverScaleForOrigin(liveOrigin);
  const showMorphCube = !skipMorph && (phase === "press" || phase === "expand");
  const showFullBleed =
    !skipMorph && (phase === "expand" || phase === "form" || (phase === "closing" && !closeShrink));
  const sheetVisible = phase === "form" || skipMorph || (phase === "closing" && !closeShrink);

  return (
    <motion.div
      className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-project-title"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
    >
      {/* Home veil — strengthens only after the orange has covered the screen */}
      <motion.button
        type="button"
        aria-label="閉じる"
        className="absolute inset-0 bg-zinc-950"
        initial={{ opacity: skipMorph ? 0.5 : 0 }}
        animate={{
          opacity:
            skipMorph || phase === "form"
              ? 0.5
              : phase === "closing"
                ? 0
                : 0,
        }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
        onClick={requestClose}
      />

      {/* Full-bleed orange that the scaled cube hands off into (stays until shrink starts) */}
      {showFullBleed ? (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[1]"
          style={{
            background: `radial-gradient(circle at 50% 38%, #ff8a63 0%, ${CREATE_CUBE_COLOR} 48%, #d9431c 100%)`,
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{
            duration: 0.22,
            delay: phase === "expand" ? 0.28 : 0,
            ease: EASE_OUT,
          }}
        />
      ) : null}

      {/* Growing cube proxy (source of the morph) */}
      {showMorphCube ? (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute z-[2] overflow-hidden shadow-[0_18px_40px_rgba(224,72,32,0.35)]"
          style={{
            left: liveOrigin.x,
            top: liveOrigin.y,
            width: liveOrigin.size,
            height: liveOrigin.size,
            marginLeft: -liveOrigin.size / 2,
            marginTop: -liveOrigin.size / 2,
            background: `radial-gradient(circle at 42% 32%, #ff8a63 0%, ${CREATE_CUBE_COLOR} 55%, #e04820 100%)`,
            borderRadius: liveOrigin.size * 0.18,
            willChange: "transform",
            WebkitBackfaceVisibility: "hidden",
            backfaceVisibility: "hidden",
          }}
          initial={{ scale: 0.88, opacity: 1 }}
          animate={
            phase === "press"
              ? { scale: 1, opacity: 1 }
              : { scale: coverScale, opacity: 1 }
          }
          transition={
            phase === "press"
              ? { type: "spring", stiffness: 540, damping: 30, mass: 0.65 }
              : { duration: 0.52, ease: EASE_IN_OUT }
          }
        >
          <motion.div
            className="absolute inset-0"
            animate={{ opacity: phase === "expand" ? 0 : 1 }}
            transition={{ duration: 0.28, delay: phase === "expand" ? 0.22 : 0, ease: EASE_OUT }}
          >
            <PlusMark />
          </motion.div>
        </motion.div>
      ) : null}

      {/* Closing shrink — starts after dim lifts so brightness stays continuous */}
      {!skipMorph && phase === "closing" && closeShrink ? (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute z-[2] overflow-hidden"
          style={{
            left: liveOrigin.x,
            top: liveOrigin.y,
            width: liveOrigin.size,
            height: liveOrigin.size,
            marginLeft: -liveOrigin.size / 2,
            marginTop: -liveOrigin.size / 2,
            background: `radial-gradient(circle at 42% 32%, #ff8a63 0%, ${CREATE_CUBE_COLOR} 55%, #e04820 100%)`,
            borderRadius: liveOrigin.size * 0.18,
            willChange: "transform",
          }}
          initial={{ scale: coverScale, opacity: 1 }}
          animate={{ scale: 0.82, opacity: 0 }}
          transition={{ duration: 0.34, ease: EASE_IN_OUT }}
          onAnimationComplete={() => {
            onCloseRef.current();
          }}
        />
      ) : null}

      <AnimatePresence>
        {sheetVisible ? (
          <motion.div
            key="create-sheet"
            className="relative z-[3] flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-[1.35rem] border border-white/40 bg-white shadow-2xl sm:rounded-2xl"
            initial={skipMorph ? { opacity: 0, y: 20 } : { opacity: 0, y: 40, scale: 0.97 }}
            animate={
              phase === "closing"
                ? { opacity: 0, y: 24, scale: 0.98 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            exit={{ opacity: 0, y: 16, transition: { duration: 0.16 } }}
            transition={{ duration: 0.4, ease: EASE_OUT, delay: skipMorph ? 0 : 0.02 }}
            onClick={(e) => e.stopPropagation()}
          >
            <motion.div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-32"
              initial={{ opacity: skipMorph ? 0 : 0.72 }}
              animate={{ opacity: phase === "closing" ? 0 : 0.22 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
              style={{
                background: `linear-gradient(180deg, ${CREATE_CUBE_COLOR} 0%, rgba(255,92,53,0.35) 42%, transparent 100%)`,
              }}
            />

            <div className="relative flex items-center justify-between px-4 pt-4">
              <motion.h3
                id="create-project-title"
                className="text-base font-bold text-zinc-900"
                initial={skipMorph ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: phase === "closing" ? 0 : 1, y: 0 }}
                transition={{ duration: 0.32, delay: skipMorph ? 0 : 0.1, ease: EASE_OUT }}
              >
                新規プロジェクト
              </motion.h3>
              <motion.button
                type="button"
                className="min-h-[40px] px-1 text-sm text-zinc-500"
                onClick={requestClose}
                initial={skipMorph ? false : { opacity: 0 }}
                animate={{ opacity: phase === "closing" ? 0 : 1 }}
                transition={{ duration: 0.28, delay: skipMorph ? 0 : 0.16 }}
              >
                閉じる
              </motion.button>
            </div>

            <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
              <motion.div
                initial={skipMorph ? false : "hidden"}
                animate={phase === "closing" ? "exit" : "show"}
                variants={{
                  hidden: {},
                  show: {
                    transition: {
                      staggerChildren: skipMorph ? 0 : 0.07,
                      delayChildren: skipMorph ? 0 : 0.14,
                    },
                  },
                  exit: {
                    transition: { staggerChildren: 0.03, staggerDirection: -1 },
                  },
                }}
              >
                {Children.map(children, (child, i) => (
                  <motion.div
                    key={i}
                    variants={{
                      hidden: { opacity: 0, y: 14 },
                      show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: EASE_OUT } },
                      exit: { opacity: 0, y: 8, transition: { duration: 0.16 } },
                    }}
                  >
                    {child}
                  </motion.div>
                ))}
              </motion.div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Soft dim over orange once the sheet is up — keeps the morph continuous */}
      {!skipMorph && (phase === "form" || phase === "closing") ? (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[1]"
          initial={{ opacity: 0 }}
          animate={{ opacity: phase === "closing" ? 0 : 0.28 }}
          transition={{ duration: phase === "closing" ? 0.16 : 0.4, ease: EASE_OUT }}
          style={{ background: "#0a0a0a" }}
        />
      ) : null}
    </motion.div>
  );
}

function PlusMark() {
  return (
    <svg
      viewBox="0 0 100 100"
      className="absolute inset-[18%] h-auto w-auto text-white"
      aria-hidden
    >
      <path
        d="M50 18v64M18 50h64"
        fill="none"
        stroke="currentColor"
        strokeWidth="11"
        strokeLinecap="round"
      />
    </svg>
  );
}
