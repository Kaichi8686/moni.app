"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Ball, Block } from "@/components/project-office/ToyPrimitives";

export const WOOD_DOOR_W = 0.95;
export const WOOD_DOOR_H = 1.95;
/** 倉庫のドアの枠の色 */
export const WAREHOUSE_TRIM = "#7a6a55";

/**
 * 枠付きの木のドア。部屋の中と倉庫の外で同じものを使う。
 * +z が部屋の内側で、人が通るときだけ内側に開く。
 */
export function WoodDoor({
  trimColor,
  isOpen,
  frameZ = 0,
  frameDepth = 0.12,
  leafZ = 0.03,
}: {
  trimColor: string;
  isOpen?: () => boolean;
  frameZ?: number;
  frameDepth?: number;
  leafZ?: number;
}) {
  const hinge = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    const g = hinge.current;
    if (g) g.rotation.y = THREE.MathUtils.damp(g.rotation.y, isOpen?.() ? -1.75 : 0, 6, delta);
  });
  const jamb = WOOD_DOOR_W / 2 + 0.05;
  return (
    <group>
      {[-jamb, jamb].map((x) => (
        <Block
          key={x}
          p={[x, WOOD_DOOR_H / 2, frameZ]}
          s={[0.1, WOOD_DOOR_H + 0.1, frameDepth]}
          c={trimColor}
          r={0.02}
          castShadow={false}
        />
      ))}
      <Block
        p={[0, WOOD_DOOR_H + 0.05, frameZ]}
        s={[WOOD_DOOR_W + 0.2, 0.1, frameDepth]}
        c={trimColor}
        r={0.02}
        castShadow={false}
      />
      <group ref={hinge} position={[-WOOD_DOOR_W / 2, 0, leafZ]}>
        <Block
          p={[WOOD_DOOR_W / 2, WOOD_DOOR_H / 2, 0]}
          s={[WOOD_DOOR_W, WOOD_DOOR_H, 0.06]}
          c="#c8925a"
          r={0.02}
          castShadow={false}
        />
        {/* 飾り板とノブは表と裏の両方に付ける */}
        {[-1, 1].map((face) => (
          <group key={face}>
            {[0.55, 1.4].map((y) => (
              <Block
                key={y}
                p={[WOOD_DOOR_W / 2, y, face * 0.03]}
                s={[WOOD_DOOR_W * 0.68, 0.62, 0.02]}
                c="#b57f4e"
                r={0.01}
                castShadow={false}
              />
            ))}
            <Ball p={[WOOD_DOOR_W - 0.12, 0.98, face * 0.07]} r={0.04} c="#f2c14e" />
          </group>
        ))}
      </group>
    </group>
  );
}
