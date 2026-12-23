"use client";

/**
 * 倉庫（レベル0）の部屋の中。最初は机と椅子だけで、ショップで買った家具が増えていく。
 */
import { useMemo } from "react";
import * as THREE from "three";
import { Block, Cyl } from "@/components/project-office/ToyPrimitives";
import { WAREHOUSE_COLORS as C } from "@/components/project-office/Warehouse3D";
import {
  StarterChair,
  StarterDesk,
} from "@/components/project-office/OfficeFurniture3D";
import { deskForStage } from "@/lib/project-office/furnitureSlots";
import type { ExpansionStage } from "@/lib/project-office/types";

const DEFAULT_WALL_H = 2.2;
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
export function TinWall({
  p,
  len,
  along,
  wallH,
  castShadow = true,
}: {
  p: [number, number, number];
  len: number;
  along: "x" | "z";
  wallH: number;
  castShadow?: boolean;
}) {
  const ribs = Math.floor(len / 0.32);
  const off =
    along === "x"
      ? [0, 0, WALL_T / 2]
      : [p[0] < 0 ? WALL_T / 2 : -WALL_T / 2, 0, 0];
  return (
    <group position={p}>
      <Block
        p={[0, wallH / 2, 0]}
        s={along === "x" ? [len, wallH, WALL_T] : [WALL_T, wallH, len]}
        c={C.wall}
        r={0.04}
        castShadow={castShadow}
      />
      {Array.from({ length: ribs }, (_, i) => {
        const t = -len / 2 + (i + 0.5) * (len / ribs);
        return (
          <Cyl
            key={i}
            p={
              along === "x"
                ? [t, wallH / 2, off[2]!]
                : [off[0]!, wallH / 2, t]
            }
            r={0.035}
            h={wallH - 0.1}
            c={C.rib}
            castShadow={castShadow}
          />
        );
      })}
      {/* 上端のさび縁 */}
      <Block
        p={[0, wallH, 0]}
        s={
          along === "x"
            ? [len + 0.1, 0.1, WALL_T + 0.08]
            : [WALL_T + 0.08, 0.1, len + 0.1]
        }
        c={C.rust}
        castShadow={castShadow}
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
      <Block
        p={[0.22, 0.08, 0.09]}
        s={[0.36, 0.07, 0.015]}
        c={C.tape}
        rot={[0, 0, 0.6]}
      />
      <Block
        p={[0.22, 0.08, 0.09]}
        s={[0.36, 0.07, 0.015]}
        c={C.tape}
        rot={[0, 0, -0.6]}
      />
    </group>
  );
}

function HangingBulb({ p, cord }: { p: [number, number, number]; cord: number }) {
  const [x, y, z] = p;
  return (
    <group>
      <Cyl p={[x, y + 0.06 + cord / 2, z]} r={0.01} h={cord} c={C.dark} />
      <Cyl p={[x, y + 0.07, z]} r={0.06} h={0.1} c={C.metalDark} />
      <mesh position={[x, y - 0.04, z]}>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshBasicMaterial color="#fff0a8" />
      </mesh>
      <mesh position={[x, y - 0.04, z]}>
        <sphereGeometry args={[0.24, 16, 16]} />
        <meshBasicMaterial
          color="#ffd86b"
          transparent
          opacity={0.22}
          depthWrite={false}
        />
      </mesh>
      <pointLight
        position={[x, y - 0.2, z]}
        color="#ffc46b"
        intensity={2.2}
        distance={4.5}
      />
    </group>
  );
}

export function WarehouseRoom3D({
  stage,
  wallH = DEFAULT_WALL_H,
}: {
  stage: ExpansionStage;
  /** 壁の高さ。天井でふさぐ表示では天井まで伸ばす */
  wallH?: number;
}) {
  const toCeiling = wallH > DEFAULT_WALL_H;
  const beamY = toCeiling ? wallH - 0.1 : wallH + 0.18;
  const floorW = stage.width;
  const floorD = stage.height;
  const hw = floorW / 2;
  const hd = floorD / 2;
  const desk = deskForStage(stage);
  return (
    <group>
      <TinWall p={[0, 0, -hd]} len={floorW + WALL_T} along="x" wallH={wallH} />
      <TinWall p={[-hw, 0, 0]} len={floorD} along="z" wallH={wallH} />
      {/* 光は右の上から入るので、天井まで伸ばすときは影を落とさない */}
      <TinWall p={[hw, 0, 0]} len={floorD} along="z" wallH={wallH} castShadow={!toCeiling} />

      <TapedWindow x={hw * 0.55} z={-hd + 0.1} />

      {/* 最初からあるのは机と椅子だけ */}
      <group position={[desk.x, 0, desk.z]}>
        <StarterDesk />
      </group>
      <group
        position={[desk.x - 0.1, 0, desk.z + 0.72]}
        rotation={[0, Math.PI, 0]}
      >
        <StarterChair />
      </group>

      {/* 天井の梁と裸電球 */}
      <Block
        p={[0, beamY, -hd + 1.0]}
        s={[floorW + 0.1, 0.14, 0.16]}
        c={C.woodDark}
        r={0.03}
        // 高い天井では、梁の影が壁に帯のように落ちてしまう
        castShadow={!toCeiling}
      />
      <HangingBulb p={[desk.x, 1.95, -hd + 1.0]} cord={beamY - 2.02} />
    </group>
  );
}
