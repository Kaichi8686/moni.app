"use client";

/**
 * 起業したての「お金がない頃の作業場」倉庫。
 * 半開きのシャッターの中に、ドア板の机・古いPC・寝袋・自作サーバーが見える。
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";

type V3 = [number, number, number];

export const WAREHOUSE_COLORS = {
  wall: "#8fb8b0",
  rib: "#a6ccc3",
  wallInside: "#c99f6f",
  roof: "#d9775a",
  roofRib: "#e89274",
  rust: "#a8603f",
  wood: "#c8925a",
  woodDark: "#8f6138",
  metal: "#cfd5d6",
  metalDark: "#6f7a80",
  cardboard: "#d6a96d",
  tape: "#f1dcae",
  floor: "#b9b0a2",
  cream: "#fff4dc",
  dark: "#3c4148",
} as const;
const C = WAREHOUSE_COLORS;

/** 角の丸い箱（どうぶつの森風のぽってり感） */
export function Block({
  p,
  s,
  c,
  r,
  rot,
  glow,
}: {
  p: V3;
  s: V3;
  c: string;
  r?: number;
  rot?: V3;
  glow?: number;
}) {
  const radius = Math.min(r ?? 0.03, Math.min(...s) * 0.45);
  return (
    <RoundedBox args={s} radius={radius} smoothness={3} position={p} rotation={rot} castShadow receiveShadow>
      <meshStandardMaterial color={c} roughness={0.85} emissive={glow ? c : "#000000"} emissiveIntensity={glow ?? 0} />
    </RoundedBox>
  );
}

export function Cyl({ p, r, h, c, rot, rTop }: { p: V3; r: number; h: number; c: string; rot?: V3; rTop?: number }) {
  return (
    <mesh position={p} rotation={rot} castShadow receiveShadow>
      <cylinderGeometry args={[rTop ?? r, r, h, 14]} />
      <meshStandardMaterial color={c} roughness={0.8} />
    </mesh>
  );
}

const W = 1.96;
const D = 1.4;
const H = 1.18;
const T = 0.08;
const RISE = 0.46;
const HALF = W / 2;
const SLOPE = Math.atan2(RISE, HALF);
const SLAB = Math.hypot(RISE, HALF) + 0.17;

function Gable({ z }: { z: number }) {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-HALF, 0);
    s.lineTo(HALF, 0);
    s.lineTo(0, RISE);
    s.closePath();
    return s;
  }, []);
  return (
    <mesh position={[0, H, z - T / 2]} castShadow receiveShadow>
      <extrudeGeometry args={[shape, { depth: T, bevelEnabled: false }]} />
      <meshStandardMaterial color={C.wall} roughness={0.85} />
    </mesh>
  );
}

/** トタン屋根（片側） */
function RoofSide({ dir }: { dir: -1 | 1 }) {
  const cx = dir * (HALF / 2 + 0.05);
  const cy = H + RISE / 2 + 0.02;
  return (
    <group position={[cx, cy, 0]} rotation={[0, 0, -dir * SLOPE]}>
      <Block p={[0, 0, 0]} s={[SLAB, 0.08, D + 0.26]} c={C.roof} />
      {[-0.66, -0.4, -0.14, 0.12, 0.38, 0.64].map((z) => (
        <Cyl key={z} p={[0, 0.045, z]} r={0.032} h={SLAB} c={C.roofRib} rot={[0, 0, Math.PI / 2]} />
      ))}
    </group>
  );
}

function ServerLights() {
  const refs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (m) m.opacity = Math.sin(clock.elapsedTime * (2.3 + i) + i * 2) > 0 ? 1 : 0.2;
    });
  });
  return (
    <>
      {["#6dff8a", "#ffd34d", "#6dff8a"].map((color, i) => (
        <mesh key={i} position={[0.66 + i * 0.06, 0.44, 0.104]}>
          <circleGeometry args={[0.018, 10]} />
          <meshBasicMaterial
            ref={(m) => {
              refs.current[i] = m;
            }}
            color={color}
            transparent
          />
        </mesh>
      ))}
    </>
  );
}

function Interior() {
  return (
    <group>
      {/* 内壁と床 */}
      <Block p={[0, 0.56, -0.6]} s={[1.78, 1.04, 0.04]} c={C.wallInside} />
      <Block p={[0, 0.09, 0]} s={[1.8, 0.05, 1.26]} c={C.woodDark} />

      {/* ロケットの設計図 */}
      <group position={[-0.64, 0.72, -0.565]}>
        <Block p={[0, 0, 0]} s={[0.42, 0.34, 0.015]} c="#5f8fd0" glow={0.15} />
        <Cyl p={[0, -0.01, 0.015]} r={0.035} h={0.15} c={C.cream} />
        <mesh position={[0, 0.1, 0.015]}>
          <coneGeometry args={[0.035, 0.07, 12]} />
          <meshStandardMaterial color="#ff7a52" />
        </mesh>
        <Block p={[-0.05, -0.08, 0.015]} s={[0.04, 0.06, 0.015]} c="#ff7a52" rot={[0, 0, 0.5]} />
        <Block p={[0.05, -0.08, 0.015]} s={[0.04, 0.06, 0.015]} c="#ff7a52" rot={[0, 0, -0.5]} />
      </group>
      {/* 付せん */}
      {[
        [0.14, 0.8, "#ffe27a"],
        [0.27, 0.76, "#ff9fb4"],
        [0.17, 0.65, "#a8e28a"],
      ].map(([x, y, c]) => (
        <Block key={String(c)} p={[x as number, y as number, -0.57]} s={[0.1, 0.1, 0.012]} c={c as string} glow={0.2} />
      ))}

      {/* ドア板の机（脚は木箱） */}
      <Block p={[-0.18, 0.4, -0.22]} s={[1.02, 0.055, 0.44]} c={C.wood} />
      <Cyl p={[0.23, 0.431, -0.07]} r={0.022} h={0.012} c="#f2c14e" />
      <Block p={[-0.58, 0.24, -0.22]} s={[0.2, 0.27, 0.3]} c={C.woodDark} />
      <Block p={[0.22, 0.24, -0.22]} s={[0.2, 0.27, 0.3]} c={C.woodDark} />

      {/* 古いブラウン管PC */}
      <Block p={[-0.25, 0.6, -0.3]} s={[0.36, 0.3, 0.26]} c="#e8dfc8" r={0.05} />
      <Block p={[-0.25, 0.61, -0.165]} s={[0.28, 0.21, 0.015]} c="#24436b" glow={0.5} />
      {[0.06, 0.02, -0.02, -0.06].map((y, i) => (
        <mesh key={y} position={[-0.29 + (i % 2) * 0.025, 0.61 + y, -0.154]}>
          <planeGeometry args={[i % 2 ? 0.13 : 0.17, 0.016]} />
          <meshBasicMaterial color={i === 2 ? "#ffd34d" : "#7dffb0"} />
        </mesh>
      ))}
      <Block p={[-0.25, 0.445, -0.07]} s={[0.32, 0.03, 0.12]} c="#d8cfb8" />
      {/* マグと栄養ドリンク */}
      <Cyl p={[0.08, 0.48, -0.16]} r={0.04} h={0.09} c="#ff8a65" />
      <Cyl p={[0.2, 0.485, -0.3]} r={0.028} h={0.11} c="#7ec8e3" />
      <Cyl p={[0.27, 0.485, -0.24]} r={0.028} h={0.11} c="#ff6f61" />

      {/* 椅子がわりの木箱とクッション */}
      <Block p={[-0.27, 0.22, 0.14]} s={[0.24, 0.2, 0.22]} c={C.wood} />
      <Block p={[-0.27, 0.345, 0.14]} s={[0.22, 0.06, 0.2]} c="#e5654f" r={0.03} />

      {/* 床に敷いた寝袋 */}
      <Block p={[-0.68, 0.16, 0.2]} s={[0.34, 0.09, 0.66]} c="#5b7fc7" r={0.045} />
      <Block p={[-0.68, 0.2, -0.04]} s={[0.26, 0.09, 0.17]} c={C.cream} r={0.045} />
      <Block p={[-0.68, 0.215, 0.3]} s={[0.35, 0.03, 0.08]} c="#f2c14e" />

      {/* 自作サーバー */}
      <Block p={[0.72, 0.34, -0.08]} s={[0.28, 0.46, 0.36]} c={C.dark} />
      <ServerLights />
      {[0.34, 0.28, 0.22].map((y) => (
        <Block key={y} p={[0.72, y, 0.105]} s={[0.2, 0.022, 0.008]} c={C.metalDark} />
      ))}

      {/* ピザの空き箱 */}
      <Block p={[0.34, 0.14, 0.32]} s={[0.34, 0.045, 0.34]} c={C.cardboard} rot={[0, 0.3, 0]} />
      <Block p={[0.35, 0.19, 0.31]} s={[0.34, 0.045, 0.34]} c="#e3bd83" rot={[0, -0.15, 0]} />

      {/* 床を這うケーブル */}
      <mesh position={[0.3, 0.125, 0.02]} rotation={[Math.PI / 2, 0, 0.5]}>
        <torusGeometry args={[0.3, 0.012, 6, 30, Math.PI * 1.15]} />
        <meshStandardMaterial color="#f28c38" />
      </mesh>

      {/* 裸電球 */}
      <Cyl p={[0.3, 1.06, 0.12]} r={0.006} h={0.4} c={C.dark} />
      <Cyl p={[0.3, 0.87, 0.12]} r={0.03} h={0.05} c={C.metalDark} />
      <mesh position={[0.3, 0.81, 0.12]}>
        <sphereGeometry args={[0.055, 14, 14]} />
        <meshBasicMaterial color="#fff0a8" />
      </mesh>
      <mesh position={[0.3, 0.81, 0.12]}>
        <sphereGeometry args={[0.13, 14, 14]} />
        <meshBasicMaterial color="#ffd86b" transparent opacity={0.25} depthWrite={false} />
      </mesh>
      <pointLight position={[0.3, 0.76, 0.2]} color="#ffc46b" intensity={0.9} distance={1.7} />
    </group>
  );
}

function SideWindow({ x }: { x: number }) {
  const out = Math.sign(x);
  return (
    <group position={[x, 0.66, 0]}>
      <Block p={[0, 0, 0]} s={[0.05, 0.42, 0.52]} c={C.cream} />
      <Block p={[out * 0.022, 0, 0]} s={[0.02, 0.32, 0.42]} c="#ffe7a3" glow={0.35} />
      <Block p={[out * 0.036, 0, 0]} s={[0.015, 0.33, 0.03]} c={C.cream} />
      {/* ひび割れを留めたテープ */}
      <Block p={[out * 0.042, 0.05, 0.1]} s={[0.012, 0.05, 0.2]} c={C.tape} rot={[0.7, 0, 0]} />
      <Block p={[out * 0.044, 0.05, 0.1]} s={[0.012, 0.05, 0.2]} c={C.tape} rot={[-0.7, 0, 0]} />
    </group>
  );
}

export function Warehouse3D() {
  const ribsZ = [-0.56, -0.4, -0.24, 0.24, 0.4, 0.56];
  const ribsX = [-0.84, -0.66, -0.48, -0.3, -0.12, 0.06, 0.24, 0.42, 0.6, 0.78];
  return (
    <group>
      {/* コンクリの土台 */}
      <Block p={[0, 0.045, 0.05]} s={[W + 0.14, 0.09, D + 0.24]} c={C.floor} r={0.04} />

      {/* 後ろ・左右の壁 */}
      <Block p={[0, H / 2, -D / 2 + T / 2]} s={[W, H, T]} c={C.wall} />
      {[-1, 1].map((d) => (
        <group key={d}>
          <Block p={[d * (HALF - T / 2), H / 2, 0]} s={[T, H, D]} c={C.wall} />
          {ribsZ.map((z) => (
            <Cyl key={z} p={[d * HALF, H / 2 + 0.03, z]} r={0.028} h={H - 0.08} c={C.rib} />
          ))}
          <SideWindow x={d * (HALF + 0.015)} />
          {/* 正面の柱 */}
          <Block p={[d * 0.93, H / 2, D / 2 - 0.02]} s={[0.13, H, 0.13]} c={C.woodDark} r={0.04} />
        </group>
      ))}
      {ribsX.map((x) => (
        <Cyl key={x} p={[x, H / 2 + 0.03, -D / 2]} r={0.028} h={H - 0.08} c={C.rib} />
      ))}

      <Gable z={D / 2 - T / 2} />
      <Gable z={-D / 2 + T / 2} />
      <RoofSide dir={-1} />
      <RoofSide dir={1} />
      <Cyl p={[0, H + RISE + 0.085, 0]} r={0.06} h={D + 0.3} c={C.rust} rot={[Math.PI / 2, 0, 0]} />

      {/* 屋根の継ぎはぎ */}
      <group position={[-0.5, H + RISE / 2 + 0.11, 0.18]} rotation={[0, 0, SLOPE]}>
        <Block p={[0, 0, 0]} s={[0.34, 0.025, 0.38]} c={C.metal} />
      </group>
      {/* 煙突パイプ */}
      <Cyl p={[0.56, H + 0.38, -0.3]} r={0.065} h={0.42} c={C.metalDark} />
      <Cyl p={[0.56, H + 0.62, -0.3]} r={0.11} rTop={0.03} h={0.09} c={C.dark} />

      {/* 巻き上げたシャッター */}
      <Cyl p={[0, H - 0.02, D / 2 + 0.03]} r={0.09} h={1.78} c={C.metal} rot={[0, 0, Math.PI / 2]} />
      <Block p={[0, H - 0.115, D / 2 + 0.06]} s={[1.74, 0.05, 0.035]} c={C.metalDark} r={0.015} />

      {/* 丸窓 */}
      <group position={[0, H + 0.19, D / 2 + 0.005]}>
        <mesh>
          <torusGeometry args={[0.13, 0.028, 10, 24]} />
          <meshStandardMaterial color={C.cream} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.125, 24]} />
          <meshStandardMaterial color="#ffe7a3" emissive="#ffd86b" emissiveIntensity={0.4} />
        </mesh>
        <Block p={[0, 0, 0.012]} s={[0.25, 0.022, 0.015]} c={C.cream} />
        <Block p={[0, 0, 0.012]} s={[0.022, 0.25, 0.015]} c={C.cream} />
      </group>

      <Interior />

      {/* 外の段ボール */}
      <group position={[1.0, 0, 0.72]}>
        <Block p={[0, 0.14, 0]} s={[0.32, 0.28, 0.3]} c={C.cardboard} rot={[0, -0.25, 0]} />
        <Block p={[0, 0.285, 0]} s={[0.08, 0.012, 0.3]} c={C.tape} rot={[0, -0.25, 0]} />
        <Block p={[-0.01, 0.39, -0.01]} s={[0.21, 0.19, 0.2]} c="#c99a60" rot={[0, 0.2, 0]} />
      </group>
      {/* ドラム缶と中古タイヤ */}
      <group position={[-1.04, 0, 0.62]}>
        <Cyl p={[0, 0.2, 0]} r={0.14} h={0.4} c="#e2a23c" />
        <Cyl p={[0, 0.1, 0]} r={0.148} h={0.035} c={C.woodDark} />
        <Cyl p={[0, 0.3, 0]} r={0.148} h={0.035} c={C.woodDark} />
      </group>
      {/* まるい草むら */}
      {[
        [-1.14, 0.12, 0.15, 0.17],
        [-1.12, 0.09, 0.34, 0.12],
        [1.13, 0.12, -0.2, 0.18],
        [1.12, 0.08, 0.04, 0.11],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x!, y!, z!]} castShadow>
          <sphereGeometry args={[r!, 14, 12]} />
          <meshStandardMaterial color={i % 2 ? "#7fbf55" : "#64a846"} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}
