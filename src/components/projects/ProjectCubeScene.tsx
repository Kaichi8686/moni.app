"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Html } from "@react-three/drei";
import { useDrag } from "@use-gesture/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import * as THREE from "three";
import { OfficeBuilding3D } from "@/components/project-office/OfficeBuilding3D";
import { NYC_BUILDING_HEIGHT, WaterTower } from "@/components/project-office/NycBuildings3D";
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

function useCanvasTexture(
  key: string,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeat: [number, number],
  size = 128,
) {
  const [rx, ry] = repeat;
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    draw(ctx, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- painters are stable module-level functions
  }, [key, rx, ry, size]);
}

/** 歩道のコンクリート板 */
function paintSidewalk(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = "#d9d4cb";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#e4dfd6";
  ctx.fillRect(3, 3, size / 2 - 6, size / 2 - 6);
  ctx.fillRect(size / 2 + 3, size / 2 + 3, size / 2 - 6, size / 2 - 6);
  ctx.fillStyle = "#dedad1";
  ctx.fillRect(size / 2 + 3, 3, size / 2 - 6, size / 2 - 6);
  ctx.fillRect(3, size / 2 + 3, size / 2 - 6, size / 2 - 6);
}

/** アスファルト（細かい粒） */
function paintAsphalt(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = "#6d7076";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 260; i += 1) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 12543.123) % 1;
    ctx.fillStyle = i % 2 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.08)";
    ctx.fillRect(Math.abs(x) * size, Math.abs(y) * size, 2, 2);
  }
}

/** 遠くのビルの窓 */
function paintWindows(ctx: CanvasRenderingContext2D, size: number) {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  const cell = size / 4;
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const lit = Math.abs(Math.sin((r * 4 + c) * 3.7)) > 0.72;
      ctx.fillStyle = lit ? "#fff3cc" : "#c4d2de";
      ctx.fillRect(c * cell + cell * 0.22, r * cell + cell * 0.2, cell * 0.56, cell * 0.55);
    }
  }
}

function hash01(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function Puff({ p, r, c }: { p: [number, number, number]; r: number; c: string }) {
  return (
    <mesh position={p}>
      <sphereGeometry args={[r, 16, 12]} />
      <meshStandardMaterial color={c} roughness={1} />
    </mesh>
  );
}

/** 歩道の街路樹（四角い植えます付き） */
function StreetTree({ x }: { x: number }) {
  return (
    <group position={[x, GROUND_Y, CURB_Z - 0.1]}>
      <mesh position={[0, 0.012, 0]}>
        <boxGeometry args={[0.42, 0.024, 0.32]} />
        <meshStandardMaterial color="#6b4f3a" roughness={1} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <boxGeometry args={[0.46, 0.02, 0.36]} />
        <meshStandardMaterial color="#b9b2a6" roughness={1} />
      </mesh>
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.045, 0.06, 0.84, 10]} />
        <meshStandardMaterial color="#7a5636" />
      </mesh>
      <Puff p={[0, 1.02, 0]} r={0.36} c="#5fa84a" />
      <Puff p={[-0.24, 0.9, 0.06]} r={0.24} c="#6cb553" />
      <Puff p={[0.25, 0.92, 0.02]} r={0.25} c="#56a044" />
    </group>
  );
}

/** ニューヨークの街灯（深緑の柱から、道路側へ腕がのびる） */
function StreetLamp({ x }: { x: number }) {
  const pole = "#2f4a3c";
  return (
    <group position={[x, GROUND_Y, CURB_Z - 0.08]}>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.07, 0.09, 0.16, 12]} />
        <meshStandardMaterial color={pole} />
      </mesh>
      <mesh position={[0, 0.8, 0]}>
        <cylinderGeometry args={[0.025, 0.035, 1.5, 10]} />
        <meshStandardMaterial color={pole} />
      </mesh>
      <mesh position={[0, 1.55, 0.18]} rotation={[Math.PI / 2 - 0.35, 0, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.42, 8]} />
        <meshStandardMaterial color={pole} />
      </mesh>
      <mesh position={[0, 1.6, 0.4]} scale={[1, 0.45, 1.3]}>
        <sphereGeometry args={[0.1, 14, 12]} />
        <meshStandardMaterial color={pole} />
      </mesh>
      <mesh position={[0, 1.56, 0.4]} scale={[1, 0.3, 1.2]}>
        <sphereGeometry args={[0.075, 14, 12]} />
        <meshStandardMaterial color="#fff2c4" emissive="#ffd86b" emissiveIntensity={0.6} />
      </mesh>
    </group>
  );
}

function Hydrant({ x }: { x: number }) {
  return (
    <group position={[x, GROUND_Y, CURB_Z - 0.14]}>
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.045, 0.055, 0.2, 12]} />
        <meshStandardMaterial color="#d6453a" />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <sphereGeometry args={[0.05, 12, 10]} />
        <meshStandardMaterial color="#e0b13a" />
      </mesh>
      <mesh position={[0, 0.13, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.022, 0.15, 8]} />
        <meshStandardMaterial color="#d6453a" />
      </mesh>
    </group>
  );
}

function TrashCan({ x }: { x: number }) {
  return (
    <group position={[x, GROUND_Y, CURB_Z - 0.14]}>
      <mesh position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.08, 0.07, 0.26, 14]} />
        <meshStandardMaterial color="#3f6b4f" />
      </mesh>
      <mesh position={[0, 0.265, 0]}>
        <torusGeometry args={[0.08, 0.012, 6, 18]} />
        <meshStandardMaterial color="#2f4a3c" />
      </mesh>
    </group>
  );
}

/** 横断歩道 */
function Crosswalk({ x }: { x: number }) {
  const stripes = 7;
  const len = ROAD_Z1 - CURB_Z - 0.1;
  return (
    <group position={[x, GROUND_Y + 0.012, (CURB_Z + ROAD_Z1) / 2]}>
      {Array.from({ length: stripes }, (_, i) => (
        <mesh key={i} position={[-0.42 + i * 0.14, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.08, len]} />
          <meshStandardMaterial color="#f4f2ec" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

const SKYLINE_COLORS = ["#ddd3c6", "#d2c6ba", "#c9d3dc", "#e2d9cc", "#c3ced8", "#d8cabd"] as const;

/** 奥に並ぶビル群（区画ごとに決まった形） */
function BackdropBlock({ slot, spacing, row }: { slot: number; spacing: number; row: 0 | 1 }) {
  const windows = useCanvasTexture("win", paintWindows, [1, 1], 64);
  const blocks = useMemo(() => {
    const n = slot * 2 + row * 31;
    const count = 2;
    return Array.from({ length: count }, (_, j) => {
    const h = row === 0 ? 1.6 + hash01(n * 3 + j) * 1.8 : 4.5 + hash01(n * 5 + j) * 6;
    const w = (spacing / count) * (0.8 + hash01(n * 7 + j) * 0.25);
    const x = slot * spacing - spacing / 2 + (j + 0.5) * (spacing / count);
    const z = row === 0 ? -3.6 - hash01(n + j) * 0.6 : -10 - hash01(n * 11 + j) * 2;
    const color = SKYLINE_COLORS[Math.floor(hash01(n * 13 + j) * SKYLINE_COLORS.length)]!;
    const tower = row === 0 && hash01(n * 17 + j) < 0.35;
    const tex = windows.clone();
    tex.repeat.set(Math.max(1, Math.round(w / 0.55)), Math.max(1, Math.round(h / 0.55)));
    tex.needsUpdate = true;
    return { h, w, x, z, color, tower, tex, key: j };
    });
  }, [row, slot, spacing, windows]);
  return (
    <>
      {blocks.map((b) => {
        return (
          <group key={b.key} position={[b.x, GROUND_Y, b.z]}>
            <mesh position={[0, b.h / 2, 0]}>
              <boxGeometry args={[b.w, b.h, 1.4]} />
              <meshStandardMaterial color={b.color} map={b.tex} roughness={0.95} />
            </mesh>
            <mesh position={[0, b.h + 0.04, 0]}>
              <boxGeometry args={[b.w + 0.06, 0.08, 1.46]} />
              <meshStandardMaterial color="#e9e4da" roughness={1} />
            </mesh>
            {b.tower ? <WaterTower p={[b.w * 0.2, b.h + 0.08, 0]} s={0.9} /> : null}
          </group>
        );
      })}
    </>
  );
}

/** 歩道を、ときどき人が歩いていく */
type WalkerLook = { shirt: string; pants: string; skin: string; hair: string; bag?: string };
const WALKER_LOOKS: WalkerLook[] = [
  { shirt: "#e8875a", pants: "#3f4a5a", skin: "#f2c9a5", hair: "#3b2a20", bag: "#c24a22" },
  { shirt: "#5f8fd0", pants: "#2f3438", skin: "#c98f65", hair: "#1f1a17" },
  { shirt: "#f2c14e", pants: "#6b4f3a", skin: "#f5d7bd", hair: "#8a5a34" },
  { shirt: "#8A3FFC", pants: "#3c4148", skin: "#8d5a3b", hair: "#1f1a17", bag: "#f3e6d4" },
  { shirt: "#7fbf55", pants: "#4a4e63", skin: "#eec19c", hair: "#c9a26b" },
];
const WALK_LANES = [1.12, 1.3];

type WalkerState = { active: boolean; x: number; dir: 1 | -1; speed: number; wait: number; lane: number; t: number };

function Walker({ look, seed }: { look: WalkerLook; seed: number }) {
  const root = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const st = useRef<WalkerState>({ active: false, x: 0, dir: 1, speed: 0.6, wait: 1 + seed * 2.3, lane: 0, t: 0 });

  useFrame(({ camera, size }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const s = st.current;
    const g = root.current;
    if (!g) return;
    const tanH = Math.tan(THREE.MathUtils.degToRad(CAM_FOV / 2)) * (size.width / Math.max(1, size.height));
    const half = (camera.position.z - 1.2) * tanH + 1.2;
    if (!s.active) {
      g.visible = false;
      s.wait -= dt;
      if (s.wait <= 0) {
        s.active = true;
        s.dir = Math.random() < 0.5 ? 1 : -1;
        s.speed = 0.45 + Math.random() * 0.3;
        s.lane = WALK_LANES[Math.floor(Math.random() * WALK_LANES.length)]!;
        s.x = camera.position.x - s.dir * half;
      }
      return;
    }
    s.t += dt;
    s.x += s.dir * s.speed * dt;
    g.visible = true;
    g.position.set(s.x, GROUND_Y + Math.abs(Math.sin(s.t * 9)) * 0.012, s.lane);
    g.rotation.y = s.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const swing = Math.sin(s.t * 9) * 0.55;
    if (legL.current) legL.current.rotation.x = swing;
    if (legR.current) legR.current.rotation.x = -swing;
    if (armL.current) armL.current.rotation.x = -swing * 0.8;
    if (armR.current) armR.current.rotation.x = swing * 0.8;
    if ((s.x - camera.position.x) * s.dir > half + 0.5) {
      s.active = false;
      s.wait = 3 + Math.random() * 9;
    }
  });

  return (
    <group ref={root} visible={false}>
      {[
        [legL, -0.045],
        [legR, 0.045],
      ].map(([ref, x]) => (
        <group key={x as number} ref={ref as RefObject<THREE.Group | null>} position={[x as number, 0.2, 0]}>
          <mesh position={[0, -0.1, 0]}>
            <cylinderGeometry args={[0.028, 0.026, 0.2, 8]} />
            <meshStandardMaterial color={look.pants} />
          </mesh>
          <mesh position={[0, -0.2, 0.015]} scale={[1, 0.6, 1.5]}>
            <sphereGeometry args={[0.03, 8, 8]} />
            <meshStandardMaterial color="#2f3438" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.3, 0]} scale={[1, 1.15, 0.75]}>
        <sphereGeometry args={[0.1, 14, 12]} />
        <meshStandardMaterial color={look.shirt} roughness={0.9} />
      </mesh>
      {[
        [armL, -0.11],
        [armR, 0.11],
      ].map(([ref, x]) => (
        <group key={x as number} ref={ref as RefObject<THREE.Group | null>} position={[x as number, 0.36, 0]}>
          <mesh position={[0, -0.07, 0]}>
            <cylinderGeometry args={[0.022, 0.02, 0.15, 8]} />
            <meshStandardMaterial color={look.shirt} />
          </mesh>
          <mesh position={[0, -0.15, 0]}>
            <sphereGeometry args={[0.022, 8, 8]} />
            <meshStandardMaterial color={look.skin} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.5, 0]}>
        <sphereGeometry args={[0.085, 16, 14]} />
        <meshStandardMaterial color={look.skin} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.53, -0.01]} scale={[1.05, 0.8, 1.05]}>
        <sphereGeometry args={[0.087, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={look.hair} roughness={1} />
      </mesh>
      {look.bag ? (
        <mesh position={[0.1, 0.24, -0.02]}>
          <boxGeometry args={[0.05, 0.12, 0.1]} />
          <meshStandardMaterial color={look.bag} />
        </mesh>
      ) : null}
    </group>
  );
}

/** ときどき通りすぎるイエローキャブ */
function Taxi() {
  const root = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.Group[]>([]);
  const st = useRef({ active: false, x: 0, dir: 1 as 1 | -1, wait: 4, z: 0 });
  useFrame(({ camera, size }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const s = st.current;
    const g = root.current;
    if (!g) return;
    const tanH = Math.tan(THREE.MathUtils.degToRad(CAM_FOV / 2)) * (size.width / Math.max(1, size.height));
    const half = (camera.position.z - 2.3) * tanH + 1.5;
    if (!s.active) {
      g.visible = false;
      s.wait -= dt;
      if (s.wait <= 0) {
        s.active = true;
        s.dir = Math.random() < 0.5 ? 1 : -1;
        // 右側通行：手前の車線は右へ、奥の車線は左へ
        s.z = s.dir > 0 ? ROAD_Z1 - 0.42 : CURB_Z + 0.42;
        s.x = camera.position.x - s.dir * half;
      }
      return;
    }
    s.x += s.dir * 2.1 * dt;
    g.visible = true;
    g.position.set(s.x, GROUND_Y, s.z);
    g.rotation.y = s.dir > 0 ? 0 : Math.PI;
    for (const w of wheels.current) if (w) w.rotation.x -= 2.1 * dt * 9;
    if ((s.x - camera.position.x) * s.dir > half + 0.5) {
      s.active = false;
      s.wait = 6 + Math.random() * 10;
    }
  });
  const yellow = "#f7c531";
  return (
    <group ref={root} visible={false}>
      <group rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.17, 0]}>
          <boxGeometry args={[0.42, 0.18, 0.92]} />
          <meshStandardMaterial color={yellow} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.32, -0.04]}>
          <boxGeometry args={[0.38, 0.15, 0.48]} />
          <meshStandardMaterial color={yellow} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.32, -0.04]}>
          <boxGeometry args={[0.39, 0.1, 0.42]} />
          <meshStandardMaterial color="#5b7a95" roughness={0.2} />
        </mesh>
        <mesh position={[0, 0.42, -0.04]}>
          <boxGeometry args={[0.16, 0.05, 0.08]} />
          <meshStandardMaterial color="#fff8ea" emissive="#fff2c4" emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0, 0.2, 0]}>
          <boxGeometry args={[0.425, 0.025, 0.6]} />
          <meshStandardMaterial color="#2f3438" />
        </mesh>
        {[-0.44, 0.44].map((z) =>
          [-0.12, 0.12].map((x) => (
            <mesh key={`${x}${z}`} position={[x, 0.2, z * 1.02]}>
              <boxGeometry args={[0.07, 0.05, 0.02]} />
              <meshBasicMaterial color={z > 0 ? "#fff6d0" : "#ff6b5b"} />
            </mesh>
          )),
        )}
        {[
          [-0.2, 0.3],
          [0.2, 0.3],
          [-0.2, -0.3],
          [0.2, -0.3],
        ].map(([x, z], i) => (
          <group
            key={i}
            position={[x!, 0.08, z!]}
            ref={(el) => {
              if (el) wheels.current[i] = el;
            }}
          >
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.08, 0.08, 0.06, 14]} />
              <meshStandardMaterial color="#2f3438" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/** 歩道の手前の端（縁石） */
const CURB_Z = 1.6;
const ROAD_Z1 = 3.1;
/** 歩道（0.4）とアスファルト（1.3）の模様がどちらも切れ目なくつながる長さ */
const TILE_PERIOD = 10.4;
const GROUND_LEN = TILE_PERIOD * 7;

/** 通り：歩道・車道・向かいの歩道、街路樹・街灯・消火栓、奥のビル群 */
function Town({ centerIndex, spacing }: { centerIndex: number; spacing: number }) {
  // 通りはループするので、地面は今いる場所のまわりだけに敷き、模様の周期ごとに付け替える
  const mid = Math.round((centerIndex * spacing) / TILE_PERIOD) * TILE_PERIOD;
  const len = GROUND_LEN;
  const sidewalkDepth = CURB_Z + 4;
  const sidewalk = useCanvasTexture("sidewalk", paintSidewalk, [len / 0.8, sidewalkDepth / 0.8]);
  const asphalt = useCanvasTexture("asphalt", paintAsphalt, [len / 1.3, (ROAD_Z1 - CURB_Z) / 1.3]);

  const slots: number[] = [];
  for (let i = centerIndex - RENDER_RANGE - 2; i <= centerIndex + RENDER_RANGE + 2; i += 1) slots.push(i);

  return (
    <group>
      {/* 建物の裏まで続く歩道（コンクリート） */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[mid, GROUND_Y - 0.005, CURB_Z - sidewalkDepth / 2]} receiveShadow>
        <planeGeometry args={[len, sidewalkDepth]} />
        <meshStandardMaterial map={sidewalk} roughness={1} />
      </mesh>
      {/* 奥のずっと先 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[mid, GROUND_Y - 0.01, -16]}>
        <planeGeometry args={[len, 30]} />
        <meshStandardMaterial color="#cfc9bf" roughness={1} />
      </mesh>
      {/* 車道 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[mid, GROUND_Y + 0.004, (CURB_Z + ROAD_Z1) / 2]} receiveShadow>
        <planeGeometry args={[len, ROAD_Z1 - CURB_Z]} />
        <meshStandardMaterial map={asphalt} roughness={1} />
      </mesh>
      {/* 中央の黄色い2本線 */}
      {[-0.035, 0.035].map((dz) => (
        <mesh key={dz} rotation={[-Math.PI / 2, 0, 0]} position={[mid, GROUND_Y + 0.008, (CURB_Z + ROAD_Z1) / 2 + dz]}>
          <planeGeometry args={[len, 0.035]} />
          <meshStandardMaterial color="#f2c14e" roughness={1} />
        </mesh>
      ))}
      {/* 縁石 */}
      {[CURB_Z, ROAD_Z1].map((z) => (
        <mesh key={z} position={[mid, GROUND_Y + 0.025, z]}>
          <boxGeometry args={[len, 0.05, 0.07]} />
          <meshStandardMaterial color="#bdb7ad" />
        </mesh>
      ))}
      {/* 向かいの歩道 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[mid, GROUND_Y + 0.002, ROAD_Z1 + 1.5]}>
        <planeGeometry args={[len, 3]} />
        <meshStandardMaterial map={sidewalk} roughness={1} />
      </mesh>

      {slots.map((i) => {
        const x = i * spacing;
        const edge = x + spacing / 2;
        const k = ((i % 4) + 4) % 4;
        return (
          <group key={i}>
            <StreetTree x={edge - 0.32} />
            <StreetLamp x={edge + 0.3} />
            {k === 0 ? <Hydrant x={x + 1.0} /> : null}
            {k === 2 ? <TrashCan x={x - 1.0} /> : null}
            {k === 1 ? <Crosswalk x={edge} /> : null}
            <BackdropBlock slot={i} spacing={spacing} row={0} />
            <BackdropBlock slot={i} spacing={spacing} row={1} />
          </group>
        );
      })}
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
        [-3.4, 5.6, -11],
        [2.8, 6.4, -12],
        [7, 5.2, -11.5],
      ].map(([x, y, z]) => (
        <group key={x} position={[x!, y!, z!]} scale={[1.5, 0.8, 0.8]}>
          <Puff p={[0, 0, 0]} r={0.5} c="#ffffff" />
          <Puff p={[-0.52, -0.1, 0]} r={0.36} c="#ffffff" />
          <Puff p={[0.55, -0.08, 0]} r={0.38} c="#ffffff" />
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
    <>
      {/* 午後の街のやわらかい光 */}
      <fog attach="fog" args={["#d9ebf7", 14, 34]} />
      <ambientLight intensity={0.85} />
      <hemisphereLight args={["#fff6dc", "#b8b0a2", 0.55]} />
      <directionalLight position={[5, 8, 6]} intensity={1.15} color="#fff1d6" />
      <directionalLight position={[-4, 3, -2]} intensity={0.35} color="#a8d4ff" />

      <CameraRig targetX={activeIndex * spacing} dist={dist} height={activeHeight} />
      <Clouds />
      <Town centerIndex={activeIndex} spacing={spacing} />
      {WALKER_LOOKS.map((look, i) => (
        <Walker key={i} look={look} seed={i} />
      ))}
      <Taxi />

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
          color="#4a4440"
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
