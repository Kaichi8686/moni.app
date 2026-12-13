"use client";

/**
 * プロジェクトの建物（外観）。レベルに合わせて、倉庫→小さなオフィス→…→プレミアムオフィスと育つ。
 * どうぶつの森風の丸みのある形。正面は +z（通り側）、底は y=0。横幅は通りの区画（約2.5）に収める。
 */
import { useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { Warehouse3D } from "@/components/project-office/Warehouse3D";
import { Ball, Block, Cyl, type V3 } from "@/components/project-office/ToyPrimitives";
import { projectHashIndex } from "@/lib/projects/projectCardVisual";

/** やわらかい外壁パレット */
const WALL_PALETTES = [
  { wall: "#f2d6b3", trim: "#fff4e2", roof: "#c45c3e", accent: "#6f9fc9" },
  { wall: "#d7e7c5", trim: "#fff8ea", roof: "#5f7a5a", accent: "#e0a83a" },
  { wall: "#f7d7e0", trim: "#fff6f0", roof: "#8b5a6b", accent: "#6f9fc9" },
  { wall: "#d9e4f5", trim: "#fffaf0", roof: "#4a627f", accent: "#e8a63a" },
  { wall: "#f6e2c2", trim: "#fffaf0", roof: "#8d6e4c", accent: "#5fa58a" },
  { wall: "#e8d5f2", trim: "#fff8f4", roof: "#5e4472", accent: "#e98a5b" },
] as const;

type Palette = (typeof WALL_PALETTES)[number];

const GLASS = "#ffe9a8";
const STONE = "#d8cfc0";
const WOOD = "#c8925a";
const WOOD_DARK = "#8f6138";

function shade(hex: string, f: number) {
  return `#${new THREE.Color(hex).multiplyScalar(f).getHexString()}`;
}

type Props = {
  expansionLevel: number;
  projectId?: string;
  /** 新規作成用の空き地 */
  createPlot?: boolean;
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerUp?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerLeave?: () => void;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
};

export function OfficeBuilding3D({
  expansionLevel,
  projectId = "default",
  createPlot = false,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onClick,
}: Props) {
  const palette = useMemo(() => {
    const idx = projectHashIndex(projectId, WALL_PALETTES.length);
    return WALL_PALETTES[idx] ?? WALL_PALETTES[0]!;
  }, [projectId]);

  const handlers = { onPointerDown, onPointerUp, onPointerLeave, onClick };

  return (
    <group {...handlers}>
      {createPlot ? (
        <EmptyLot />
      ) : expansionLevel <= 0 ? (
        <Warehouse3D />
      ) : expansionLevel === 1 ? (
        <SmallOffice p={palette} />
      ) : expansionLevel === 2 ? (
        <StandardOffice p={palette} />
      ) : expansionLevel === 3 ? (
        <ExpandedOffice p={palette} />
      ) : (
        <PremiumOffice p={palette} />
      )}
    </group>
  );
}

/* ───────────── 部品 ───────────── */

/** 切妻屋根（瓦の段つき）。y は軒の高さ */
function GableRoof({
  w,
  d,
  y,
  rise,
  color,
  wall,
}: {
  w: number;
  d: number;
  y: number;
  rise: number;
  color: string;
  wall: string;
}) {
  const half = w / 2;
  const slope = Math.atan2(rise, half);
  const slab = Math.hypot(rise, half) + 0.16;
  const rows = Math.max(3, Math.round(slab / 0.14));
  const gable = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-half, 0);
    s.lineTo(half, 0);
    s.lineTo(0, rise);
    s.closePath();
    return s;
  }, [half, rise]);
  return (
    <group>
      {[d / 2 - 0.04, -d / 2 + 0.04].map((z) => (
        <mesh key={z} position={[0, y, z - 0.04]} castShadow receiveShadow>
          <extrudeGeometry args={[gable, { depth: 0.08, bevelEnabled: false }]} />
          <meshStandardMaterial color={wall} roughness={0.85} />
        </mesh>
      ))}
      {([-1, 1] as const).map((dir) => (
        <group
          key={dir}
          position={[dir * (half / 2 + 0.04), y + rise / 2 + 0.03, 0]}
          rotation={[0, 0, -dir * slope]}
        >
          <Block p={[0, 0, 0]} s={[slab, 0.09, d + 0.3]} c={color} r={0.04} />
          {Array.from({ length: rows }, (_, i) => (
            <Cyl
              key={i}
              p={[-slab / 2 + (i + 0.5) * (slab / rows), 0.05, 0]}
              r={0.04}
              h={d + 0.3}
              c={shade(color, i % 2 ? 1.08 : 0.96)}
              rot={[Math.PI / 2, 0, 0]}
            />
          ))}
        </group>
      ))}
      <Cyl p={[0, y + rise + 0.07, 0]} r={0.065} h={d + 0.36} c={shade(color, 0.82)} rot={[Math.PI / 2, 0, 0]} />
    </group>
  );
}

/** 窓（枠・ガラス・十字の桟・植木箱） */
function Win({
  p,
  w = 0.42,
  h = 0.42,
  frame,
  flowers,
}: {
  p: V3;
  w?: number;
  h?: number;
  frame: string;
  flowers?: string;
}) {
  return (
    <group position={p}>
      <Block p={[0, 0, 0]} s={[w + 0.08, h + 0.08, 0.06]} c={frame} r={0.03} />
      <Block p={[0, 0, 0.025]} s={[w, h, 0.03]} c={GLASS} glow={0.35} />
      <Block p={[0, 0, 0.045]} s={[0.035, h, 0.02]} c={frame} />
      <Block p={[0, 0, 0.045]} s={[w, 0.035, 0.02]} c={frame} />
      {flowers ? (
        <group position={[0, -h / 2 - 0.07, 0.07]}>
          <Block p={[0, 0, 0]} s={[w + 0.06, 0.1, 0.12]} c={WOOD} r={0.02} />
          {[-0.36, -0.12, 0.12, 0.36].map((t, i) => (
            <Ball
              key={t}
              p={[t * w, 0.08, 0]}
              r={0.055}
              c={i % 2 ? flowers : "#6cb553"}
            />
          ))}
        </group>
      ) : null}
    </group>
  );
}

/** ドア（ひさし・ステップつき） */
function Door({
  p,
  color,
  frame,
  awning,
  double = false,
}: {
  p: V3;
  color: string;
  frame: string;
  awning?: string;
  double?: boolean;
}) {
  const w = double ? 0.62 : 0.36;
  const stripeCount = Math.round((w + 0.3) / 0.12);
  const stripeW = (w + 0.3) / stripeCount;
  const stripes = Array.from({ length: stripeCount }, (_, i) => -(w + 0.3) / 2 + (i + 0.5) * stripeW);
  return (
    <group position={p}>
      <Block p={[0, 0.34, 0]} s={[w + 0.1, 0.72, 0.06]} c={frame} r={0.03} />
      {double ? (
        [-0.155, 0.155].map((x) => (
          <group key={x}>
            <Block p={[x, 0.32, 0.03]} s={[0.28, 0.62, 0.04]} c={color} r={0.02} />
            <Block p={[x, 0.42, 0.055]} s={[0.18, 0.3, 0.015]} c={GLASS} glow={0.35} />
          </group>
        ))
      ) : (
        <>
          <Block p={[0, 0.32, 0.03]} s={[w, 0.62, 0.04]} c={color} r={0.02} />
          <Block p={[0, 0.47, 0.055]} s={[0.18, 0.14, 0.015]} c={GLASS} glow={0.35} />
        </>
      )}
      <Ball p={[double ? 0.04 : 0.12, 0.3, 0.07]} r={0.026} c="#f2c14e" />
      <Block p={[0, 0.02, 0.12]} s={[w + 0.24, 0.05, 0.2]} c={STONE} r={0.02} />
      {awning ? (
        <group position={[0, 0.78, 0.13]} rotation={[0.38, 0, 0]}>
          <Block p={[0, 0, 0]} s={[w + 0.3, 0.05, 0.3]} c={awning} r={0.02} />
          {stripes.map((x) => (
            <Block key={x} p={[x, 0.006, 0]} s={[stripeW / 2, 0.052, 0.3]} c="#fff8ea" />
          ))}
        </group>
      ) : null}
    </group>
  );
}

/** 横板の外壁 */
function Walls({ w, d, h, y = 0, color }: { w: number; d: number; h: number; y?: number; color: string }) {
  const lines = Math.floor(h / 0.15);
  const line = shade(color, 0.93);
  return (
    <group position={[0, y, 0]}>
      <Block p={[0, h / 2, 0]} s={[w, h, d]} c={color} r={0.05} />
      {Array.from({ length: lines }, (_, i) => (
        <Block key={i} p={[0, 0.15 * (i + 1), d / 2 + 0.003]} s={[w - 0.08, 0.014, 0.01]} c={line} r={0.004} />
      ))}
    </group>
  );
}

function Foundation({ w, d }: { w: number; d: number }) {
  return <Block p={[0, 0.06, 0]} s={[w + 0.08, 0.12, d + 0.08]} c={STONE} r={0.04} />;
}

/** 電球のアイコン入りの看板（moniの「ひらめき」） */
function IdeaSign({ p, color }: { p: V3; color: string }) {
  return (
    <group position={p}>
      <Block p={[0, 0, 0]} s={[0.62, 0.2, 0.05]} c={WOOD} r={0.03} />
      <Block p={[0, 0, 0.03]} s={[0.54, 0.14, 0.02]} c="#fff6e3" />
      <Ball p={[-0.17, 0.01, 0.05]} r={0.045} c="#ffd34d" />
      <Cyl p={[-0.17, -0.045, 0.05]} r={0.02} h={0.03} c="#9aa1a9" />
      {[0, 0.12, 0.24].map((x) => (
        <Block key={x} p={[-0.04 + x, 0, 0.045]} s={[0.08, 0.025, 0.01]} c={color} />
      ))}
    </group>
  );
}

function Bush({ p, r = 0.16, c = "#64a846" }: { p: V3; r?: number; c?: string }) {
  return (
    <group position={p}>
      <Ball p={[0, r * 0.8, 0]} r={r} c={c} />
      <Ball p={[r * 0.8, r * 0.6, 0.02]} r={r * 0.7} c={shade(c, 1.1)} />
      <Ball p={[-r * 0.8, r * 0.6, 0.02]} r={r * 0.7} c={shade(c, 0.94)} />
    </group>
  );
}

function Planter({ p, flower }: { p: V3; flower: string }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0.1, 0]} r={0.09} rTop={0.12} h={0.2} c="#d9774f" />
      <Ball p={[0, 0.27, 0]} r={0.12} c="#6cb553" />
      {[0, 2.1, 4.2].map((a) => (
        <Ball key={a} p={[Math.cos(a) * 0.07, 0.34, Math.sin(a) * 0.07]} r={0.04} c={flower} />
      ))}
    </group>
  );
}

function Bicycle({ p, color }: { p: V3; color: string }) {
  return (
    <group position={p} rotation={[0, 0.25, 0]}>
      {[-0.17, 0.17].map((x) => (
        <mesh key={x} position={[x, 0.13, 0]} castShadow>
          <torusGeometry args={[0.11, 0.018, 8, 22]} />
          <meshStandardMaterial color="#3c4148" />
        </mesh>
      ))}
      <Cyl p={[0, 0.2, 0]} r={0.016} h={0.32} c={color} rot={[0, 0, Math.PI / 2]} />
      <Cyl p={[-0.07, 0.17, 0]} r={0.016} h={0.2} c={color} rot={[0, 0, -0.9]} />
      <Cyl p={[0.13, 0.22, 0]} r={0.014} h={0.2} c={color} rot={[0, 0, 0.3]} />
      <Block p={[-0.08, 0.28, 0]} s={[0.1, 0.03, 0.06]} c="#3c4148" r={0.012} />
      <Cyl p={[0.16, 0.32, 0]} r={0.012} h={0.16} c="#3c4148" rot={[Math.PI / 2, 0, 0]} />
      <Block p={[0.2, 0.25, 0]} s={[0.1, 0.07, 0.12]} c="#f3e6d4" r={0.02} />
    </group>
  );
}

function Flag({ p, color, h = 0.6 }: { p: V3; color: string; h?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = Math.sin(clock.elapsedTime * 2.2) * 0.18;
  });
  return (
    <group position={p}>
      <Cyl p={[0, h / 2, 0]} r={0.018} h={h} c="#e9e4da" />
      <Ball p={[0, h + 0.02, 0]} r={0.035} c="#f2c14e" />
      <group ref={ref} position={[0, h - 0.11, 0]}>
        <Block p={[0.14, 0, 0]} s={[0.26, 0.17, 0.015]} c={color} r={0.01} />
      </group>
    </group>
  );
}

/* ───────────── レベル別の建物 ───────────── */

/** Lv1 小さなオフィス：平屋の木造。大きな窓から机の明かりが見える */
function SmallOffice({ p }: { p: Palette }) {
  const W = 1.75;
  const D = 1.3;
  const H = 1.0;
  const front = D / 2;
  return (
    <group>
      <Foundation w={W} d={D} />
      <Walls w={W} d={D} h={H} y={0.1} color={p.wall} />
      <GableRoof w={W} d={D} y={H + 0.1} rise={0.6} color={p.roof} wall={p.wall} />
      <Win p={[0, H + 0.38, front + 0.02]} w={0.24} h={0.24} frame={p.trim} />
      <Cyl p={[0.5, H + 0.62, -0.2]} r={0.08} h={0.4} c="#b07a55" />
      <Door p={[-0.42, 0.1, front + 0.01]} color={p.accent} frame={p.trim} awning={p.roof} />
      <Win p={[0.4, 0.62, front + 0.02]} w={0.62} h={0.44} frame={p.trim} flowers="#ef7d9a" />
      <IdeaSign p={[0.4, 0.98, front + 0.05]} color={p.accent} />
      <Planter p={[-0.82, 0, front + 0.22]} flower="#f2c14e" />
      <Bush p={[0.98, 0, 0.1]} />
    </group>
  );
}

/** Lv2 スタンダードオフィス：2階建て。2階にバルコニー */
function StandardOffice({ p }: { p: Palette }) {
  const W = 1.95;
  const D = 1.4;
  const F = 0.82;
  const front = D / 2;
  return (
    <group>
      <Foundation w={W} d={D} />
      <Walls w={W} d={D} h={F * 2} y={0.1} color={p.wall} />
      <Block p={[0, 0.1 + F, 0]} s={[W + 0.06, 0.07, D + 0.06]} c={p.trim} r={0.03} />
      <GableRoof w={W} d={D} y={0.1 + F * 2} rise={0.6} color={p.roof} wall={p.wall} />
      <Win p={[0, F * 2 + 0.42, front + 0.02]} w={0.26} h={0.22} frame={p.trim} />
      <Cyl p={[-0.55, F * 2 + 0.7, -0.2]} r={0.08} h={0.42} c="#b07a55" />

      {/* 1階 */}
      <Door p={[0, 0.1, front + 0.01]} color={p.accent} frame={p.trim} awning={p.roof} double />
      <Win p={[-0.64, 0.58, front + 0.02]} w={0.4} h={0.4} frame={p.trim} flowers="#ef7d9a" />
      <Win p={[0.64, 0.58, front + 0.02]} w={0.4} h={0.4} frame={p.trim} flowers="#f2c14e" />
      {/* 2階 */}
      <Win p={[-0.64, 0.1 + F + 0.42, front + 0.02]} w={0.38} h={0.38} frame={p.trim} />
      <Win p={[0.64, 0.1 + F + 0.42, front + 0.02]} w={0.38} h={0.38} frame={p.trim} />
      <group position={[0, 0.1 + F, front]}>
        <Block p={[0, 0.34, 0.01]} s={[0.36, 0.56, 0.05]} c={p.trim} r={0.03} />
        <Block p={[0, 0.34, 0.035]} s={[0.28, 0.48, 0.02]} c={GLASS} glow={0.35} />
        <Block p={[0, 0.04, 0.18]} s={[0.66, 0.06, 0.34]} c={p.trim} r={0.02} />
        {[-0.3, -0.18, -0.06, 0.06, 0.18, 0.3].map((x) => (
          <Cyl key={x} p={[x, 0.17, 0.33]} r={0.014} h={0.22} c={WOOD_DARK} />
        ))}
        <Block p={[0, 0.28, 0.33]} s={[0.68, 0.035, 0.04]} c={WOOD_DARK} r={0.012} />
        <Planter p={[0.22, 0.06, 0.18]} flower="#ef7d9a" />
      </group>
      <IdeaSign p={[0, 0.96, front + 0.06]} color={p.accent} />

      <Bicycle p={[-1.05, 0, front + 0.15]} color={p.accent} />
      <Planter p={[0.98, 0, front + 0.18]} flower="#8A3FFC" />
      <Bush p={[1.05, 0, -0.25]} />
    </group>
  );
}

/** Lv3 拡張オフィス：2階建て＋平屋の翼。翼の屋上はテラス */
function ExpandedOffice({ p }: { p: Palette }) {
  const W = 1.6;
  const D = 1.4;
  const F = 0.82;
  const front = D / 2;
  const WX = 1.2;
  const WW = 0.8;
  return (
    <group position={[-0.32, 0, 0]}>
      <Foundation w={W} d={D} />
      <Walls w={W} d={D} h={F * 2} y={0.1} color={p.wall} />
      <Block p={[0, 0.1 + F, 0]} s={[W + 0.06, 0.07, D + 0.06]} c={p.trim} r={0.03} />
      <GableRoof w={W} d={D} y={0.1 + F * 2} rise={0.55} color={p.roof} wall={p.wall} />
      <Win p={[0, F * 2 + 0.4, front + 0.02]} w={0.24} h={0.2} frame={p.trim} />

      <Door p={[0, 0.1, front + 0.01]} color={p.accent} frame={p.trim} awning={p.roof} double />
      <Win p={[-0.55, 0.58, front + 0.02]} w={0.32} h={0.4} frame={p.trim} flowers="#ef7d9a" />
      {[-0.42, 0, 0.42].map((x) => (
        <Win key={x} p={[x, 0.1 + F + 0.42, front + 0.02]} w={0.3} h={0.38} frame={p.trim} />
      ))}
      <IdeaSign p={[0, 0.96, front + 0.06]} color={p.accent} />

      {/* 翼（ガラス張りの作業室） */}
      <group position={[WX, 0, 0.05]}>
        <Foundation w={WW} d={D - 0.1} />
        <Walls w={WW} d={D - 0.1} h={0.92} y={0.1} color={shade(p.wall, 0.97)} />
        <Block p={[0, 0.55, (D - 0.1) / 2 + 0.02]} s={[WW - 0.14, 0.6, 0.04]} c={GLASS} glow={0.35} />
        {[-0.2, 0, 0.2].map((x) => (
          <Block key={x} p={[x, 0.55, (D - 0.1) / 2 + 0.045]} s={[0.03, 0.6, 0.02]} c={p.trim} />
        ))}
        <Block p={[0, 1.06, 0]} s={[WW + 0.08, 0.08, D]} c={p.trim} r={0.03} />
        {/* 屋上テラス */}
        {[-0.34, 0.34].map((x) => (
          <Cyl key={x} p={[x, 1.2, 0.55]} r={0.014} h={0.22} c={WOOD_DARK} />
        ))}
        <Block p={[0, 1.31, 0.55]} s={[0.74, 0.03, 0.03]} c={WOOD_DARK} />
        <Cyl p={[0.05, 1.37, 0.05]} r={0.018} h={0.6} c="#e9e4da" />
        <Cyl p={[0.05, 1.68, 0.05]} r={0.34} rTop={0.02} h={0.16} c={p.accent} />
        <Block p={[0.05, 1.18, 0.05]} s={[0.26, 0.04, 0.26]} c="#fff8ea" r={0.02} />
        <Planter p={[-0.25, 1.1, -0.35]} flower="#f2c14e" />
      </group>

      <Bush p={[-1.02, 0, 0.0]} r={0.18} />
      <Planter p={[-0.95, 0, front + 0.22]} flower="#8A3FFC" />
      <Bicycle p={[WX + 0.1, 0, front + 0.3]} color={p.accent} />
    </group>
  );
}

/** Lv4 プレミアムオフィス：3階建て。屋上ガーデンと旗、ガラスのエントランス */
function PremiumOffice({ p }: { p: Palette }) {
  const W = 2.1;
  const D = 1.5;
  const F = 0.72;
  const front = D / 2;
  const top = 0.1 + F * 3;
  return (
    <group>
      <Foundation w={W} d={D} />
      <Walls w={W} d={D} h={F * 3} y={0.1} color={p.wall} />
      {[1, 2].map((i) => (
        <Block key={i} p={[0, 0.1 + F * i, 0]} s={[W + 0.06, 0.06, D + 0.06]} c={p.trim} r={0.03} />
      ))}
      {/* ガラスのエントランス（吹き抜け） */}
      <Block p={[0, 0.1 + F * 0.95, front + 0.03]} s={[0.92, F * 1.8, 0.05]} c={p.trim} r={0.03} />
      <Block p={[0, 0.1 + F * 0.95, front + 0.06]} s={[0.82, F * 1.7, 0.03]} c={GLASS} glow={0.4} />
      {[-0.2, 0.2].map((x) => (
        <Block key={x} p={[x, 0.1 + F * 0.95, front + 0.08]} s={[0.03, F * 1.7, 0.02]} c="#f2c14e" />
      ))}
      <Block p={[0, 0.1 + F, front + 0.08]} s={[0.82, 0.03, 0.02]} c="#f2c14e" />
      <Door p={[0, 0.1, front + 0.09]} color="#f2c14e" frame={p.trim} double />
      <IdeaSign p={[0, 0.1 + F * 1.95, front + 0.07]} color={p.accent} />

      {/* 左右の窓 */}
      {[-0.72, 0.72].map((x) =>
        [0, 1, 2].map((f) => (
          <Win
            key={`${x}${f}`}
            p={[x, 0.1 + F * f + 0.4, front + 0.02]}
            w={0.42}
            h={0.36}
            frame={p.trim}
            flowers={f === 0 ? (x < 0 ? "#ef7d9a" : "#f2c14e") : undefined}
          />
        )),
      )}
      <Win p={[0, 0.1 + F * 2 + 0.4, front + 0.02]} w={0.5} h={0.36} frame={p.trim} />

      {/* 屋上：手すりの縁、庭、旗 */}
      <Block p={[0, top + 0.05, 0]} s={[W + 0.1, 0.1, D + 0.1]} c={p.roof} r={0.04} />
      {[
        [0, D / 2 + 0.02, W + 0.06, 0.06],
        [0, -D / 2 - 0.02, W + 0.06, 0.06],
      ].map(([x, z, w, d]) => (
        <Block key={z} p={[x!, top + 0.17, z!]} s={[w!, 0.16, d!]} c={p.trim} r={0.03} />
      ))}
      {[-1, 1].map((s) => (
        <Block key={s} p={[s * (W / 2 + 0.02), top + 0.17, 0]} s={[0.06, 0.16, D + 0.06]} c={p.trim} r={0.03} />
      ))}
      <Bush p={[-0.65, top + 0.1, -0.3]} r={0.17} />
      <Bush p={[-0.35, top + 0.1, 0.35]} r={0.13} c="#7cc25e" />
      <Bush p={[0.7, top + 0.1, 0.3]} r={0.15} />
      <group position={[0.25, top + 0.1, -0.2]}>
        <Block p={[0, 0.2, 0]} s={[0.36, 0.4, 0.36]} c={shade(p.wall, 0.95)} r={0.04} />
        <Block p={[0, 0.2, 0.185]} s={[0.16, 0.3, 0.01]} c={p.accent} r={0.01} />
      </group>
      <Flag p={[-0.85, top + 0.1, 0.45]} color="#8A3FFC" h={0.7} />

      <Planter p={[-1.15, 0, front + 0.2]} flower="#ef7d9a" />
      <Planter p={[1.15, 0, front + 0.2]} flower="#8A3FFC" />
    </group>
  );
}

/** 新規作成の空き地：杭とロープで区切った区画と、＋の立て看板 */
function EmptyLot() {
  const stakes: V3[] = [
    [-1.05, 0, -0.7],
    [1.05, 0, -0.7],
    [1.05, 0, 0.75],
    [-1.05, 0, 0.75],
  ];
  return (
    <group>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.1, 1.45]} />
        <meshStandardMaterial color="#b9a27c" roughness={1} />
      </mesh>
      {stakes.map((s, i) => {
        const n = stakes[(i + 1) % stakes.length]!;
        const len = Math.hypot(n[0] - s[0], n[2] - s[2]);
        return (
          <group key={i}>
            <Cyl p={[s[0], 0.15, s[2]]} r={0.03} h={0.3} c={WOOD} />
            <group
              position={[(s[0] + n[0]) / 2, 0.24, (s[2] + n[2]) / 2]}
              rotation={[0, Math.atan2(n[0] - s[0], n[2] - s[2]), 0]}
            >
              <Cyl p={[0, 0, 0]} r={0.012} h={len} c="#f3e6d4" rot={[Math.PI / 2, 0, 0]} />
            </group>
          </group>
        );
      })}
      <group position={[0, 0, 0.2]}>
        <Cyl p={[0, 0.45, 0]} r={0.04} h={0.9} c={WOOD_DARK} />
        <Block p={[0, 0.95, 0.03]} s={[0.78, 0.56, 0.07]} c={WOOD} r={0.05} />
        <Block p={[0, 0.95, 0.07]} s={[0.66, 0.44, 0.02]} c="#fff6e3" r={0.02} />
        <Block p={[0, 0.95, 0.09]} s={[0.3, 0.08, 0.02]} c="#8A3FFC" r={0.02} />
        <Block p={[0, 0.95, 0.09]} s={[0.08, 0.3, 0.02]} c="#8A3FFC" r={0.02} />
      </group>
      <Ball p={[-0.6, 0.06, 0.3]} r={0.09} c="#9a9183" s={[1.2, 0.6, 1]} />
      <Bush p={[0.65, 0, -0.3]} r={0.12} c="#7cc25e" />
    </group>
  );
}
