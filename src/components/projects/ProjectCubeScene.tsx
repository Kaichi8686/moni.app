"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Html } from "@react-three/drei";
import { useDrag } from "@use-gesture/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import * as THREE from "three";
import { OfficeBuilding3D } from "@/components/project-office/OfficeBuilding3D";
import { NYC_BUILDING_HEIGHT } from "@/components/project-office/NycBuildings3D";
import {
  CAM_FOV,
  Clouds,
  GROUND_Y,
  RENDER_RANGE,
  Taxi,
  Town,
  WALKER_LOOKS,
  Walker,
} from "@/components/project-office/StreetTown";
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

/** 通りに並ぶ区画の最小の間隔（建物の横幅は約2.5まで） */
const MIN_LOT_SPACING = 3.1;
/** 選んだ建物の左右に見せる幅（この外側に、となりの建物が少しだけのぞく） */
const VIEW_HALF_WIDTH = 2.2;
/** となりの建物が画面の端からのぞく幅 */
const NEIGHBOR_PEEK = 0.5;
/** 建物の横幅の半分（目安） */
const BUILDING_HALF = 1.2;

type Props = {
  projects: ProjectRow[];
  currentUserId: string | null;
  joinedIds: Set<string>;
  onCreate: () => void;
  onOpenProject: (project: ProjectRow, accentColor: string) => void;
  loading?: boolean;
  /** 上に別の3Dの画面が重なっているあいだ、描画を止める */
  paused?: boolean;
};

type CubeItem = { kind: "project"; project: ProjectRow } | { kind: "create"; id: "__create__" };

const NAV_BTN =
  "absolute top-1/2 z-30 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-800 shadow-md transition hover:bg-zinc-50 active:scale-95 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 sm:h-14 sm:w-14";

function hexForProject(id: string) {
  return PROJECT_CUBE_FACE_HEX[projectHashIndex(id, PROJECT_CUBE_FACE_HEX.length)] ?? "#52525b";
}

/**
 * 画面の形からカメラの距離と区画の間隔を決める。
 * 選んだ建物が大きく中央に映り、となりは端に少しだけ見えるよう、横長の画面では区画の間を広げる。
 */
export function streetLayout(width: number, height: number) {
  const aspect = width / Math.max(1, height);
  const tanV = Math.tan(THREE.MathUtils.degToRad(CAM_FOV / 2));
  const tanH = tanV * aspect;
  const dist = THREE.MathUtils.clamp(VIEW_HALF_WIDTH / tanH, 7.8, 14.5);
  const halfW = dist * tanH;
  const spacing = Math.max(MIN_LOT_SPACING, halfW + BUILDING_HALF - NEIGHBOR_PEEK);
  return { dist, spacing };
}

/** 通りに建つ1軒。真ん中の建物だけ、押すと中に入れる */
function StreetBuilding({
  item,
  index,
  active,
  expansionLevel,
  spacing,
  onOpen,
  onSelect,
}: {
  item: CubeItem;
  index: number;
  spacing: number;
  active: boolean;
  expansionLevel: number;
  onOpen: () => void;
  onSelect: () => void;
}) {
  const group = useRef<THREE.Group>(null);
  const tapScale = useRef(1);
  const pressed = useRef(false);
  const openingRef = useRef(false);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const target = pressed.current ? 0.94 : 1;
    tapScale.current += (target - tapScale.current) * 0.28;
    g.scale.setScalar(tapScale.current);
  });

  function handlePointerDown(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    if (active) pressed.current = true;
  }

  function handlePointerUp(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    pressed.current = false;
  }

  function handleClick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation();
    if (!active) {
      onSelect();
      return;
    }
    if (openingRef.current) return;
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
    <group position={[index * spacing, GROUND_Y, 0]}>
      <group ref={group}>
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
    </group>
  );
}

/**
 * 選んだ区画の正面へカメラをすべらせる。縦長の画面では少し引いて両どなりも見せる。
 * 高いビルのときは、てっぺんまで入るように引いて見上げる。
 */
function CameraRig({ targetX, dist, height }: { targetX: number; dist: number; height: number }) {
  useFrame(({ camera, scene }, dt) => {
    const step = Math.min(dt, 0.1);
    const tanV = Math.tan(THREE.MathUtils.degToRad(CAM_FOV / 2));
    const fitDist = (height + 1.6) / (2 * tanV);
    const d = Math.max(dist, fitDist);
    // 少し見下ろして、建物の前の歩道と道路も画面に入れる
    const lift = 0.7 + d * 0.14;
    const lookY = GROUND_Y + Math.max(0.75, height * 0.44);
    const pos = camera.position;
    pos.x = THREE.MathUtils.damp(pos.x, targetX, 5, step);
    pos.y = THREE.MathUtils.damp(pos.y, lookY + lift, 4, step);
    pos.z = THREE.MathUtils.damp(pos.z, d, 4, step);
    camera.lookAt(pos.x, pos.y - lift, 0.9);
    // 奥のビル群はかすませて、手前のプロジェクトのビルを目立たせる
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.near = pos.z + 1.5;
      scene.fog.far = pos.z + 17;
    }
  });
  return null;
}

/** カメラについてくるもの（影など） */
function FollowCamera({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    if (ref.current) ref.current.position.x = camera.position.x;
  });
  return <group ref={ref}>{children}</group>;
}

/** 街の光・空・通り・行き交う人と、カメラ。建物は children で置く */
export function StreetScenery({
  centerIndex,
  spacing,
  dist,
  height,
  children,
}: {
  centerIndex: number;
  spacing: number;
  dist: number;
  /** 真ん中の建物の高さ */
  height: number;
  children: ReactNode;
}) {
  return (
    <>
      {/* 午後の街のやわらかい光 */}
      <fog attach="fog" args={["#d9ebf7", 14, 34]} />
      <ambientLight intensity={0.85} />
      <hemisphereLight args={["#fff6dc", "#b8b0a2", 0.55]} />
      <directionalLight position={[5, 8, 6]} intensity={1.15} color="#fff1d6" />
      <directionalLight position={[-4, 3, -2]} intensity={0.35} color="#a8d4ff" />

      <CameraRig targetX={centerIndex * spacing} dist={dist} height={height} />
      <Clouds />
      <Town centerIndex={centerIndex} spacing={spacing} />
      {WALKER_LOOKS.map((look, i) => (
        <Walker key={i} look={look} seed={i} />
      ))}
      <Taxi />

      {children}

      <FollowCamera>
        <ContactShadows
          position={[0, GROUND_Y + 0.02, 0]}
          opacity={0.32}
          scale={[24, 6]}
          blur={2.2}
          far={4}
          resolution={512}
          color="#4a4440"
        />
      </FollowCamera>
    </>
  );
}

/** 負の数でも 0〜n-1 に収める余り */
export function wrapIndex(i: number, n: number) {
  return n === 0 ? 0 : ((i % n) + n) % n;
}

function SceneBuildings({
  items,
  activeIndex,
  expansionByProject,
  onOpenIndex,
  onSelectIndex,
}: {
  items: CubeItem[];
  /** 通りの上の位置（ループするので範囲外の数もとる） */
  activeIndex: number;
  expansionByProject: Record<string, number>;
  onOpenIndex: (index: number) => void;
  onSelectIndex: (index: number) => void;
}) {
  const size = useThree((st) => st.size);
  const { dist, spacing } = streetLayout(size.width, size.height);
  const activeItem = items.length > 0 ? items[wrapIndex(activeIndex, items.length)] : undefined;
  const activeLevel =
    activeItem?.kind === "project" ? Math.min(4, expansionByProject[activeItem.project.id] ?? 0) : 0;
  const activeHeight = activeItem?.kind === "create" ? 1.4 : NYC_BUILDING_HEIGHT[activeLevel] ?? 2;
  const visible = useMemo(() => {
    const out: { item: CubeItem; index: number }[] = [];
    if (items.length === 0) return out;
    for (let i = activeIndex - RENDER_RANGE; i <= activeIndex + RENDER_RANGE; i += 1) {
      out.push({ item: items[wrapIndex(i, items.length)]!, index: i });
    }
    return out;
  }, [items, activeIndex]);

  return (
    <StreetScenery centerIndex={activeIndex} spacing={spacing} dist={dist} height={activeHeight}>
      {visible.map(({ item, index }) => {
        const level = item.kind === "project" ? (expansionByProject[item.project.id] ?? 0) : 0;
        return (
          <StreetBuilding
            key={index}
            item={item}
            index={index}
            active={index === activeIndex}
            expansionLevel={level}
            spacing={spacing}
            onOpen={() => onOpenIndex(wrapIndex(index, items.length))}
            onSelect={() => onSelectIndex(index)}
          />
        );
      })}
    </StreetScenery>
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
  paused = false,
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
  const safeIndex = wrapIndex(activeIndex, count);
  const activeItem = items[safeIndex] ?? null;
  const meta = activeItem?.kind === "project" ? activeItem.project : null;
  const activeLevel = meta ? (expansionByProject[meta.id] ?? 0) : 0;
  const activeStage =
    EXPANSION_STAGES.find((s) => s.level === activeLevel) ?? EXPANSION_STAGES[0]!;

  // 通りはループしていて、端まで行くと反対の端の建物につながる
  const prev = () => setActiveIndex((i) => i - 1);
  const next = () => setActiveIndex((i) => i + 1);
  const canMove = count > 1;
  /** 点を押したら、その建物まで近いほうの向きにすべる */
  const goTo = (idx: number) =>
    setActiveIndex((i) => {
      let d = idx - wrapIndex(i, count);
      if (d > count / 2) d -= count;
      if (d < -count / 2) d += count;
      return i + d;
    });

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
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-sky-200 via-sky-100 to-stone-100">
          <div className="h-[min(36vmin,300px)] w-[min(36vmin,300px)] animate-pulse rounded-[2rem] bg-white/40" />
          <p className="mt-4 text-xs text-zinc-500">オフィスを準備中…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-0 w-full flex-1 overflow-hidden">
      <div
        className="absolute inset-0 touch-none overflow-hidden bg-gradient-to-b from-sky-200 via-sky-100 to-stone-100"
        {...bind()}
        style={{ touchAction: "none" }}
      >
        <Canvas
          className="!absolute inset-0 h-full w-full"
          dpr={[1, 1.5]}
          frameloop={tabVisible && !paused ? "always" : "never"}
          camera={{ position: [0, 2.2, 8], fov: CAM_FOV, near: 0.1, far: 60 }}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          style={{ background: "transparent" }}
        >
          <Suspense fallback={<SceneFallback />}>
            <SceneBuildings
              items={items}
              activeIndex={activeIndex}
              expansionByProject={expansionByProject}
              onOpenIndex={openIndex}
              onSelectIndex={setActiveIndex}
            />
          </Suspense>
        </Canvas>

        {!canMove ? null : (
          <button type="button" className={`${NAV_BTN} left-2 sm:left-5`} aria-label="前のプロジェクト" onClick={prev}>
            <ChevronLeft className="h-6 w-6" aria-hidden />
          </button>
        )}
        {!canMove ? null : (
          <button type="button" className={`${NAV_BTN} right-2 sm:right-5`} aria-label="次のプロジェクト" onClick={next}>
            <ChevronRight className="h-6 w-6" aria-hidden />
          </button>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-stone-50 via-white/90 to-transparent px-4 pb-3 pt-16 text-center">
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
                onClick={() => goTo(idx)}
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
