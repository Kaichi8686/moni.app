"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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

/** 建物の底と地面の高さ */
const GROUND_Y = -0.66;
/** 通りに並ぶ区画の最小の間隔（建物の横幅は約2.5まで） */
const MIN_LOT_SPACING = 3.1;
/** 選んだ建物の左右に見せる幅（この外側に、となりの建物が少しだけのぞく） */
const VIEW_HALF_WIDTH = 2.2;
/** となりの建物が画面の端からのぞく幅 */
const NEIGHBOR_PEEK = 0.5;
/** 建物の横幅の半分（目安） */
const BUILDING_HALF = 1.2;
/** 通り（建物の前）の位置 */
const SIDEWALK_Z = 1.2;
const ROAD_Z0 = 1.5;
const ROAD_Z1 = 2.9;
/** 選んでいる建物の前後いくつ分を描くか */
const RENDER_RANGE = 3;
const CAM_FOV = 34;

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

/**
 * 画面の形からカメラの距離と区画の間隔を決める。
 * 選んだ建物が大きく中央に映り、となりは端に少しだけ見えるよう、横長の画面では区画の間を広げる。
 */
function streetLayout(width: number, height: number) {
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
      {/* 玄関から歩道までの飛び石 */}
      {[0.98, 1.1].map((z, i) => (
        <mesh key={z} position={[i ? 0.08 : -0.06, 0.012, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[0.1, 14]} />
          <meshStandardMaterial color="#d8cfc0" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

/** 選んだ区画の正面へカメラをすべらせる。縦長の画面では少し引いて両どなりも見せる */
function CameraRig({ targetX, dist }: { targetX: number; dist: number }) {
  useFrame(({ camera }, dt) => {
    const step = Math.min(dt, 0.1);
    const pos = camera.position;
    pos.x = THREE.MathUtils.damp(pos.x, targetX, 5, step);
    pos.y = THREE.MathUtils.damp(pos.y, 1.5 + dist * 0.17, 5, step);
    pos.z = THREE.MathUtils.damp(pos.z, dist, 5, step);
    camera.lookAt(pos.x, 0.45, 0.6);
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

function useTileTexture(draw: (ctx: CanvasRenderingContext2D, size: number) => void, repeat: [number, number]) {
  const [rx, ry] = repeat;
  return useMemo(() => {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    draw(ctx, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- draw is a stable module-level painter
  }, [rx, ry]);
}

function paintGrass(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = "#8ccb62";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#81c157";
  for (const [x, y] of [
    [8, 10],
    [72, 10],
    [40, 74],
    [104, 74],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x!, y! + 34);
    ctx.lineTo(x! + 18, y!);
    ctx.lineTo(x! + 36, y! + 34);
    ctx.fill();
  }
}

/** れんがの道 */
function paintBricks(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = "#c9b394";
  ctx.fillRect(0, 0, size, size);
  const tones = ["#e2cfae", "#dcc6a2", "#e8d7b8", "#d6c09b"];
  const bh = size / 4;
  const bw = size / 2;
  for (let r = 0; r < 4; r += 1) {
    const off = r % 2 ? bw / 2 : 0;
    for (let c = -1; c < 3; c += 1) {
      ctx.fillStyle = tones[(r + c + 4) % 4]!;
      ctx.beginPath();
      ctx.roundRect(c * bw + off + 3, r * bh + 3, bw - 6, bh - 6, 6);
      ctx.fill();
    }
  }
}

function Puff({ p, r, c }: { p: [number, number, number]; r: number; c: string }) {
  return (
    <mesh position={p}>
      <sphereGeometry args={[r, 16, 12]} />
      <meshStandardMaterial color={c} roughness={1} />
    </mesh>
  );
}

function RoundTree({ x, z, s = 1 }: { x: number; z: number; s?: number }) {
  return (
    <group position={[x, GROUND_Y, z]} scale={s}>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.09, 0.13, 0.6, 10]} />
        <meshStandardMaterial color="#9a6a3c" />
      </mesh>
      <Puff p={[0, 0.88, 0]} r={0.45} c="#5fa84a" />
      <Puff p={[-0.28, 0.7, 0.12]} r={0.3} c="#6cb553" />
      <Puff p={[0.28, 0.74, 0.1]} r={0.31} c="#56a044" />
    </group>
  );
}

function StreetLamp({ x }: { x: number }) {
  return (
    <group position={[x, GROUND_Y, SIDEWALK_Z + 0.05]}>
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.09, 0.11, 0.12, 12]} />
        <meshStandardMaterial color="#3f5560" />
      </mesh>
      <mesh position={[0, 0.62, 0]}>
        <cylinderGeometry args={[0.03, 0.04, 1.1, 10]} />
        <meshStandardMaterial color="#3f5560" />
      </mesh>
      <mesh position={[0, 1.24, 0]}>
        <sphereGeometry args={[0.13, 16, 14]} />
        <meshStandardMaterial color="#fff2c4" emissive="#ffd86b" emissiveIntensity={0.55} />
      </mesh>
      <mesh position={[0, 1.38, 0]}>
        <coneGeometry args={[0.15, 0.12, 12]} />
        <meshStandardMaterial color="#3f5560" />
      </mesh>
    </group>
  );
}

/** 区画のすき間を埋める生け垣と花 */
function Hedge({ x }: { x: number }) {
  return (
    <group position={[x, GROUND_Y, 0.55]}>
      {[-0.12, 0.12].map((dx, i) => (
        <mesh key={dx} position={[dx, 0.14, i * -0.25]}>
          <sphereGeometry args={[0.18, 14, 12]} />
          <meshStandardMaterial color={i ? "#6cb553" : "#5fa84a"} roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, 0.3, 0.02]}>
        <sphereGeometry args={[0.05, 10, 10]} />
        <meshStandardMaterial color="#ef7d9a" />
      </mesh>
    </group>
  );
}

/** 通り：芝・歩道・れんがの道・向かいの歩道、奥の丘と木 */
/** 芝（1.3）とれんが（0.9）の模様がどちらも切れ目なくつながる長さ */
const TILE_PERIOD = 11.7;
const GROUND_LEN = TILE_PERIOD * 6;

function Town({ centerIndex, spacing }: { centerIndex: number; spacing: number }) {
  // 通りはループするので、地面は今いる場所のまわりだけに敷き、模様の周期ごとに付け替える
  const mid = Math.round((centerIndex * spacing) / TILE_PERIOD) * TILE_PERIOD;
  const len = GROUND_LEN;
  const grass = useTileTexture(paintGrass, [len / 1.3, 30 / 1.3]);
  const bricks = useTileTexture(paintBricks, [len / 0.9, (ROAD_Z1 - ROAD_Z0) / 0.9]);

  const slots: number[] = [];
  for (let i = centerIndex - RENDER_RANGE - 1; i <= centerIndex + RENDER_RANGE + 1; i += 1) slots.push(i);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[mid, GROUND_Y - 0.01, -6]} receiveShadow>
        <planeGeometry args={[len, 30]} />
        <meshStandardMaterial map={grass} roughness={1} />
      </mesh>
      {/* 歩道 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[mid, GROUND_Y + 0.005, (SIDEWALK_Z + ROAD_Z0) / 2 - 0.15]} receiveShadow>
        <planeGeometry args={[len, ROAD_Z0 - SIDEWALK_Z + 0.3]} />
        <meshStandardMaterial color="#e9e1d2" roughness={1} />
      </mesh>
      {/* れんがの通り */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[mid, GROUND_Y + 0.008, (ROAD_Z0 + ROAD_Z1) / 2]} receiveShadow>
        <planeGeometry args={[len, ROAD_Z1 - ROAD_Z0]} />
        <meshStandardMaterial map={bricks} roughness={1} />
      </mesh>
      {[ROAD_Z0, ROAD_Z1].map((z) => (
        <mesh key={z} position={[mid, GROUND_Y + 0.03, z]}>
          <boxGeometry args={[len, 0.06, 0.08]} />
          <meshStandardMaterial color="#cfc6b6" />
        </mesh>
      ))}
      {/* 向かいの歩道と植え込み */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[mid, GROUND_Y + 0.005, ROAD_Z1 + 0.25]}>
        <planeGeometry args={[len, 0.45]} />
        <meshStandardMaterial color="#e9e1d2" roughness={1} />
      </mesh>

      {slots.map((i) => {
        const x = i * spacing;
        return (
          <group key={i}>
            <StreetLamp x={x + spacing / 2} />
            {/* 区画の間が広いときは木を足して、すき間を埋める */}
            {spacing > 3.7 ? (
              <>
                <RoundTree x={x + spacing / 2 - 0.55} z={0.15} s={0.85} />
                <RoundTree x={x + spacing / 2 + 0.6} z={-0.35} s={1.0} />
              </>
            ) : null}
            <Hedge x={x + spacing / 2} />
            {/* 建物の裏の木 */}
            <RoundTree x={x + spacing / 2} z={-1.35} s={1.1} />
            <RoundTree x={x - 0.6} z={-2.6} s={0.9} />
            <RoundTree x={x + 0.9} z={-3.1} s={1.2} />
          </group>
        );
      })}

      {/* 遠くの丘 */}
      {slots
        .filter((i) => ((i % 2) + 2) % 2 === 0)
        .map((i) => (
          <mesh key={`h${i}`} position={[i * spacing + 1, GROUND_Y - 0.6, -7.5]} scale={[1, 0.55, 0.6]}>
            <sphereGeometry args={[3.4, 24, 16]} />
            <meshStandardMaterial color={((i % 4) + 4) % 4 === 0 ? "#7fbf55" : "#8fca63"} roughness={1} />
          </mesh>
        ))}
    </group>
  );
}

function Clouds() {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock, camera }) => {
    if (ref.current) ref.current.position.x = camera.position.x * 0.7 + Math.sin(clock.elapsedTime * 0.05) * 0.6;
  });
  return (
    <group ref={ref}>
      {[
        [-3.4, 2.6, -8],
        [2.8, 3.1, -9],
        [7, 2.4, -8.5],
      ].map(([x, y, z]) => (
        <group key={x} position={[x!, y!, z!]} scale={[1.3, 0.75, 0.75]}>
          <Puff p={[0, 0, 0]} r={0.42} c="#ffffff" />
          <Puff p={[-0.45, -0.1, 0]} r={0.3} c="#ffffff" />
          <Puff p={[0.47, -0.08, 0]} r={0.32} c="#ffffff" />
        </group>
      ))}
    </group>
  );
}

/** 負の数でも 0〜n-1 に収める余り */
function wrapIndex(i: number, n: number) {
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
  const visible = useMemo(() => {
    const out: { item: CubeItem; index: number }[] = [];
    if (items.length === 0) return out;
    for (let i = activeIndex - RENDER_RANGE; i <= activeIndex + RENDER_RANGE; i += 1) {
      out.push({ item: items[wrapIndex(i, items.length)]!, index: i });
    }
    return out;
  }, [items, activeIndex]);

  return (
    <>
      {/* どうぶつの森風のやわらかい昼光 */}
      <fog attach="fog" args={["#d6efff", 14, 30]} />
      <ambientLight intensity={0.85} />
      <hemisphereLight args={["#fff6dc", "#8fbf6a", 0.55]} />
      <directionalLight position={[5, 8, 6]} intensity={1.15} color="#fff1d6" />
      <directionalLight position={[-4, 3, -2]} intensity={0.35} color="#a8d4ff" />

      <CameraRig targetX={activeIndex * spacing} dist={dist} />
      <Clouds />
      <Town centerIndex={activeIndex} spacing={spacing} />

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

      <FollowCamera>
        <ContactShadows
          position={[0, GROUND_Y + 0.02, 0]}
          opacity={0.32}
          scale={[24, 6]}
          blur={2.2}
          far={4}
          resolution={512}
          color="#3f5a2e"
        />
      </FollowCamera>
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
          dpr={[1, 1.5]}
          frameloop={tabVisible ? "always" : "never"}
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
