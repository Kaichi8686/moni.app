"use client";

import { useMemo } from "react";
import { Html } from "@react-three/drei";
import { OfficeAvatar3D } from "@/components/project-office/OfficeAvatar3D";
import { OfficeFurniture3D } from "@/components/project-office/OfficeFurniture3D";
import { EXPANSION_STAGES } from "@/lib/project-office/constants";
import { stageForPoints } from "@/lib/project-office/expansion";
import type {
  AvatarLook,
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
};

const TILE = 1;

export function OfficeInteriorScene({
  office,
  self,
  peers = [],
  interactive = false,
  onFloorClick,
}: Props) {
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

  return (
    <group>
      <ambientLight intensity={0.8} />
      <hemisphereLight args={["#fff6dc", "#c4a574", 0.45]} />
      <directionalLight position={[6, 10, 4]} intensity={1.05} castShadow color="#fff1d6" />
      <pointLight position={[0, 2.4, 0]} intensity={0.35} distance={12} color="#ffe8c8" />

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
        <meshStandardMaterial color={floorColor} roughness={0.92} />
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

      {/* walls */}
      <mesh position={[0, 1.1, -floorD / 2]} castShadow receiveShadow>
        <boxGeometry args={[floorW + 0.2, 2.2, 0.12]} />
        <meshStandardMaterial color={wallColor} roughness={0.9} />
      </mesh>
      <mesh position={[-floorW / 2, 1.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 2.2, floorD]} />
        <meshStandardMaterial color={wallColor} roughness={0.9} />
      </mesh>
      <mesh position={[floorW / 2, 1.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 2.2, floorD]} />
        <meshStandardMaterial color={wallColor} roughness={0.9} />
      </mesh>

      {/* baseboards */}
      <mesh position={[0, 0.08, -floorD / 2 + 0.08]}>
        <boxGeometry args={[floorW, 0.16, 0.08]} />
        <meshStandardMaterial color={trimColor} />
      </mesh>

      {/* starter desks for warehouse feel */}
      {isWarehouse ? (
        <>
          <mesh position={[-1.4, 0.35, -0.8]} castShadow>
            <boxGeometry args={[1.2, 0.7, 0.6]} />
            <meshStandardMaterial color="#9a7b55" />
          </mesh>
          <mesh position={[1.5, 0.25, 0.6]} castShadow>
            <boxGeometry args={[0.7, 0.5, 0.7]} />
            <meshStandardMaterial color="#8b7355" />
          </mesh>
          <mesh position={[0.2, 0.18, -1.4]} castShadow>
            <boxGeometry args={[0.5, 0.35, 0.5]} />
            <meshStandardMaterial color="#a89070" />
          </mesh>
        </>
      ) : (
        <>
          {/* cute built-in desk row */}
          <mesh position={[-floorW / 2 + 1.2, 0.35, -floorD / 2 + 0.9]} castShadow>
            <boxGeometry args={[1.4, 0.55, 0.65]} />
            <meshStandardMaterial color="#d7b48a" />
          </mesh>
          <mesh position={[floorW / 2 - 1.2, 0.35, -floorD / 2 + 0.9]} castShadow>
            <boxGeometry args={[1.4, 0.55, 0.65]} />
            <meshStandardMaterial color="#d7b48a" />
          </mesh>
        </>
      )}

      {/* windows on back wall */}
      {[-floorW * 0.28, floorW * 0.28].map((x) => (
        <mesh key={x} position={[x, 1.35, -floorD / 2 + 0.08]}>
          <boxGeometry args={[0.7, 0.55, 0.06]} />
          <meshStandardMaterial color="#9ec9e8" emissive="#7eb8da" emissiveIntensity={0.25} />
        </mesh>
      ))}

      {office.placedItems.map((item) => (
        <FurnitureAt key={item.id} item={item} width={width} depth={depth} />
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
            <Html
              position={[
                tileToWorld(peer.x, peer.y, width, depth)[0],
                1.55,
                tileToWorld(peer.x, peer.y, width, depth)[2],
              ]}
              center
              distanceFactor={10}
            >
              <div className="rounded-full bg-black/50 px-1.5 py-0.5 text-[9px] font-medium text-white whitespace-nowrap">
                {peer.displayName}
              </div>
            </Html>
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
            <Html
              position={[
                tileToWorld(self.x, self.y, width, depth)[0],
                1.55,
                tileToWorld(self.x, self.y, width, depth)[2],
              ]}
              center
              distanceFactor={10}
            >
              <div className="rounded-full bg-orange-500/90 px-1.5 py-0.5 text-[9px] font-bold text-white whitespace-nowrap">
                {self.displayName}
              </div>
            </Html>
          ) : null}
        </group>
      ) : null}
    </group>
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

function FurnitureAt({
  item,
  width,
  depth,
}: {
  item: PlacedOfficeItem;
  width: number;
  depth: number;
}) {
  const pos = tileToWorld(item.x, item.y, width, depth);
  return <OfficeFurniture3D itemId={item.itemId} position={pos} />;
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
