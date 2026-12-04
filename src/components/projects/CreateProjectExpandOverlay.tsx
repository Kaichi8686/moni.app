"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  CREATE_CUBE_COLOR,
  centerScreenOrigin,
  coverScaleForOrigin,
  type CubeExpandOrigin,
} from "@/lib/projects/cubeExpand";

type Phase = "expand" | "form" | "closing";

type Props = {
  open: boolean;
  /** Ignored for morph origin — expand always starts from screen center. */
  origin?: CubeExpandOrigin | null;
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
 * Create flow after the 3D cube press/rebound: a solid color burst expands
 * from the screen center (no flat plus graphic), then the full-screen form.
 */
export function CreateProjectExpandOverlay({
  open,
  onClose,
  skipExpand = false,
  children,
}: Props) {
  return (
    <AnimatePresence>
      {open ? (
        <CreateExpandSession key="create-expand-session" onClose={onClose} skipExpand={skipExpand}>
          {children}
        </CreateExpandSession>
      ) : null}
    </AnimatePresence>
  );
}

function CreateExpandSession({
  onClose,
  skipExpand,
  children,
}: {
  onClose: () => void;
  skipExpand: boolean;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const reduce = reduceMotion ?? prefersReducedMotionNow();
  const skipMorph = Boolean(reduce || skipExpand);

  const [phase, setPhase] = useState<Phase>(() => (skipMorph ? "form" : "expand"));
  const [closeShrink, setCloseShrink] = useState(false);
  const [liveOrigin] = useState<CubeExpandOrigin>(() => centerScreenOrigin());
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
    if (phase === "expand") return;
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
    if (phase !== "expand") return;
    const t = window.setTimeout(() => setPhase("form"), 520);
    return () => window.clearTimeout(t);
  }, [phase, skipMorph]);

  useEffect(() => {
    if (phase !== "closing" || skipMorph) return;
    const t = window.setTimeout(() => setCloseShrink(true), 200);
    return () => window.clearTimeout(t);
  }, [phase, skipMorph]);

  const coverScale = coverScaleForOrigin(liveOrigin);
  const showBurst = !skipMorph && (phase === "expand" || (phase === "form" && !closeShrink));
  const showFullBleed =
    !skipMorph && (phase === "expand" || phase === "form" || (phase === "closing" && !closeShrink));
  const pageVisible = phase === "form" || skipMorph || (phase === "closing" && !closeShrink);
  const gradient = `radial-gradient(circle at 50% 38%, #ff8a63 0%, ${CREATE_CUBE_COLOR} 48%, #d9431c 100%)`;

  return (
    <motion.div
      className="fixed inset-0 z-[60]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-project-title"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
    >
      {/* Center burst — solid color only, no flat plus graphic */}
      {showBurst && phase === "expand" ? (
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
            background: gradient,
            borderRadius: liveOrigin.size * 0.22,
            willChange: "transform",
            WebkitBackfaceVisibility: "hidden",
            backfaceVisibility: "hidden",
          }}
          initial={{ scale: 0.35, opacity: 0.95 }}
          animate={{ scale: coverScale, opacity: 1 }}
          transition={{ duration: 0.5, ease: EASE_IN_OUT }}
        />
      ) : null}

      {showFullBleed ? (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[1]"
          style={{ background: gradient }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{
            duration: 0.2,
            delay: phase === "expand" ? 0.26 : 0,
            ease: EASE_OUT,
          }}
        />
      ) : null}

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
            background: gradient,
            borderRadius: liveOrigin.size * 0.22,
            willChange: "transform",
          }}
          initial={{ scale: coverScale, opacity: 1 }}
          animate={{ scale: 0.3, opacity: 0 }}
          transition={{ duration: 0.34, ease: EASE_IN_OUT }}
          onAnimationComplete={() => {
            onCloseRef.current();
          }}
        />
      ) : null}

      <AnimatePresence>
        {pageVisible ? (
          <motion.div
            key="create-page"
            className="absolute inset-0 z-[3] flex flex-col bg-[#fff8f5]"
            initial={skipMorph ? { opacity: 0 } : { opacity: 0, backgroundColor: CREATE_CUBE_COLOR }}
            animate={
              phase === "closing"
                ? { opacity: 0, backgroundColor: CREATE_CUBE_COLOR }
                : { opacity: 1, backgroundColor: "#fff8f5" }
            }
            exit={{ opacity: 0, transition: { duration: 0.16 } }}
            transition={{ duration: 0.45, ease: EASE_OUT }}
          >
            <motion.div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-[42%]"
              initial={{ opacity: skipMorph ? 0.2 : 0.95 }}
              animate={{ opacity: phase === "closing" ? 0.9 : 0.55 }}
              transition={{ duration: 0.55, ease: EASE_OUT }}
              style={{
                background: `linear-gradient(180deg, ${CREATE_CUBE_COLOR} 0%, rgba(255,92,53,0.45) 38%, transparent 100%)`,
              }}
            />

            <header className="relative z-[1] flex shrink-0 items-center justify-between px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
              <motion.button
                type="button"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/70 text-sm font-semibold text-zinc-700 backdrop-blur-sm"
                onClick={requestClose}
                initial={skipMorph ? false : { opacity: 0, y: -8 }}
                animate={{ opacity: phase === "closing" ? 0 : 1, y: 0 }}
                transition={{ duration: 0.28, delay: skipMorph ? 0 : 0.12, ease: EASE_OUT }}
                aria-label="閉じる"
              >
                ←
              </motion.button>
              <motion.p
                className="text-[11px] font-semibold tracking-wide text-white/90"
                initial={skipMorph ? false : { opacity: 0 }}
                animate={{ opacity: phase === "closing" ? 0 : 1 }}
                transition={{ duration: 0.28, delay: skipMorph ? 0 : 0.16 }}
              >
                NEW PROJECT
              </motion.p>
              <span className="inline-flex min-h-[44px] min-w-[44px]" aria-hidden />
            </header>

            <div className="relative z-[1] mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <motion.h3
                id="create-project-title"
                className="shrink-0 text-[1.75rem] font-bold tracking-tight text-zinc-900 sm:text-3xl"
                initial={skipMorph ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: phase === "closing" ? 0 : 1, y: 0 }}
                transition={{ duration: 0.36, delay: skipMorph ? 0 : 0.14, ease: EASE_OUT }}
              >
                新規プロジェクト
              </motion.h3>
              <motion.p
                className="mt-1.5 shrink-0 text-sm text-zinc-600"
                initial={skipMorph ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: phase === "closing" ? 0 : 1, y: 0 }}
                transition={{ duration: 0.34, delay: skipMorph ? 0 : 0.2, ease: EASE_OUT }}
              >
                名前と系統を決めて、チームづくりを始めましょう。
              </motion.p>

              <motion.div
                className="mt-5 min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-3xl bg-white/92 p-4 shadow-[0_12px_40px_rgba(224,72,32,0.12)] ring-1 ring-white/80 backdrop-blur-sm"
                initial={skipMorph ? false : { opacity: 0, y: 24 }}
                animate={{ opacity: phase === "closing" ? 0 : 1, y: 0 }}
                transition={{ duration: 0.4, delay: skipMorph ? 0 : 0.24, ease: EASE_OUT }}
              >
                <motion.div
                  initial={skipMorph ? false : "hidden"}
                  animate={phase === "closing" ? "exit" : "show"}
                  variants={{
                    hidden: {},
                    show: {
                      transition: {
                        staggerChildren: skipMorph ? 0 : 0.07,
                        delayChildren: skipMorph ? 0 : 0.06,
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
              </motion.div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}
