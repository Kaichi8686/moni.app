"use client";

/**
 * 建物の前の通り（歩道・車道・街路樹・街灯・奥のビル群）と、通行人・タクシー。
 * プロジェクト一覧の街並みと、オフィスの外観カメラで使う。
 */
import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WaterTower } from "@/components/project-office/NycBuildings3D";

/** 建物の底と地面の高さ */
export const GROUND_Y = -0.66;
/** 選んでいる建物の前後いくつ分を描くか */
export const RENDER_RANGE = 3;
export const CAM_FOV = 34;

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
export type WalkerLook = { shirt: string; pants: string; skin: string; hair: string; bag?: string };
export const WALKER_LOOKS: WalkerLook[] = [
  { shirt: "#e8875a", pants: "#3f4a5a", skin: "#f2c9a5", hair: "#3b2a20", bag: "#c24a22" },
  { shirt: "#5f8fd0", pants: "#2f3438", skin: "#c98f65", hair: "#1f1a17" },
  { shirt: "#f2c14e", pants: "#6b4f3a", skin: "#f5d7bd", hair: "#8a5a34" },
  { shirt: "#8A3FFC", pants: "#3c4148", skin: "#8d5a3b", hair: "#1f1a17", bag: "#f3e6d4" },
  { shirt: "#7fbf55", pants: "#4a4e63", skin: "#eec19c", hair: "#c9a26b" },
];
const WALK_LANES = [1.12, 1.3];

type WalkerState = { active: boolean; x: number; dir: 1 | -1; speed: number; wait: number; lane: number; t: number };

export function Walker({
  look,
  seed,
  range,
}: {
  look: WalkerLook;
  seed: number;
  /** 歩く範囲（原点から左右）。省くと、正面から見るカメラの画面幅に合わせる */
  range?: number;
}) {
  const root = useRef<THREE.Group>(null);
  const st = useRef<WalkerState>({ active: false, x: 0, dir: 1, speed: 0.6, wait: 1 + seed * 2.3, lane: 0, t: 0 });

  useFrame(({ camera, size }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const s = st.current;
    const g = root.current;
    if (!g) return;
    const tanH = Math.tan(THREE.MathUtils.degToRad(CAM_FOV / 2)) * (size.width / Math.max(1, size.height));
    const half = range ?? (camera.position.z - 1.2) * tanH + 1.2;
    const center = range === undefined ? camera.position.x : 0;
    if (!s.active) {
      g.visible = false;
      s.wait -= dt;
      if (s.wait <= 0) {
        s.active = true;
        s.dir = Math.random() < 0.5 ? 1 : -1;
        s.speed = 0.45 + Math.random() * 0.3;
        s.lane = WALK_LANES[Math.floor(Math.random() * WALK_LANES.length)]!;
        s.x = center - s.dir * half;
      }
      return;
    }
    s.t += dt;
    s.x += s.dir * s.speed * dt;
    g.visible = true;
    g.position.set(s.x, GROUND_Y + Math.abs(Math.sin(s.t * 9)) * 0.012, s.lane);
    g.rotation.y = s.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    if ((s.x - center) * s.dir > half + 0.5) {
      s.active = false;
      s.wait = 3 + Math.random() * 9;
    }
  });

  return (
    <group ref={root} visible={false}>
      <WalkerFigure look={look} getSwing={() => Math.sin(st.current.t * 9)} />
    </group>
  );
}

/** 通行人の体。getSwing は手足の振り（-1〜1、0 で立ち止まり） */
export function WalkerFigure({ look, getSwing }: { look: WalkerLook; getSwing: () => number }) {
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);

  useFrame(() => {
    const swing = getSwing() * 0.55;
    if (legL.current) legL.current.rotation.x = swing;
    if (legR.current) legR.current.rotation.x = -swing;
    if (armL.current) armL.current.rotation.x = -swing * 0.8;
    if (armR.current) armR.current.rotation.x = swing * 0.8;
  });

  return (
    <group>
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
export function Taxi({ range }: { range?: number } = {}) {
  const root = useRef<THREE.Group>(null);
  const wheels = useRef<THREE.Group[]>([]);
  const st = useRef({ active: false, x: 0, dir: 1 as 1 | -1, wait: 4, z: 0 });
  useFrame(({ camera, size }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const s = st.current;
    const g = root.current;
    if (!g) return;
    const tanH = Math.tan(THREE.MathUtils.degToRad(CAM_FOV / 2)) * (size.width / Math.max(1, size.height));
    const half = range ?? (camera.position.z - 2.3) * tanH + 1.5;
    const center = range === undefined ? camera.position.x : 0;
    if (!s.active) {
      g.visible = false;
      s.wait -= dt;
      if (s.wait <= 0) {
        s.active = true;
        s.dir = Math.random() < 0.5 ? 1 : -1;
        // 右側通行：手前の車線は右へ、奥の車線は左へ
        s.z = s.dir > 0 ? ROAD_Z1 - 0.42 : CURB_Z + 0.42;
        s.x = center - s.dir * half;
      }
      return;
    }
    s.x += s.dir * 2.1 * dt;
    g.visible = true;
    g.position.set(s.x, GROUND_Y, s.z);
    g.rotation.y = s.dir > 0 ? 0 : Math.PI;
    for (const w of wheels.current) if (w) w.rotation.x -= 2.1 * dt * 9;
    if ((s.x - center) * s.dir > half + 0.5) {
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
export function Town({ centerIndex, spacing }: { centerIndex: number; spacing: number }) {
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

export function Clouds() {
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
