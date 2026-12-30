"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import type { BuildNeighbor } from "@/components/projects/ProjectBuildScene";
import { WAREHOUSE_BUILD_SECONDS } from "@/lib/project-office/constants";
import {
  CREATE_CUBE_COLOR,
  CUBE_PRESS_REBOUND_MS,
  centerScreenOrigin,
  coverScaleForOrigin,
} from "@/lib/projects/cubeExpand";
import { burstCelebration, prefersReducedMotion } from "@/lib/ui/confetti";

const loadScene = () => import("@/components/projects/ProjectBuildScene");
const ProjectBuildScene = dynamic(
  () =>
    loadScene()
      .then((m) => m.ProjectBuildScene)
      // 3Dを読み込めなくても、作ったプロジェクトには入れるようにする
      .catch(() => () => null),
  { ssr: false },
);

/** 作成画面を開いたときに、建築の場面を先に読み込んでおく */
export function preloadProjectBuildScene() {
  void loadScene().catch(() => undefined);
}

const EASE_IN_OUT = [0.45, 0.05, 0.2, 1] as const;
const COVER_MS = 520;
const REVEAL_MS = 340;
const BUILD_MS = WAREHOUSE_BUILD_SECONDS * 1000;
/** 街の準備がこれより長引いたら、待たずに見せる */
const SCENE_WAIT_MS = 6000;

/** cover: 色で画面をおおう → wait: 街の準備を待つ → build: 建築 → done: 完成 */
type Phase = "cover" | "wait" | "build" | "done";

type Props = {
  projectName: string;
  /** はじめてのプロジェクトか */
  isFirst: boolean;
  neighbors: BuildNeighbor[];
  /** プロジェクトの準備が終わり、中に入れるか */
  ready: boolean;
  /** 色で画面がおおわれたとき（下の作成画面を閉じてよい） */
  onCovered: () => void;
  /** 「中に入る」を押して、建物が縮んで戻ったあと */
  onEnter: () => void;
};

/** プロジェクトを作った直後に、空き地に倉庫が建って紙吹雪が出る画面 */
export function ProjectBuildOverlay({ projectName, isFirst, neighbors, ready, onCovered, onEnter }: Props) {
  const [phase, setPhase] = useState<Phase>("cover");
  const enteringRef = useRef(false);
  const pressedRef = useRef(false);
  const [origin] = useState(centerScreenOrigin);
  const [still] = useState(prefersReducedMotion);
  const startedAt = useRef<number | null>(null);
  const enterRef = useRef<HTMLButtonElement>(null);
  const onCoveredRef = useRef(onCovered);

  useEffect(() => {
    onCoveredRef.current = onCovered;
  }, [onCovered]);

  const clock = useCallback(() => {
    if (still) return Infinity;
    return startedAt.current === null ? 0 : (performance.now() - startedAt.current) / 1000;
  }, [still]);

  const startBuild = useCallback(() => setPhase((p) => (p === "wait" ? "build" : p)), []);

  useEffect(() => {
    if (phase === "cover") {
      const t = window.setTimeout(() => {
        onCoveredRef.current();
        setPhase("wait");
      }, still ? 0 : COVER_MS);
      return () => window.clearTimeout(t);
    }
    if (phase === "wait") {
      const t = window.setTimeout(startBuild, SCENE_WAIT_MS);
      return () => window.clearTimeout(t);
    }
    if (phase === "build") {
      startedAt.current = performance.now() + REVEAL_MS;
      const t = window.setTimeout(() => setPhase("done"), still ? 0 : REVEAL_MS + BUILD_MS);
      return () => window.clearTimeout(t);
    }
    if (!still) burstCelebration();
  }, [phase, startBuild, still]);

  const canEnter = phase === "done" && ready;
  useEffect(() => {
    if (canEnter) enterRef.current?.focus({ preventScroll: true });
  }, [canEnter]);

  const isPressed = useCallback(() => pressedRef.current, []);

  /** 通りの建物を押したときと同じ間合いで、縮んで戻ってから入る */
  function enter() {
    if (enteringRef.current) return;
    enteringRef.current = true;
    pressedRef.current = true;
    window.setTimeout(() => {
      pressedRef.current = false;
    }, 90);
    window.setTimeout(onEnter, CUBE_PRESS_REBOUND_MS);
  }

  const covered = phase === "cover" || phase === "wait";
  const coverScale = coverScaleForOrigin(origin);

  return (
    <div
      className="fixed inset-0 z-[70] touch-none overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="プロジェクトのオフィスを建築"
    >
      {phase === "cover" ? null : (
        <div className="absolute inset-0 bg-gradient-to-b from-sky-200 via-sky-100 to-stone-100">
          <ProjectBuildScene clock={clock} neighbors={neighbors} isPressed={isPressed} onReady={startBuild} />

          <div className="absolute inset-x-0 bottom-0 flex min-h-[17rem] flex-col justify-end bg-gradient-to-t from-stone-50 from-65% to-transparent px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-24 text-center">
            {phase === "done" ? (
              <motion.div
                initial={still ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28 }}
              >
                <p className="line-clamp-2 text-balance break-words text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
                  {projectName}
                </p>
                <p className="mt-1.5 text-sm text-zinc-600" role="status">
                  {isFirst ? "きみの最初のオフィスが建った" : "新しいオフィスが建った"}
                </p>
                <button
                  ref={enterRef}
                  type="button"
                  disabled={!canEnter}
                  className="mx-auto mt-4 block min-h-[52px] w-full max-w-sm rounded-xl bg-zinc-900 text-[15px] font-semibold text-white disabled:opacity-50"
                  onClick={enter}
                >
                  {ready ? "中に入る" : "準備中…"}
                </button>
              </motion.div>
            ) : (
              <p className="pb-14 text-2xl font-bold tracking-tight text-zinc-900" role="status">
                建築中…
              </p>
            )}
          </div>
        </div>
      )}

      {still ? null : (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute"
          style={{
            left: origin.x - origin.size / 2,
            top: origin.y - origin.size / 2,
            width: origin.size,
            height: origin.size,
            borderRadius: origin.size * 0.22,
            background: `radial-gradient(circle at 50% 38%, #ff8a63 0%, ${CREATE_CUBE_COLOR} 48%, #d9431c 100%)`,
            willChange: "transform",
          }}
          initial={{ scale: 0.35, opacity: 0.95 }}
          animate={covered ? { scale: coverScale, opacity: 1 } : { scale: 0.3, opacity: 0 }}
          transition={{ duration: covered ? 0.5 : REVEAL_MS / 1000, ease: EASE_IN_OUT }}
        />
      )}
    </div>
  );
}
