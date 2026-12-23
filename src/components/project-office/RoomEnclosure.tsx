"use client";

import { TinWall } from "@/components/project-office/WarehouseRoom3D";
import { WOOD_DOOR_H, WOOD_DOOR_W, WoodDoor } from "@/components/project-office/WoodDoor";
import type { ExpansionStage } from "@/lib/project-office/types";
import { roomDoor } from "@/lib/project-office/workerSim";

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
        <group position={[-door.x, 0, 0.12]}>
          {/* ドアの先は明るい光だけで、外の景色は見えない */}
          <mesh position={[0, WOOD_DOOR_H / 2, 0]}>
            <planeGeometry args={[WOOD_DOOR_W, WOOD_DOOR_H]} />
            <meshStandardMaterial color="#fff6df" emissive="#fff0cc" emissiveIntensity={0.75} />
          </mesh>
          <WoodDoor trimColor={trimColor} isOpen={isDoorOpen} frameZ={0.02} leafZ={0.05} />
        </group>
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
