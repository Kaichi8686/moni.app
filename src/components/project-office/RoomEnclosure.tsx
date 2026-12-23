"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Ball, Block } from "@/components/project-office/ToyPrimitives";
import { TinWall } from "@/components/project-office/WarehouseRoom3D";
import type { ExpansionStage } from "@/lib/project-office/types";
import { roomDoor } from "@/lib/project-office/workerSim";

const DOOR_W = 0.95;
const DOOR_H = 1.95;

/** 手前の壁（出入り口のドア付き）と天井。部屋を箱としてふさぐ */
export function RoomEnclosure({
  stage,
  height,
  wallColor,
  trimColor,
  isDoorOpen,
}: {
  stage: ExpansionStage;
  height: number;
  wallColor: string;
  trimColor: string;
  isDoorOpen?: () => boolean;
}) {
  const { width, height: depth } = stage;
  const beams = Math.max(2, Math.round(depth / 2.5));
  const door = roomDoor(stage);
  return (
    <group>
      {/* 手前の壁：裏返して、内側に面を向ける */}
      <group position={[0, 0, depth / 2]} rotation={[0, Math.PI, 0]}>
        {stage.level <= 0 ? (
          <TinWall p={[0, 0, 0]} len={width} along="x" wallH={height} castShadow={false} />
        ) : (
          <>
            <mesh position={[0, height / 2, 0]} receiveShadow>
              <planeGeometry args={[width + 0.4, height + 0.2]} />
              <meshStandardMaterial color={wallColor} roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.08, 0.04]}>
              <boxGeometry args={[width, 0.16, 0.08]} />
              <meshStandardMaterial color={trimColor} />
            </mesh>
          </>
        )}
        <RoomDoor x={-door.x} trimColor={trimColor} isOpen={isDoorOpen} />
      </group>

      <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width + 0.4, depth + 0.4]} />
        <meshStandardMaterial color="#f6efe2" roughness={1} />
      </mesh>
      {Array.from({ length: beams }, (_, i) => (
        <mesh key={i} position={[0, height - 0.06, -depth / 2 + ((i + 0.5) * depth) / beams]}>
          <boxGeometry args={[width, 0.12, 0.16]} />
          <meshStandardMaterial color={trimColor} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

/** 人が通るときだけ内側に開くドア。開いた先は明るい光だけで、外の景色は見えない */
function RoomDoor({ x, trimColor, isOpen }: { x: number; trimColor: string; isOpen?: () => boolean }) {
  const hinge = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    const g = hinge.current;
    if (g) g.rotation.y = THREE.MathUtils.damp(g.rotation.y, isOpen?.() ? -1.75 : 0, 6, delta);
  });
  const jamb = DOOR_W / 2 + 0.05;
  return (
    <group position={[x, 0, 0.12]}>
      <mesh position={[0, DOOR_H / 2, 0]}>
        <planeGeometry args={[DOOR_W, DOOR_H]} />
        <meshStandardMaterial color="#fff6df" emissive="#fff0cc" emissiveIntensity={0.75} />
      </mesh>
      {[-jamb, jamb].map((jx) => (
        <Block key={jx} p={[jx, DOOR_H / 2, 0.02]} s={[0.1, DOOR_H + 0.1, 0.12]} c={trimColor} r={0.02} castShadow={false} />
      ))}
      <Block p={[0, DOOR_H + 0.05, 0.02]} s={[DOOR_W + 0.2, 0.1, 0.12]} c={trimColor} r={0.02} castShadow={false} />
      <group ref={hinge} position={[-DOOR_W / 2, 0, 0.05]}>
        <Block p={[DOOR_W / 2, DOOR_H / 2, 0]} s={[DOOR_W, DOOR_H, 0.06]} c="#c8925a" r={0.02} castShadow={false} />
        {[0.55, 1.4].map((y) => (
          <Block key={y} p={[DOOR_W / 2, y, 0.03]} s={[DOOR_W * 0.68, 0.62, 0.02]} c="#b57f4e" r={0.01} castShadow={false} />
        ))}
        <Ball p={[DOOR_W - 0.12, 0.98, 0.07]} r={0.04} c="#f2c14e" />
      </group>
    </group>
  );
}
