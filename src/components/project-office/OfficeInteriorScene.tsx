"use client";

import { useMemo, type RefObject } from "react";
import { Html } from "@react-three/drei";
import { OfficeAvatar3D } from "@/components/project-office/OfficeAvatar3D";
import { WarehouseRoom3D, useWarehouseFloorTexture } from "@/components/project-office/WarehouseRoom3D";
import { OfficeFurniture3D } from "@/components/project-office/OfficeFurniture3D";
import { EXPANSION_STAGES } from "@/lib/project-office/constants";
import { stageForPoints } from "@/lib/project-office/expansion";
import { furnitureSlot } from "@/lib/project-office/furnitureSlots";
import type {
  AvatarLook,
  ExpansionStage,
  OfficePresenceMeta,
  PlacedOfficeItem,
  ProjectOfficeState,
} from "@/lib/project-office/types";

type Props = {
  office: ProjectOfficeState;
  self?: {
    look: AvatarLook;
    x: number;
    y: number;
    facing: OfficePresenceMeta["facing"];
    walking: boolean;
    displayName?: string;
    userId?: string;
  } | null;
  peers?: OfficePresenceMeta[];
  /** 観察モードではカメラは固定寄り */
  interactive?: boolean;
  onFloorClick?: (tileX: number, tileY: number) => void;
  /**
   * 外から見下ろす断面模型（ドールハウス）表示。
   * カメラ側の右の壁を外し、床の下に台座を付ける。
   */
  cutaway?: boolean;
  /**
   * 名札を入れる DOM の層。Html の置き場所を最初から固定するために渡す
   * （置き場所が途中で変わると、名札が消えることがある）。
   */
  labelLayer?: RefObject<HTMLDivElement | null>;
};

const TILE = 1;
/** ドールハウス表示の台座の厚み */
export const DOLLHOUSE_PLINTH = 0.36;

export function OfficeInteriorScene({
  office,
  self,
  peers = [],
  interactive = false,
  onFloorClick,
  cutaway = false,
  labelLayer,
}: Props) {
  // 正投影カメラでは距離で縮まないので、名札は固定サイズにする
  const labelDistance = cutaway ? undefined : 10;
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
  const trimColor = isWarehouse ? "#7a6a55" : "#b08968";
  const planks = useWarehouseFloorTexture(floorW, floorD);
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

      {cutaway ? (
        <>
          {/* 台座：床の下の土台と、縁取り。上面は床と重ならないよう少し下げる（ちらつき防止） */}
          <mesh position={[0, -DOLLHOUSE_PLINTH / 2 - 0.02, 0]} receiveShadow>
            <boxGeometry args={[floorW + 0.4, DOLLHOUSE_PLINTH - 0.04, floorD + 0.4]} />
            <meshStandardMaterial color={isWarehouse ? "#6f5a44" : "#8a6a4f"} roughness={0.95} />
          </mesh>
          <mesh position={[0, -0.05, 0]}>
            <boxGeometry args={[floorW + 0.44, 0.06, floorD + 0.44]} />
            <meshStandardMaterial color={trimColor} roughness={0.8} />
          </mesh>
        </>
      ) : null}

      {/* floor */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        onClick={(e) => {
          if (!interactive || !onFloorClick) return;
          e.stopPropagation();
          const lx = e.point.x + floorW / 2;
          const lz = e.point.z + floorD / 2;
          const tx = Math.max(0, Math.min(width - 1, Math.floor(lx / TILE)));
          const ty = Math.max(0, Math.min(depth - 1, Math.floor(lz / TILE)));
          onFloorClick(tx, ty);
        }}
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
        <WarehouseRoom3D stage={stage} hideRightWall={cutaway} />
      ) : (
        <>
          {/* walls */}
          <mesh position={[0, 1.1, -floorD / 2]} castShadow receiveShadow>
            <boxGeometry args={[floorW + 0.2, 2.2, 0.12]} />
            <meshStandardMaterial color={wallColor} roughness={0.9} />
          </mesh>
          <mesh position={[-floorW / 2, 1.1, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.12, 2.2, floorD]} />
            <meshStandardMaterial color={wallColor} roughness={0.9} />
          </mesh>
          {cutaway ? null : (
            <mesh position={[floorW / 2, 1.1, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.12, 2.2, floorD]} />
              <meshStandardMaterial color={wallColor} roughness={0.9} />
            </mesh>
          )}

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

      {peers
        .filter((p) => !self?.userId || p.userId !== self.userId)
        .map((peer) => (
          <group key={peer.userId}>
            <OfficeAvatar3D
              look={peer.avatarLook}
              position={tileToWorld(peer.x, peer.y, width, depth)}
              facing={peer.facing}
              walking={peer.controlling}
              scale={1.05}
            />
            <AvatarNameTag
              position={tileToWorld(peer.x, peer.y, width, depth)}
              distanceFactor={labelDistance}
              labelLayer={labelLayer}
              className="bg-black/50 font-medium"
            >
              {peer.displayName}
            </AvatarNameTag>
          </group>
        ))}

      {self ? (
        <group>
          <OfficeAvatar3D
            look={self.look}
            position={tileToWorld(self.x, self.y, width, depth)}
            facing={self.facing}
            walking={self.walking}
            scale={1.08}
          />
          {self.displayName ? (
            <AvatarNameTag
              position={tileToWorld(self.x, self.y, width, depth)}
              distanceFactor={labelDistance}
              labelLayer={labelLayer}
              className="bg-orange-500/90 font-bold"
            >
              {self.displayName}
            </AvatarNameTag>
          ) : null}
        </group>
      ) : null}
    </group>
  );
}

/** アバターの頭の上に出す名札 */
function AvatarNameTag({
  position,
  distanceFactor,
  labelLayer,
  className,
  children,
}: {
  position: [number, number, number];
  distanceFactor?: number;
  labelLayer?: RefObject<HTMLDivElement | null>;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <Html
      position={[position[0], 1.55, position[2]]}
      center
      distanceFactor={distanceFactor}
      portal={labelLayer as RefObject<HTMLElement> | undefined}
    >
      <div
        className={`whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] text-white ${className}`}
      >
        {children}
      </div>
    </Html>
  );
}

function tileToWorld(
  tx: number,
  ty: number,
  width: number,
  depth: number,
): [number, number, number] {
  const floorW = width * TILE;
  const floorD = depth * TILE;
  return [tx * TILE - floorW / 2 + TILE / 2, 0, ty * TILE - floorD / 2 + TILE / 2];
}

/** 家具は種類ごとに決めた場所に置く（保存されている x, y は使わない） */
function FurnitureAt({ item, stage }: { item: PlacedOfficeItem; stage: ExpansionStage }) {
  const slot = furnitureSlot(item.itemId, stage);
  return <OfficeFurniture3D itemId={item.itemId} position={slot.position} rotationY={slot.rotationY} />;
}

export function officeCameraForStage(totalEarned: number, interactive: boolean) {
  const stage = stageForPoints(totalEarned);
  const span = Math.max(stage.width, stage.height);
  // 真上気味だと顔が見えないので、斜め後ろ寄りで全身・顔が読める角度にする
  if (interactive) {
    return {
      position: [0, span * 0.48, span * 1.2] as [number, number, number],
      lookAt: [0, 0.45, 0] as [number, number, number],
      fov: 40,
    };
  }
  return {
    position: [span * 0.28, span * 0.42, span * 1.05] as [number, number, number],
    lookAt: [0, 0.4, 0] as [number, number, number],
    fov: 36,
  };
}
