"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Html } from "@react-three/drei";
import { useDrag } from "@use-gesture/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import * as THREE from "three";
import { OfficeBuilding3D } from "@/components/project-office/OfficeBuilding3D";
import { projectLineShortLabel } from "@/lib/projects/roadmapTemplates";
import type { ProjectRow } from "@/lib/projects/types";
import { projectHashIndex } from "@/lib/projects/projectCardVisual";
import {
  CUBE_PRESS_REBOUND_MS,
  PROJECT_CUBE_FACE_HEX,
} from "@/lib/projects/cubeExpand";
import { stageForPoints } from "@/lib/project-office/expansion";
import { EXPANSION_STAGES } from "@/lib/project-office/constants";
import { loadLocalOffice, loadProjectOffice } from "@/lib/project-office/store";
import { supabase } from "@/lib/supabase";

/** 正面（中の様子）が常に見えるよう、一回転せず左右にゆっくり首を振る */
const ACTIVE_SWING_RAD = 0.5;
const ACTIVE_SWING_SPEED = 0.35;
/** 建物の底と地面の高さ（浮いて見えないよう一致させる） */
const GROUND_Y = -0.66;
const CUBE_SPACING = 2.55;
const ACTIVE_Z = 0.2;
const INACTIVE_Z = -1.05;
const INACTIVE_SCALE = 0.72;

type Props = {
  projects: ProjectRow[];
  currentUserId: string | null;
  joinedIds: Set<string>;
  onCreate: () => void;
  onOpenProject: (project: ProjectRow, accentColor: string) => void;
  loading?: boolean;
};

type CubeItem = { kind: "project"; project: ProjectRow } | { kind: "create"; id: "__create__" };

const NAV_BTN =
  "absolute top-1/2 z-30 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-800 shadow-md transition hover:bg-zinc-50 active:scale-95 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 sm:h-14 sm:w-14";

function hexForProject(id: string) {
  return PROJECT_CUBE_FACE_HEX[projectHashIndex(id, PROJECT_CUBE_FACE_HEX.length)] ?? "#52525b";
}

function ProjectBuildingMesh({
  item,
  active,
  side,
  phase,
  expansionLevel,
  onOpen,
}: {
  item: CubeItem;
  active: boolean;
  side: -1 | 0 | 1;
  phase: number;
  expansionLevel: number;
  onOpen: () => void;
}) {
  const group = useRef<THREE.Group>(null);
  const tapScale = useRef(1);
  const pressed = useRef(false);
  const openingRef = useRef(false);
  /** 縦長のスマホ画面でも建物の両端が切れないように縮める */
  const fit = useThree((s) => Math.min(1, s.size.width / s.size.height / 0.68));

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const g = group.current;
    if (!g) return;

    g.position.x = THREE.MathUtils.lerp(
      g.position.x,
      CUBE_SPACING * side,
      0.08,
    );
    g.position.y = GROUND_Y;
    g.position.z = THREE.MathUtils.lerp(g.position.z, active ? ACTIVE_Z : INACTIVE_Z, 0.08);

    if (active) {
      const yaw = ACTIVE_SWING_RAD * Math.sin(ACTIVE_SWING_SPEED * t + phase);
      g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, yaw, 0.05);
      g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, 0, 0.06);
      g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, 0, 0.08);
    } else {
      g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, 0.35 * side, 0.08);
      g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, 0, 0.06);
      g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, 0, 0.08);
    }

    const pressTarget = pressed.current ? 0.88 : 1;
    tapScale.current += (pressTarget - tapScale.current) * 0.28;
    const targetScale = (active ? 1 : INACTIVE_SCALE) * fit * tapScale.current;
    g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, targetScale, 0.18));
  });

  function handlePointerDown(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    if (!active) return;
    pressed.current = true;
  }

  function handlePointerUp(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    if (!active) return;
    pressed.current = false;
  }

  function handleClick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation();
    if (!active || openingRef.current) return;
    openingRef.current = true;
    pressed.current = true;
    window.setTimeout(() => {
      pressed.current = false;
    }, 90);
    window.setTimeout(() => {
      onOpen();
      openingRef.current = false;
    }, CUBE_PRESS_REBOUND_MS);
  }

  return (
    <group ref={group} position={[CUBE_SPACING * side, GROUND_Y, active ? ACTIVE_Z : INACTIVE_Z]}>
      <OfficeBuilding3D
        expansionLevel={expansionLevel}
        projectId={item.kind === "project" ? item.project.id : "create"}
        createPlot={item.kind === "create"}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          pressed.current = false;
        }}
        onClick={handleClick}
      />
    </group>
  );
}

/** 三角模様の芝（どうぶつの森風） */
function useGrassTexture() {
  return useMemo(() => {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#8ccb62";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#81c157";
    for (const [x, y] of [[8, 10], [72, 10], [40, 74], [104, 74]]) {
      ctx.beginPath();
      ctx.moveTo(x!, y! + 34);
      ctx.lineTo(x! + 18, y!);
      ctx.lineTo(x! + 36, y! + 34);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(11, 11);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
}

function Puff({ p, r, c }: { p: [number, number, number]; r: number; c: string }) {
  return (
    <mesh position={p}>
      <sphereGeometry args={[r, 16, 12]} />
      <meshStandardMaterial color={c} roughness={1} />
    </mesh>
  );
}

function Scenery() {
  const grass = useGrassTexture();
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, GROUND_Y - 0.01, 0]} receiveShadow>
        <circleGeometry args={[7.5, 64]} />
        <meshStandardMaterial map={grass} roughness={1} />
      </mesh>
      {/* まるい木 */}
      {[-4.3, -2.2, 1.9, 4.2].map((x, i) => (
        <group key={x} position={[x, GROUND_Y, -3.4 - (i % 2) * 0.7]}>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.1, 0.14, 0.6, 10]} />
            <meshStandardMaterial color="#9a6a3c" />
          </mesh>
          <Puff p={[0, 0.9, 0]} r={0.5} c="#5fa84a" />
          <Puff p={[-0.3, 0.72, 0.12]} r={0.32} c="#6cb553" />
          <Puff p={[0.3, 0.75, 0.1]} r={0.34} c="#56a044" />
        </group>
      ))}
      {/* 雲 */}
      {[
        [-3, 1.9],
        [2.6, 2.3],
      ].map(([x, y]) => (
        <group key={x} position={[x!, y!, -4.5]} scale={[1, 0.6, 0.6]}>
          <Puff p={[0, 0, 0]} r={0.36} c="#ffffff" />
          <Puff p={[-0.38, -0.08, 0]} r={0.25} c="#ffffff" />
          <Puff p={[0.4, -0.07, 0]} r={0.27} c="#ffffff" />
        </group>
      ))}
    </>
  );
}

function SceneBuildings({
  items,
  safeIndex,
  expansionByProject,
  onOpenIndex,
}: {
  items: CubeItem[];
  safeIndex: number;
  expansionByProject: Record<string, number>;
  onOpenIndex: (index: number) => void;
}) {
  const visible = useMemo(() => {
    const count = items.length;
    if (count === 0) return [] as { item: CubeItem; index: number; side: -1 | 0 | 1 }[];
    const out: { item: CubeItem; index: number; side: -1 | 0 | 1 }[] = [];
    for (let i = 0; i < count; i += 1) {
      let raw = i - safeIndex;
      if (raw > count / 2) raw -= count;
      if (raw < -count / 2) raw += count;
      if (Math.abs(raw) > 1) continue;
      out.push({ item: items[i]!, index: i, side: raw === 0 ? 0 : raw < 0 ? -1 : 1 });
    }
    return out;
  }, [items, safeIndex]);

  return (
    <>
      {/* どうぶつの森風のやわらかい昼光 */}
      <color attach="background" args={["#c8e7ff"]} />
      <fog attach="fog" args={["#c8e7ff", 8, 18]} />
      <ambientLight intensity={0.85} />
      <hemisphereLight args={["#fff6dc", "#8fbf6a", 0.55]} />
      <directionalLight
        position={[5, 8, 4]}
        intensity={1.15}
        castShadow
        shadow-mapSize={[512, 512]}
        color="#fff1d6"
      />
      <directionalLight position={[-4, 3, -2]} intensity={0.35} color="#a8d4ff" />

      <Scenery />

      {visible.map(({ item, index, side }) => {
        const level =
          item.kind === "project" ? (expansionByProject[item.project.id] ?? 0) : 0;
        return (
          <ProjectBuildingMesh
            key={item.kind === "project" ? item.project.id : item.id}
            item={item}
            active={side === 0}
            side={side}
            phase={index * 1.7}
            expansionLevel={level}
            onOpen={() => onOpenIndex(index)}
          />
        );
      })}

      <ContactShadows
        position={[0, GROUND_Y + 0.005, 0]}
        opacity={0.3}
        scale={14}
        blur={2.4}
        far={4}
        resolution={256}
        color="#3f5a2e"
      />
    </>
  );
}

function SceneFallback() {
  return (
    <Html center>
      <div className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-medium text-zinc-600 shadow">読み込み中…</div>
    </Html>
  );
}

export function ProjectCubeCarousel({
  projects,
  currentUserId,
  joinedIds,
  onCreate,
  onOpenProject,
  loading = false,
}: Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [tabVisible, setTabVisible] = useState(true);
  const [remoteExpansion, setRemoteExpansion] = useState<Record<string, number>>({});
  const pressLockRef = useRef(false);

  useEffect(() => {
    const sync = () => setTabVisible(document.visibilityState === "visible");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  const localExpansion = useMemo(() => {
    const levels: Record<string, number> = {};
    for (const p of projects) {
      const local = loadLocalOffice(p.id);
      levels[p.id] = stageForPoints(local.totalEarned).level;
    }
    return levels;
  }, [projects]);

  const expansionByProject = useMemo(
    () => ({ ...localExpansion, ...remoteExpansion }),
    [localExpansion, remoteExpansion],
  );

  useEffect(() => {
    let cancelled = false;
    const projectIds = projects.map((p) => p.id).join(",");
    if (!projectIds) return;
    void (async () => {
      const next: Record<string, number> = {};
      await Promise.all(
        projects.map(async (p) => {
          const state = await loadProjectOffice(supabase, p.id);
          next[p.id] = stageForPoints(state.totalEarned).level;
        }),
      );
      if (!cancelled) setRemoteExpansion(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [projects]);

  const items = useMemo<CubeItem[]>(
    () => [...projects.map((project) => ({ kind: "project" as const, project })), { kind: "create", id: "__create__" }],
    [projects],
  );
  const leadProjectId = projects[0]?.id ?? "";
  useEffect(() => {
    // Keep the most recently opened project centered when order updates.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset carousel anchor when project list lead changes
    setActiveIndex(0);
  }, [leadProjectId]);
  const count = items.length;
  const safeIndex = count === 0 ? 0 : ((activeIndex % count) + count) % count;
  const activeItem = items[safeIndex] ?? null;
  const meta = activeItem?.kind === "project" ? activeItem.project : null;
  const activeLevel = meta ? (expansionByProject[meta.id] ?? 0) : 0;
  const activeStage =
    EXPANSION_STAGES.find((s) => s.level === activeLevel) ?? EXPANSION_STAGES[0]!;

  const prev = () => setActiveIndex((i) => (count === 0 ? i : (i - 1 + count) % count));
  const next = () => setActiveIndex((i) => (count === 0 ? i : (i + 1) % count));

  function openIndex(index: number) {
    if (pressLockRef.current) return;
    const item = items[index];
    if (!item) return;
    pressLockRef.current = true;
    if (item.kind === "project") {
      onOpenProject(item.project, hexForProject(item.project.id));
    } else {
      onCreate();
    }
    window.setTimeout(() => {
      pressLockRef.current = false;
    }, 900);
  }

  const bind = useDrag(
    ({ swipe: [swipeX], direction: [dx], distance: [distX], last, cancel }) => {
      if (!last) return;
      if (Math.abs(swipeX) > 0) {
        if (swipeX < 0) next();
        else prev();
        cancel?.();
        return;
      }
      if (distX > 48) {
        if (dx < 0) next();
        else prev();
      }
    },
    { axis: "x", filterTaps: true, threshold: 12 },
  );

  // Keep the create cube visible while membership loads — avoid a long blank pulse.
  if (count === 0) {
    if (!loading) return null;
    return (
      <div className="relative h-full min-h-0 w-full flex-1" aria-busy>
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-sky-200 via-sky-100 to-lime-100">
          <div className="h-[min(36vmin,300px)] w-[min(36vmin,300px)] animate-pulse rounded-[2rem] bg-white/40" />
          <p className="mt-4 text-xs text-zinc-500">オフィスを準備中…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-0 w-full flex-1 overflow-hidden">
      <div
        className="absolute inset-0 touch-none overflow-hidden bg-gradient-to-b from-sky-200 via-sky-100 to-lime-100"
        {...bind()}
        style={{ touchAction: "none" }}
      >
        <Canvas
          className="!absolute inset-0 h-full w-full"
          shadows
          dpr={[1, 1.5]}
          frameloop={tabVisible ? "always" : "never"}
          camera={{ position: [0, 1.35, 6.4], fov: 34, near: 0.1, far: 40 }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          style={{ background: "transparent" }}
        >
          <Suspense fallback={<SceneFallback />}>
            <SceneBuildings
              items={items}
              safeIndex={safeIndex}
              expansionByProject={expansionByProject}
              onOpenIndex={openIndex}
            />
          </Suspense>
        </Canvas>

        <button type="button" className={`${NAV_BTN} left-2 sm:left-5`} aria-label="前のプロジェクト" onClick={prev}>
          <ChevronLeft className="h-6 w-6" aria-hidden />
        </button>
        <button type="button" className={`${NAV_BTN} right-2 sm:right-5`} aria-label="次のプロジェクト" onClick={next}>
          <ChevronRight className="h-6 w-6" aria-hidden />
        </button>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-lime-50 via-white/90 to-transparent px-4 pb-3 pt-16 text-center">
          <p className="text-2xl font-bold tracking-tight text-zinc-900 drop-shadow-sm sm:text-3xl">
            {meta ? meta.name : "新規プロジェクト"}
          </p>
          <p className="mt-1 text-[12px] text-zinc-600 sm:text-sm">
            {meta
              ? `${activeStage.nameJa} · ${projectLineShortLabel(meta.business_type ?? "software")} · ${meta.visibility === "public" ? "公開" : "非公開"}${currentUserId && meta.owner_id === currentUserId ? " · オーナー" : ""}${joinedIds.has(meta.id) ? " · メンバー" : ""}`
              : "空き地にオフィスを建てよう"}
          </p>
          <div className="pointer-events-auto mt-3 flex justify-center gap-1.5">
            {items.map((item, idx) => (
              <button
                key={`${item.kind}-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`スライド ${idx + 1}`}
                className={`h-1.5 rounded-full transition ${idx === safeIndex ? "w-4 bg-zinc-900" : "w-1.5 bg-zinc-300"}`}
              />
            ))}
          </div>
          <p className="mt-2 text-[11px] text-zinc-400">スワイプまたは矢印で切り替え</p>
        </div>
      </div>
    </div>
  );
}
