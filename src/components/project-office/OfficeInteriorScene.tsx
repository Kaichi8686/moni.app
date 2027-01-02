"use client";

import { useMemo, type ReactNode } from "react";
import { RoomEnclosure } from "@/components/project-office/RoomEnclosure";
import { WAREHOUSE_TRIM } from "@/components/project-office/WoodDoor";
import { WarehouseRoom3D, useWarehouseFloorTexture } from "@/components/project-office/WarehouseRoom3D";
import { OfficeFurniture3D, StarterChair } from "@/components/project-office/OfficeFurniture3D";
import { EXPANSION_STAGES } from "@/lib/project-office/constants";
import { stageForPoints } from "@/lib/project-office/expansion";
import { furnitureSlot } from "@/lib/project-office/furnitureSlots";
import { deskChairs } from "@/lib/project-office/workerSim";
import type {
  ExpansionStage,
  PlacedOfficeItem,
  ProjectOfficeState,
} from "@/lib/project-office/types";

type Props = {
  office: ProjectOfficeState;
  /** 床をタップした位置（部屋の中心が原点）。なぞって見まわしたときは呼ばない */
  onFloorTap?: (x: number, z: number) => void;
  /** 手前の壁のドアを開けておくか */
  isDoorOpen?: () => boolean;
  /** 部屋の中にいる人たち */
  children?: ReactNode;
};

const TILE = 1;
/** これより長くなぞったら、タップではなく見まわす操作とみなす（px） */
const TAP_SLOP = 6;

/** 天井の高さ。広い部屋ほど少し高くする */
function ceilingHeightForStage(stage: ExpansionStage) {
  return 4.6 + stage.level * 0.45;
}

/** 部屋の中。手前の壁と天井でもふさぎ、どこから見ても部屋の外は映らない */
export function OfficeInteriorScene({ office, onFloorTap, isDoorOpen, children }: Props) {
  const stage = useMemo(
    () => stageForPoints(office.totalEarned) ?? EXPANSION_STAGES[0]!,
    [office.totalEarned],
  );
  const width = stage.width;
  const depth = stage.height;
  const floorW = width * TILE;
  const floorD = depth * TILE;
  const isWarehouse = stage.level <= 0;

  const wallColor = isWarehouse ? "#cbb89a" : "#f3e3c8";
  const floorColor = isWarehouse ? "#a89070" : "#e7c99a";
  const trimColor = isWarehouse ? WAREHOUSE_TRIM : "#b08968";
  const planks = useWarehouseFloorTexture(floorW, floorD);
  const wallH = ceilingHeightForStage(stage);
  const shadowSpan = Math.max(floorW, floorD) * 0.9 + 2;

  return (
    <group>
      <ambientLight intensity={0.8} />
      <hemisphereLight args={["#fff6dc", "#c4a574", 0.45]} />
      <directionalLight
        position={[6, 10, 4]}
        intensity={1.05}
        castShadow
        color="#fff1d6"
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        // 影を計算する範囲を部屋全体に広げる（既定の ±5 だと広い部屋で床に影の境目が出る）
        shadow-camera-left={-shadowSpan}
        shadow-camera-right={shadowSpan}
        shadow-camera-top={shadowSpan}
        shadow-camera-bottom={-shadowSpan}
        shadow-camera-far={60}
      />
      <pointLight position={[0, 2.4, 0]} intensity={0.35} distance={12} color="#ffe8c8" />

      <RoomEnclosure
        stage={stage}
        height={wallH}
        wallColor={wallColor}
        trimColor={trimColor}
        isDoorOpen={isDoorOpen}
      />

      {/* floor */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        onClick={onFloorTap ? (e) => {
          if (e.delta <= TAP_SLOP) onFloorTap(e.point.x, e.point.z);
        } : undefined}
      >
        <planeGeometry args={[floorW, floorD]} />
        <meshStandardMaterial
          key={isWarehouse ? "planks" : "plain"}
          color={isWarehouse && planks ? "#ffffff" : floorColor}
          map={isWarehouse ? planks : null}
          roughness={0.92}
        />
      </mesh>

      {/* tile grid hint */}
      {!isWarehouse
        ? Array.from({ length: width * depth }, (_, i) => {
            const x = i % width;
            const y = Math.floor(i / width);
            if ((x + y) % 2 === 0) return null;
            return (
              <mesh
                key={`t-${i}`}
                rotation={[-Math.PI / 2, 0, 0]}
                position={[x * TILE - floorW / 2 + TILE / 2, 0.005, y * TILE - floorD / 2 + TILE / 2]}
                receiveShadow
              >
                <planeGeometry args={[TILE * 0.96, TILE * 0.96]} />
                <meshStandardMaterial color="#efd3a4" roughness={1} transparent opacity={0.35} />
              </mesh>
            );
          })
        : null}

      {isWarehouse ? (
        <WarehouseRoom3D stage={stage} wallH={wallH} />
      ) : (
        <>
          {/* walls */}
          <mesh position={[0, wallH / 2, -floorD / 2]} castShadow receiveShadow>
            <boxGeometry args={[floorW + 0.2, wallH, 0.12]} />
            <meshStandardMaterial color={wallColor} roughness={0.9} />
          </mesh>
          <mesh position={[-floorW / 2, wallH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.12, wallH, floorD]} />
            <meshStandardMaterial color={wallColor} roughness={0.9} />
          </mesh>
          {/* 光は右の上から入るので、影を落とさない */}
          <mesh position={[floorW / 2, wallH / 2, 0]} receiveShadow>
            <boxGeometry args={[0.12, wallH, floorD]} />
            <meshStandardMaterial color={wallColor} roughness={0.9} />
          </mesh>

          {/* baseboards */}
          <mesh position={[0, 0.08, -floorD / 2 + 0.08]}>
            <boxGeometry args={[floorW, 0.16, 0.08]} />
            <meshStandardMaterial color={trimColor} />
          </mesh>

          {/* cute built-in desk row */}
          <mesh position={[-floorW / 2 + 1.2, 0.35, -floorD / 2 + 0.9]} castShadow>
            <boxGeometry args={[1.4, 0.55, 0.65]} />
            <meshStandardMaterial color="#d7b48a" />
          </mesh>
          <mesh position={[floorW / 2 - 1.2, 0.35, -floorD / 2 + 0.9]} castShadow>
            <boxGeometry args={[1.4, 0.55, 0.65]} />
            <meshStandardMaterial color="#d7b48a" />
          </mesh>

          {deskChairs(stage).map((chair) => (
            <group key={chair.id} position={[chair.x, 0, chair.z]} rotation={[0, Math.PI, 0]}>
              <StarterChair />
            </group>
          ))}

          {/* windows on back wall */}
          {[-floorW * 0.28, floorW * 0.28].map((x) => (
            <mesh key={x} position={[x, 1.35, -floorD / 2 + 0.08]}>
              <boxGeometry args={[0.7, 0.55, 0.06]} />
              <meshStandardMaterial color="#9ec9e8" emissive="#7eb8da" emissiveIntensity={0.25} />
            </mesh>
          ))}
        </>
      )}

      {office.placedItems.map((item) => (
        <FurnitureAt key={item.id} item={item} stage={stage} />
      ))}

      {children}
    </group>
  );
}

/** 家具は種類ごとに決めた場所に置く（保存されている x, y は使わない） */
function FurnitureAt({ item, stage }: { item: PlacedOfficeItem; stage: ExpansionStage }) {
  const slot = furnitureSlot(item.itemId, stage);
  return <OfficeFurniture3D itemId={item.itemId} position={slot.position} rotationY={slot.rotationY} />;
}
