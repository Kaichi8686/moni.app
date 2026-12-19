"use client";

/**
 * ニューヨーク風のビル（レベル1〜4）。どうぶつの森風の丸みは残しつつ、
 * ブラウンストーン → れんがのロフト（非常階段・給水タンク）→ アールデコのオフィス → ガラスの摩天楼と育つ。
 * 正面は +z（通り側）、底は y=0。横幅は区画（約2.5）に収める。
 */
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  Ball,
  Block,
  Cyl,
  type V3,
} from "@/components/project-office/ToyPrimitives";

export type NycPalette = {
  /** 外壁（れんが・石） */
  brick: string;
  /** 看板・ひさしの色 */
  accent: string;
};

/** レベルごとの建物の高さ（カメラの寄せ方に使う） */
export const NYC_BUILDING_HEIGHT = [1.75, 2.1, 4.1, 4.6, 6.9] as const;

const LIT = new THREE.Color("#ffe39a");
const DARK = new THREE.Color("#8fb4cc");
const GOLD = "#d9a441";
const IRON = "#2f3438";

function shade(hex: string, f: number) {
  return `#${new THREE.Color(hex).multiplyScalar(f).getHexString()}`;
}

/** 0〜1 の決まった乱数（窓の明かりのばらつき用） */
function hash01(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * 窓の格子をまとめて描く（枠とガラスを InstancedMesh で1回ずつ）。
 * 明かりのついた窓と、空を映す窓がまじる。
 */
function WindowGrid({
  center,
  cols,
  rows,
  w,
  h,
  gapX,
  gapY,
  frame,
  seed = 1,
  litRatio = 0.45,
  sill = false,
}: {
  center: V3;
  cols: number;
  rows: number;
  w: number;
  h: number;
  gapX: number;
  gapY: number;
  frame: string;
  seed?: number;
  litRatio?: number;
  sill?: boolean;
}) {
  const frameRef = useRef<THREE.InstancedMesh>(null);
  const glassRef = useRef<THREE.InstancedMesh>(null);
  const count = cols * rows;

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const totalW = (cols - 1) * gapX;
    const totalH = (rows - 1) * gapY;
    let i = 0;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const x = center[0] - totalW / 2 + c * gapX;
        const y = center[1] - totalH / 2 + r * gapY;
        m.makeScale(w + 0.05, h + 0.05, 1).setPosition(x, y, center[2]);
        frameRef.current?.setMatrixAt(i, m);
        m.makeScale(w, h, 1).setPosition(x, y, center[2] + 0.012);
        glassRef.current?.setMatrixAt(i, m);
        glassRef.current?.setColorAt(
          i,
          hash01(seed * 97 + i) < litRatio ? LIT : DARK,
        );
        i += 1;
      }
    }
    if (frameRef.current) frameRef.current.instanceMatrix.needsUpdate = true;
    if (glassRef.current) {
      glassRef.current.instanceMatrix.needsUpdate = true;
      if (glassRef.current.instanceColor)
        glassRef.current.instanceColor.needsUpdate = true;
    }
  }, [center, cols, rows, w, h, gapX, gapY, seed, litRatio]);

  return (
    <group>
      <instancedMesh ref={frameRef} args={[undefined, undefined, count]}>
        <boxGeometry args={[1, 1, 0.04]} />
        <meshStandardMaterial color={frame} roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={glassRef} args={[undefined, undefined, count]}>
        <boxGeometry args={[1, 1, 0.03]} />
        <meshStandardMaterial
          roughness={0.25}
          emissive="#ffd27a"
          emissiveIntensity={0.12}
        />
      </instancedMesh>
      {sill
        ? Array.from({ length: rows }, (_, r) => (
            <Block
              key={r}
              p={[
                center[0],
                center[1] - ((rows - 1) * gapY) / 2 + r * gapY - h / 2 - 0.035,
                center[2] + 0.03,
              ]}
              s={[(cols - 1) * gapX + w + 0.1, 0.035, 0.07]}
              c={frame}
              r={0.01}
            />
          ))
        : null}
    </group>
  );
}

/** 上端のコーニス（飾りの出っぱり） */
function Cornice({
  y,
  w,
  d,
  color,
}: {
  y: number;
  w: number;
  d: number;
  color: string;
}) {
  return (
    <group>
      <Block p={[0, y, 0]} s={[w + 0.12, 0.09, d + 0.12]} c={color} r={0.03} />
      <Block
        p={[0, y - 0.08, 0]}
        s={[w + 0.05, 0.07, d + 0.05]}
        c={shade(color, 0.92)}
        r={0.02}
      />
    </group>
  );
}

/** 屋上の給水タンク（木の樽＋とんがり屋根＋鉄の脚） */
export function WaterTower({ p, s = 1 }: { p: V3; s?: number }) {
  return (
    <group position={p} scale={s}>
      {[
        [-0.13, -0.13],
        [0.13, -0.13],
        [-0.13, 0.13],
        [0.13, 0.13],
      ].map(([x, z]) => (
        <Cyl key={`${x}${z}`} p={[x!, 0.16, z!]} r={0.018} h={0.32} c={IRON} />
      ))}
      <Block p={[0, 0.33, 0]} s={[0.4, 0.03, 0.4]} c={IRON} r={0.01} />
      <Cyl p={[0, 0.56, 0]} r={0.2} h={0.42} c="#a8784e" seg={20} />
      {[0.42, 0.56, 0.7].map((y) => (
        <Cyl key={y} p={[0, y, 0]} r={0.205} h={0.025} c={IRON} seg={20} />
      ))}
      <mesh position={[0, 0.85, 0]} castShadow>
        <coneGeometry args={[0.23, 0.2, 20]} />
        <meshStandardMaterial color="#8a6040" roughness={0.9} />
      </mesh>
      <Ball p={[0, 0.96, 0]} r={0.025} c={IRON} />
    </group>
  );
}

/** 正面のジグザグの非常階段 */
function FireEscape({
  x,
  z,
  y0,
  floors,
  gap,
  width = 0.62,
}: {
  x: number;
  z: number;
  y0: number;
  floors: number;
  gap: number;
  width?: number;
}) {
  return (
    <group position={[x, 0, z]}>
      {Array.from({ length: floors }, (_, i) => {
        const y = y0 + i * gap;
        const dir = i % 2 ? 1 : -1;
        return (
          <group key={i}>
            {/* 踊り場と手すり */}
            <Block p={[0, y, 0.1]} s={[width, 0.025, 0.2]} c={IRON} r={0.006} />
            <Block
              p={[0, y + 0.15, 0.2]}
              s={[width, 0.018, 0.018]}
              c={IRON}
              r={0.006}
            />
            {[-1, -0.5, 0, 0.5, 1].map((t) => (
              <Cyl
                key={t}
                p={[(t * width) / 2, y + 0.075, 0.2]}
                r={0.007}
                h={0.15}
                c={IRON}
                seg={6}
              />
            ))}
            {/* 次の階へのはしご階段 */}
            {i < floors - 1 ? (
              <group
                position={[dir * width * 0.18, y + gap / 2, 0.1]}
                rotation={[0, 0, dir * 0.85]}
              >
                <Block
                  p={[0, 0, 0]}
                  s={[0.05, gap * 1.25, 0.14]}
                  c={IRON}
                  r={0.006}
                />
              </group>
            ) : null}
          </group>
        );
      })}
    </group>
  );
}

function Awning({ p, w, color }: { p: V3; w: number; color: string }) {
  const stripes = Math.max(3, Math.round(w / 0.12));
  const sw = w / stripes;
  return (
    <group position={p} rotation={[0.42, 0, 0]}>
      <Block p={[0, 0, 0.14]} s={[w, 0.04, 0.3]} c={color} r={0.015} />
      {Array.from({ length: stripes }, (_, i) =>
        i % 2 ? (
          <Block
            key={i}
            p={[-w / 2 + (i + 0.5) * sw, 0.004, 0.14]}
            s={[sw, 0.042, 0.3]}
            c="#fff8ea"
            r={0.006}
          />
        ) : null,
      )}
      <Block p={[0, -0.03, 0.29]} s={[w, 0.06, 0.02]} c={color} r={0.006} />
    </group>
  );
}

/** 店先のガラス（1階） */
function Storefront({
  p,
  w,
  h,
  frame,
}: {
  p: V3;
  w: number;
  h: number;
  frame: string;
}) {
  return (
    <group position={p}>
      <Block p={[0, 0, 0]} s={[w + 0.06, h + 0.06, 0.05]} c={frame} r={0.02} />
      <Block p={[0, 0, 0.025]} s={[w, h, 0.02]} c="#ffe7a8" glow={0.35} />
      {[-0.33, 0, 0.33].map((t) => (
        <Block key={t} p={[t * w, 0, 0.04]} s={[0.025, h, 0.015]} c={frame} />
      ))}
    </group>
  );
}

function Door({
  p,
  color,
  w = 0.34,
  h = 0.58,
}: {
  p: V3;
  color: string;
  w?: number;
  h?: number;
}) {
  return (
    <group position={p}>
      <Block
        p={[0, h / 2, 0]}
        s={[w + 0.08, h + 0.06, 0.05]}
        c={shade(color, 0.7)}
        r={0.02}
      />
      <Block
        p={[0, h / 2 - 0.02, 0.03]}
        s={[w, h - 0.04, 0.03]}
        c={color}
        r={0.015}
      />
      <Block
        p={[0, h * 0.62, 0.05]}
        s={[w * 0.55, h * 0.28, 0.012]}
        c="#ffe7a8"
        glow={0.35}
      />
      <Ball p={[w * 0.32, h * 0.45, 0.06]} r={0.022} c={GOLD} />
    </group>
  );
}

/** 看板（moniの「ひらめき」の電球マーク） */
function Sign({ p, color, w = 0.6 }: { p: V3; color: string; w?: number }) {
  return (
    <group position={p}>
      <Block p={[0, 0, 0]} s={[w, 0.16, 0.05]} c={color} r={0.03} />
      <Ball p={[-w / 2 + 0.11, 0, 0.035]} r={0.04} c="#ffd34d" />
      {[0, 1, 2].map((i) => (
        <Block
          key={i}
          p={[-w / 2 + 0.22 + i * 0.11, 0, 0.032]}
          s={[0.07, 0.022, 0.01]}
          c="#fff8ea"
        />
      ))}
    </group>
  );
}

/* ───────────── Lv1：ブラウンストーン ───────────── */

export function Brownstone({ p }: { p: NycPalette }) {
  const W = 1.55;
  const D = 1.3;
  const F = 0.56;
  const base = 0.32;
  const front = D / 2;
  const stone = "#8b5e48";
  const trim = "#efe3cf";
  return (
    <group>
      <Block
        p={[0, base / 2, 0]}
        s={[W + 0.04, base, D + 0.04]}
        c={shade(stone, 0.85)}
        r={0.03}
      />
      <Block
        p={[0, base + (F * 3) / 2, 0]}
        s={[W, F * 3, D]}
        c={stone}
        r={0.04}
      />
      <Cornice y={base + F * 3 + 0.05} w={W} d={D} color={trim} />
      {/* 2〜3階の窓 */}
      <WindowGrid
        center={[0, base + F * 2, front + 0.005]}
        cols={3}
        rows={2}
        w={0.26}
        h={0.34}
        gapX={0.44}
        gapY={F}
        frame={trim}
        seed={11}
        sill
      />
      {/* 1階：大きめの窓と、階段の上の玄関 */}
      <WindowGrid
        center={[0.36, base + F * 0.55, front + 0.005]}
        cols={2}
        rows={1}
        w={0.26}
        h={0.36}
        gapX={0.36}
        gapY={F}
        frame={trim}
        seed={5}
        sill
      />
      <Door p={[-0.42, base, front + 0.01]} color="#3f5a40" w={0.3} h={0.52} />
      <Block
        p={[-0.42, base + 0.58, front + 0.08]}
        s={[0.46, 0.05, 0.16]}
        c={trim}
        r={0.02}
      />
      {/* 玄関の階段（ストゥープ）と鉄の手すり */}
      {[0, 1, 2, 3].map((i) => (
        <Block
          key={i}
          p={[-0.42, base - 0.04 - i * 0.075, front + 0.09 + i * 0.1]}
          s={[0.42, 0.075, 0.12]}
          c={shade(stone, 0.95 - i * 0.03)}
          r={0.015}
        />
      ))}
      {[-0.66, -0.18].map((x) => (
        <group
          key={x}
          position={[x, base - 0.12, front + 0.25]}
          rotation={[0.64, 0, 0]}
        >
          <Block p={[0, 0.16, 0]} s={[0.025, 0.025, 0.5]} c={IRON} r={0.008} />
          {[-0.18, 0, 0.18].map((z) => (
            <Cyl key={z} p={[0, 0.08, z]} r={0.008} h={0.16} c={IRON} seg={6} />
          ))}
        </group>
      ))}
      <Sign
        p={[0.36, base + F + 0.08, front + 0.04]}
        color={p.accent}
        w={0.56}
      />
      {/* 窓辺の植木鉢 */}
      {[-0.44, 0, 0.44].map((x, i) => (
        <group key={x} position={[x, base + F * 1.5 - 0.17, front + 0.08]}>
          <Block p={[0, 0, 0]} s={[0.3, 0.06, 0.08]} c="#9a6a3c" r={0.015} />
          <Ball
            p={[-0.07, 0.05, 0]}
            r={0.045}
            c={i % 2 ? "#ef7d9a" : "#6cb553"}
          />
          <Ball p={[0.07, 0.05, 0]} r={0.045} c="#6cb553" />
        </group>
      ))}
    </group>
  );
}

/* ───────────── Lv2：れんがのロフト ───────────── */

export function BrickLoft({ p }: { p: NycPalette }) {
  const W = 1.95;
  const D = 1.45;
  const G = 0.72;
  const F = 0.5;
  const floors = 5;
  const front = D / 2;
  const brick = p.brick;
  const trim = "#ece2d0";
  const top = G + F * floors;
  return (
    <group>
      {/* 1階：店先 */}
      <Block p={[0, G / 2, 0]} s={[W, G, D]} c={shade(brick, 0.82)} r={0.04} />
      <Storefront
        p={[-0.42, 0.36, front + 0.01]}
        w={0.9}
        h={0.46}
        frame="#2f3438"
      />
      <Door
        p={[0.55, 0.02, front + 0.01]}
        color={shade(p.accent, 0.9)}
        w={0.32}
        h={0.56}
      />
      <Awning p={[-0.42, 0.66, front + 0.04]} w={1.0} color={p.accent} />
      <Sign p={[0.55, 0.67, front + 0.05]} color={IRON} w={0.5} />
      {/* 上の階 */}
      <Block
        p={[0, G + (F * floors) / 2, 0]}
        s={[W, F * floors, D]}
        c={brick}
        r={0.04}
      />
      {[1, 2, 3, 4].map((i) => (
        <Block
          key={i}
          p={[0, G + F * i, front + 0.005]}
          s={[W + 0.02, 0.025, 0.03]}
          c={shade(brick, 0.9)}
          r={0.008}
        />
      ))}
      <WindowGrid
        center={[0, G + (F * floors) / 2, front + 0.005]}
        cols={4}
        rows={floors}
        w={0.27}
        h={0.3}
        gapX={0.44}
        gapY={F}
        frame={trim}
        seed={23}
        sill
      />
      <Cornice y={top + 0.05} w={W} d={D} color={trim} />
      <FireEscape
        x={0.22}
        z={front}
        y0={G + 0.14}
        floors={floors}
        gap={F}
        width={0.7}
      />
      <WaterTower p={[-0.48, top + 0.1, -0.2]} s={1.05} />
      <Block
        p={[0.55, top + 0.18, -0.25]}
        s={[0.36, 0.2, 0.3]}
        c={shade(brick, 0.75)}
        r={0.03}
      />
    </group>
  );
}

/* ───────────── Lv3：アールデコのオフィス ───────────── */

export function DecoOffice({ p }: { p: NycPalette }) {
  const W = 2.2;
  const D = 1.55;
  const G = 0.78;
  const F = 0.42;
  const floors = 7;
  const front = D / 2;
  const stone = "#e6dac2";
  const pier = "#d6c7a8";
  const lower = G + F * floors;
  const W2 = 1.5;
  const upperFloors = 2;
  const top = lower + F * upperFloors;
  return (
    <group>
      {/* 1階のロビー */}
      <Block p={[0, G / 2, 0]} s={[W, G, D]} c={shade(stone, 0.9)} r={0.04} />
      <Block
        p={[0, 0.36, front + 0.02]}
        s={[0.9, 0.62, 0.04]}
        c="#2f3438"
        r={0.02}
      />
      <Block
        p={[0, 0.36, front + 0.045]}
        s={[0.82, 0.56, 0.02]}
        c="#ffe7a8"
        glow={0.4}
      />
      {[-0.2, 0.2].map((x) => (
        <Block
          key={x}
          p={[x, 0.36, front + 0.06]}
          s={[0.025, 0.56, 0.015]}
          c={GOLD}
        />
      ))}
      {/* 金のキャノピー */}
      <Block
        p={[0, 0.74, front + 0.22]}
        s={[1.1, 0.06, 0.44]}
        c={GOLD}
        r={0.02}
      />
      <Block
        p={[0, 0.79, front + 0.22]}
        s={[1.0, 0.04, 0.4]}
        c={p.accent}
        r={0.02}
      />
      {[-0.62, 0.62].map((x) => (
        <WindowGrid
          key={x}
          center={[x, 0.42, front + 0.005]}
          cols={2}
          rows={1}
          w={0.2}
          h={0.44}
          gapX={0.28}
          gapY={F}
          frame="#2f3438"
          seed={3 + x}
        />
      ))}
      {/* 本体：縦の柱（ピア）と窓 */}
      <Block
        p={[0, G + (F * floors) / 2, 0]}
        s={[W, F * floors, D]}
        c={stone}
        r={0.04}
      />
      <WindowGrid
        center={[0, G + (F * floors) / 2, front + 0.005]}
        cols={5}
        rows={floors}
        w={0.22}
        h={0.28}
        gapX={0.4}
        gapY={F}
        frame="#7d6c52"
        seed={41}
      />
      {[-0.8, -0.4, 0, 0.4, 0.8].map((x) => (
        <Block
          key={x}
          p={[x + 0.2, G + (F * floors) / 2, front + 0.03]}
          s={[0.07, F * floors, 0.05]}
          c={pier}
          r={0.015}
        />
      ))}
      <Block
        p={[0, lower + 0.03, 0]}
        s={[W + 0.08, 0.07, D + 0.08]}
        c={pier}
        r={0.03}
      />
      {/* セットバックした上の階 */}
      <Block
        p={[0, lower + (F * upperFloors) / 2, -0.1]}
        s={[W2, F * upperFloors, D - 0.3]}
        c={stone}
        r={0.04}
      />
      <WindowGrid
        center={[0, lower + (F * upperFloors) / 2, (D - 0.3) / 2 - 0.1 + 0.005]}
        cols={3}
        rows={upperFloors}
        w={0.22}
        h={0.26}
        gapX={0.4}
        gapY={F}
        frame="#7d6c52"
        seed={52}
      />
      {/* 段々の頂部 */}
      <Block
        p={[0, top + 0.08, -0.1]}
        s={[W2 + 0.06, 0.16, D - 0.24]}
        c={pier}
        r={0.03}
      />
      <Block
        p={[0, top + 0.24, -0.1]}
        s={[W2 - 0.4, 0.16, D - 0.6]}
        c={stone}
        r={0.03}
      />
      <Block
        p={[0, top + 0.4, -0.1]}
        s={[W2 - 0.8, 0.16, D - 0.9]}
        c={GOLD}
        r={0.03}
      />
      <Flag p={[0.55, lower + 0.06, 0.55]} color={p.accent} />
      <Sign p={[0, G - 0.06, front + 0.05]} color={IRON} w={0.7} />
    </group>
  );
}

/* ───────────── Lv4：ガラスの摩天楼 ───────────── */

function GlassTier({
  y,
  w,
  d,
  floors,
  f,
  seed,
}: {
  y: number;
  w: number;
  d: number;
  floors: number;
  f: number;
  seed: number;
}) {
  const h = floors * f;
  const cols = Math.max(3, Math.round(w / 0.3));
  return (
    <group>
      <Block p={[0, y + h / 2, 0]} s={[w, h, d]} c="#5f86a3" r={0.04} />
      <WindowGrid
        center={[0, y + h / 2, d / 2 + 0.005]}
        cols={cols}
        rows={floors}
        w={(w / cols) * 0.72}
        h={f * 0.68}
        gapX={w / cols}
        gapY={f}
        frame="#d9e3ea"
        seed={seed}
        litRatio={0.35}
      />
      {/* 横の帯 */}
      <Block
        p={[0, y + h + 0.02, 0]}
        s={[w + 0.06, 0.05, d + 0.06]}
        c="#e9eef2"
        r={0.02}
      />
    </group>
  );
}

export function Skyscraper({ p }: { p: NycPalette }) {
  const f = 0.3;
  const g = 0.8;
  const t1 = { w: 2.3, d: 1.6, floors: 7 };
  const t2 = { w: 1.75, d: 1.3, floors: 6 };
  const t3 = { w: 1.15, d: 0.95, floors: 4 };
  const y1 = g;
  const y2 = y1 + t1.floors * f + 0.05;
  const y3 = y2 + t2.floors * f + 0.05;
  const y4 = y3 + t3.floors * f + 0.05;
  const front = t1.d / 2;
  return (
    <group>
      {/* ロビー */}
      <Block p={[0, g / 2, 0]} s={[t1.w, g, t1.d]} c="#e9e4da" r={0.04} />
      <Block
        p={[0, 0.38, front + 0.02]}
        s={[1.5, 0.66, 0.04]}
        c={GOLD}
        r={0.02}
      />
      <Block
        p={[0, 0.38, front + 0.045]}
        s={[1.42, 0.6, 0.02]}
        c="#ffe7a8"
        glow={0.45}
      />
      {[-0.47, 0, 0.47].map((x) => (
        <Block
          key={x}
          p={[x, 0.38, front + 0.06]}
          s={[0.03, 0.6, 0.015]}
          c={GOLD}
        />
      ))}
      <Block
        p={[0, 0.78, front + 0.25]}
        s={[1.7, 0.06, 0.5]}
        c={IRON}
        r={0.02}
      />
      <Block
        p={[0, 0.82, front + 0.25]}
        s={[1.6, 0.03, 0.46]}
        c={p.accent}
        r={0.015}
      />
      {[-0.78, 0.78].map((x) => (
        <Cyl key={x} p={[x, 0.39, front + 0.46]} r={0.025} h={0.78} c={GOLD} />
      ))}
      <GlassTier y={y1} w={t1.w} d={t1.d} floors={t1.floors} f={f} seed={61} />
      <GlassTier y={y2} w={t2.w} d={t2.d} floors={t2.floors} f={f} seed={73} />
      <GlassTier y={y3} w={t3.w} d={t3.d} floors={t3.floors} f={f} seed={89} />
      {/* 冠と尖塔 */}
      <Block p={[0, y4 + 0.12, 0]} s={[0.8, 0.22, 0.7]} c="#e9eef2" r={0.04} />
      <Block p={[0, y4 + 0.32, 0]} s={[0.5, 0.2, 0.45]} c={GOLD} r={0.04} />
      <mesh position={[0, y4 + 0.62, 0]} castShadow>
        <coneGeometry args={[0.16, 0.45, 8]} />
        <meshStandardMaterial color="#e9eef2" roughness={0.4} metalness={0.3} />
      </mesh>
      <Cyl p={[0, y4 + 1.0, 0]} r={0.015} h={0.4} c="#cfd5d6" />
      <Beacon p={[0, y4 + 1.22, 0]} />
    </group>
  );
}

/** 尖塔の先で、ゆっくり点滅する紫の灯り */
function Beacon({ p }: { p: V3 }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (mat.current)
      mat.current.opacity = 0.55 + 0.45 * Math.sin(clock.elapsedTime * 2.4);
  });
  return (
    <mesh position={p}>
      <sphereGeometry args={[0.055, 12, 12]} />
      <meshBasicMaterial ref={mat} color="#8A3FFC" transparent />
    </mesh>
  );
}

function Flag({ p, color }: { p: V3; color: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current)
      ref.current.rotation.y = Math.sin(clock.elapsedTime * 2.2) * 0.18;
  });
  return (
    <group position={p} rotation={[0.5, 0, 0]}>
      <Cyl p={[0, 0.3, 0]} r={0.014} h={0.6} c="#e9e4da" />
      <group ref={ref} position={[0, 0.5, 0]}>
        <Block p={[0.13, 0, 0]} s={[0.24, 0.15, 0.012]} c={color} r={0.008} />
      </group>
    </group>
  );
}

/** レベルに合わせたビル */
export function NycBuilding({
  level,
  palette,
}: {
  level: number;
  palette: NycPalette;
}) {
  const p = useMemo(() => palette, [palette]);
  if (level === 1) return <Brownstone p={p} />;
  if (level === 2) return <BrickLoft p={p} />;
  if (level === 3) return <DecoOffice p={p} />;
  return <Skyscraper p={p} />;
}
