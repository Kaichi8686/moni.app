"use client";

/**
 * 倉庫（レベル0）の部屋の中。外観の Warehouse3D と同じ中身を、人が歩ける広さで置く。
 * 中央はアバターが歩けるよう空けて、家具は壁ぎわに寄せている。
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Block, Cyl, WAREHOUSE_COLORS as C } from "@/components/project-office/Warehouse3D";

const WALL_H = 2.2;
const WALL_T = 0.14;

/** 木の床板テクスチャ */
export function useWarehouseFloorTexture(floorW: number, floorD: number) {
  return useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    const tones = ["#c08a58", "#b57f4e", "#c99560", "#ba8453"];
    for (let i = 0; i < 4; i += 1) {
      ctx.fillStyle = tones[i]!;
      ctx.fillRect(0, i * 64, 256, 64);
      ctx.fillStyle = "#8f6138";
      ctx.fillRect(0, i * 64, 256, 3);
      const seam = (i * 97) % 256;
      ctx.fillRect(seam, i * 64, 3, 64);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(0, i * 64 + 6, 256, 4);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(floorW / 2, floorD / 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [floorW, floorD]);
}

/** 波板の壁 */
function TinWall({ p, len, along }: { p: [number, number, number]; len: number; along: "x" | "z" }) {
  const ribs = Math.floor(len / 0.32);
  const off = along === "x" ? [0, 0, WALL_T / 2] : [p[0] < 0 ? WALL_T / 2 : -WALL_T / 2, 0, 0];
  return (
    <group position={p}>
      <Block
        p={[0, WALL_H / 2, 0]}
        s={along === "x" ? [len, WALL_H, WALL_T] : [WALL_T, WALL_H, len]}
        c={C.wall}
        r={0.04}
      />
      {Array.from({ length: ribs }, (_, i) => {
        const t = -len / 2 + (i + 0.5) * (len / ribs);
        return (
          <Cyl
            key={i}
            p={along === "x" ? [t, WALL_H / 2, off[2]!] : [off[0]!, WALL_H / 2, t]}
            r={0.035}
            h={WALL_H - 0.1}
            c={C.rib}
          />
        );
      })}
      {/* 上端のさび縁 */}
      <Block
        p={[0, WALL_H, 0]}
        s={along === "x" ? [len + 0.1, 0.1, WALL_T + 0.08] : [WALL_T + 0.08, 0.1, len + 0.1]}
        c={C.rust}
      />
    </group>
  );
}

function TapedWindow({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 1.42, z]}>
      <Block p={[0, 0, 0]} s={[1.0, 0.72, 0.1]} c={C.cream} r={0.05} />
      <Block p={[0, 0, 0.04]} s={[0.84, 0.56, 0.04]} c="#bfe3ff" glow={0.35} />
      <Block p={[0, 0, 0.07]} s={[0.05, 0.56, 0.03]} c={C.cream} />
      <Block p={[0.22, 0.08, 0.09]} s={[0.36, 0.07, 0.015]} c={C.tape} rot={[0, 0, 0.6]} />
      <Block p={[0.22, 0.08, 0.09]} s={[0.36, 0.07, 0.015]} c={C.tape} rot={[0, 0, -0.6]} />
    </group>
  );
}

function HangingBulb({ p }: { p: [number, number, number] }) {
  const [x, y, z] = p;
  return (
    <group>
      <Cyl p={[x, y + 0.24, z]} r={0.01} h={0.36} c={C.dark} />
      <Cyl p={[x, y + 0.07, z]} r={0.06} h={0.1} c={C.metalDark} />
      <mesh position={[x, y - 0.04, z]}>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshBasicMaterial color="#fff0a8" />
      </mesh>
      <mesh position={[x, y - 0.04, z]}>
        <sphereGeometry args={[0.24, 16, 16]} />
        <meshBasicMaterial color="#ffd86b" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <pointLight position={[x, y - 0.2, z]} color="#ffc46b" intensity={2.2} distance={4.5} />
    </group>
  );
}

function ServerRack({ p }: { p: [number, number, number] }) {
  const refs = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (m) m.opacity = Math.sin(clock.elapsedTime * (2.1 + i * 0.7) + i * 1.9) > 0 ? 1 : 0.2;
    });
  });
  return (
    <group position={p}>
      <Block p={[0, 0.62, 0]} s={[0.62, 1.24, 0.6]} c={C.dark} r={0.06} />
      {[0.95, 0.68, 0.41].map((y, row) => (
        <group key={y}>
          <Block p={[-0.04, y, 0.305]} s={[0.42, 0.16, 0.02]} c={C.metalDark} />
          {["#6dff8a", "#ffd34d"].map((color, i) => (
            <mesh key={color} position={[0.19 + i * 0.06, y, 0.32]}>
              <circleGeometry args={[0.022, 10]} />
              <meshBasicMaterial
                ref={(m) => {
                  refs.current[row * 2 + i] = m;
                }}
                color={color}
                transparent
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function Workbench({ p }: { p: [number, number, number] }) {
  return (
    <group position={p}>
      {/* ドア板の天板（ドアノブ付き）と、脚の木箱 */}
      <Block p={[0, 0.62, 0]} s={[2.0, 0.08, 0.8]} c={C.wood} r={0.03} />
      <Cyl p={[0.82, 0.67, 0.26]} r={0.04} h={0.03} c="#f2c14e" />
      <Block p={[-0.78, 0.29, 0]} s={[0.38, 0.58, 0.62]} c={C.woodDark} r={0.04} />
      <Block p={[0.78, 0.29, 0]} s={[0.38, 0.58, 0.62]} c={C.woodDark} r={0.04} />
      {/* ブラウン管PC */}
      <Block p={[-0.25, 0.96, -0.1]} s={[0.6, 0.52, 0.46]} c="#e8dfc8" r={0.08} />
      <Block p={[-0.25, 0.98, 0.135]} s={[0.46, 0.36, 0.02]} c="#24436b" glow={0.5} />
      {[0.1, 0.04, -0.02, -0.08].map((y, i) => (
        <mesh key={y} position={[-0.32 + (i % 2) * 0.04, 0.98 + y, 0.15]}>
          <planeGeometry args={[i % 2 ? 0.2 : 0.28, 0.025]} />
          <meshBasicMaterial color={i === 2 ? "#ffd34d" : "#7dffb0"} />
        </mesh>
      ))}
      <Block p={[-0.25, 0.68, 0.24]} s={[0.52, 0.04, 0.18]} c="#d8cfb8" />
      {/* マグ・栄養ドリンク・ノート */}
      <Cyl p={[0.3, 0.73, 0.18]} r={0.06} h={0.14} c="#ff8a65" />
      <Cyl p={[0.52, 0.75, -0.12]} r={0.045} h={0.18} c="#7ec8e3" />
      <Cyl p={[0.64, 0.75, -0.04]} r={0.045} h={0.18} c="#ff6f61" />
      <Block p={[0.5, 0.675, 0.2]} s={[0.28, 0.03, 0.2]} c={C.cream} rot={[0, 0.3, 0]} />
      {/* 椅子がわりの木箱とクッション */}
      <Block p={[-0.2, 0.22, 0.75]} s={[0.46, 0.44, 0.42]} c={C.wood} r={0.04} />
      <Block p={[-0.2, 0.48, 0.75]} s={[0.42, 0.1, 0.38]} c="#e5654f" r={0.05} />
    </group>
  );
}

function BlueprintBoard({ p }: { p: [number, number, number] }) {
  return (
    <group position={p}>
      <Block p={[0, 0, 0]} s={[1.5, 1.0, 0.05]} c={C.wallInside} r={0.03} />
      {/* ロケットの設計図 */}
      <group position={[-0.32, 0, 0.04]}>
        <Block p={[0, 0, 0]} s={[0.66, 0.78, 0.02]} c="#5f8fd0" glow={0.15} />
        <Cyl p={[0, -0.03, 0.03]} r={0.07} h={0.36} c={C.cream} />
        <mesh position={[0, 0.22, 0.03]}>
          <coneGeometry args={[0.07, 0.14, 14]} />
          <meshStandardMaterial color="#ff7a52" />
        </mesh>
        <Block p={[-0.1, -0.19, 0.03]} s={[0.08, 0.12, 0.02]} c="#ff7a52" rot={[0, 0, 0.5]} />
        <Block p={[0.1, -0.19, 0.03]} s={[0.08, 0.12, 0.02]} c="#ff7a52" rot={[0, 0, -0.5]} />
      </group>
      {/* 付せん */}
      {[
        [0.24, 0.24, "#ffe27a"],
        [0.48, 0.2, "#ff9fb4"],
        [0.28, -0.02, "#a8e28a"],
        [0.52, -0.06, "#ffe27a"],
        [0.36, -0.28, "#9ad0ff"],
      ].map(([x, y, c], i) => (
        <Block key={i} p={[x as number, y as number, 0.04]} s={[0.18, 0.18, 0.015]} c={c as string} glow={0.2} rot={[0, 0, (i % 3) * 0.06 - 0.06]} />
      ))}
    </group>
  );
}

export function WarehouseRoom3D({ floorW, floorD }: { floorW: number; floorD: number }) {
  const hw = floorW / 2;
  const hd = floorD / 2;
  return (
    <group>
      <TinWall p={[0, 0, -hd]} len={floorW + WALL_T} along="x" />
      <TinWall p={[-hw, 0, 0]} len={floorD} along="z" />
      <TinWall p={[hw, 0, 0]} len={floorD} along="z" />

      <TapedWindow x={hw * 0.55} z={-hd + 0.1} />
      <BlueprintBoard p={[-hw * 0.45, 1.4, -hd + 0.11]} />

      {/* 奥左：作業机 */}
      <Workbench p={[-hw * 0.45, 0, -hd + 0.6]} />

      {/* 左手前：床の寝袋 */}
      <group position={[-hw + 0.6, 0, 0.6]}>
        <Block p={[0, 0.1, 0]} s={[0.78, 0.18, 1.7]} c="#5b7fc7" r={0.08} />
        <Block p={[0, 0.2, -0.58]} s={[0.58, 0.16, 0.36]} c={C.cream} r={0.08} />
        <Block p={[0, 0.2, 0.28]} s={[0.8, 0.06, 0.16]} c="#f2c14e" />
      </group>

      {/* 奥右：自作サーバーとケーブル */}
      <ServerRack p={[hw - 0.55, 0, -hd + 0.55]} />
      <mesh position={[hw - 1.3, 0.03, -hd + 1.25]} rotation={[Math.PI / 2, 0, 0.4]}>
        <torusGeometry args={[0.5, 0.025, 8, 36, Math.PI * 1.2]} />
        <meshStandardMaterial color="#f28c38" />
      </mesh>

      {/* 右手前：段ボールとピザの空き箱、ドラム缶 */}
      <group position={[hw - 0.6, 0, 1.0]}>
        <Block p={[0, 0.27, 0]} s={[0.62, 0.54, 0.58]} c={C.cardboard} rot={[0, -0.2, 0]} r={0.03} />
        <Block p={[0, 0.55, 0]} s={[0.14, 0.02, 0.58]} c={C.tape} rot={[0, -0.2, 0]} />
        <Block p={[0.02, 0.76, -0.02]} s={[0.42, 0.4, 0.4]} c="#c99a60" rot={[0, 0.25, 0]} r={0.03} />
      </group>
      <group position={[hw - 1.5, 0, 0.3]}>
        <Block p={[0, 0.04, 0]} s={[0.6, 0.08, 0.6]} c={C.cardboard} rot={[0, 0.3, 0]} />
        <Block p={[0.03, 0.12, 0.02]} s={[0.6, 0.08, 0.6]} c="#e3bd83" rot={[0, -0.1, 0]} />
      </group>
      <group position={[hw - 0.5, 0, 2.2]}>
        <Cyl p={[0, 0.4, 0]} r={0.28} h={0.8} c="#e2a23c" />
        <Cyl p={[0, 0.2, 0]} r={0.29} h={0.06} c={C.woodDark} />
        <Cyl p={[0, 0.6, 0]} r={0.29} h={0.06} c={C.woodDark} />
      </group>

      {/* 天井の梁と裸電球 */}
      <Block p={[0, WALL_H + 0.18, -hd + 1.0]} s={[floorW + 0.1, 0.14, 0.16]} c={C.woodDark} r={0.03} />
      <HangingBulb p={[-hw * 0.45, 1.95, -hd + 1.0]} />
      <HangingBulb p={[hw * 0.2, 1.95, -hd + 1.0]} />
    </group>
  );
}
