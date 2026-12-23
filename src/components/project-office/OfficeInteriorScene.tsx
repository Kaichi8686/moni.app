"use client";

import { useMemo, type RefObject } from "react";
import { AvatarNameTag } from "@/components/project-office/AvatarNameTag";
import { OfficeAvatar3D } from "@/components/project-office/OfficeAvatar3D";
import { OfficeWorkers } from "@/components/project-office/OfficeWorkers";
import { WarehouseRoom3D, useWarehouseFloorTexture } from "@/components/project-office/WarehouseRoom3D";
import { OfficeFurniture3D, StarterChair } from "@/components/project-office/OfficeFurniture3D";
import { EXPANSION_STAGES } from "@/lib/project-office/constants";
import { stageForPoints } from "@/lib/project-office/expansion";
import { furnitureSlot } from "@/lib/project-office/furnitureSlots";
import { deskChairs } from "@/lib/project-office/workerSim";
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
   * 天井の隅のカメラから見る表示。壁を天井まで伸ばし、手前の壁と天井でふさいで
   * 部屋の外がどこにも映らないようにする。人は自分で動いて作業する。
   */
  securityCam?: boolean;
  /**
   * 名札を入れる DOM の層。Html の置き場所を最初から固定するために渡す
   * （置き場所が途中で変わると、名札が消えることがある）。
   */
  labelLayer?: RefObject<HTMLDivElement | null>;
};

const TILE = 1;
/** 通常表示の壁の高さ */
const WALL_H = 2.2;

/** 天井の隅のカメラで見るときの天井の高さ。広い部屋ほど少し高くする */
export function ceilingHeightForStage(stage: ExpansionStage) {
  return 4.6 + stage.level * 0.45;
}

export function OfficeInteriorScene({
  office,
  self,
  peers = [],
  interactive = false,
  onFloorClick,
  securityCam = false,
  labelLayer,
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
  const planks = useWarehouseFloorTexture(floorW, floorD);
  const wallH = securityCam ? ceilingHeightForStage(stage) : WALL_H;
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

      {securityCam ? (
        <RoomEnclosure width={floorW} depth={floorD} height={wallH} wallColor={wallColor} beamColor={trimColor} />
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
          {/* 光は右の上から入るので、天井まで伸ばすときは影を落とさない */}
          <mesh position={[floorW / 2, wallH / 2, 0]} castShadow={!securityCam} receiveShadow>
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

      {securityCam ? (
        <OfficeWorkers stage={stage} placedItems={office.placedItems} self={self} peers={peers} labelLayer={labelLayer} />
      ) : (
        <>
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
                  position={labelPosition(peer.x, peer.y, width, depth)}
                  distanceFactor={10}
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
                  position={labelPosition(self.x, self.y, width, depth)}
                  distanceFactor={10}
                  labelLayer={labelLayer}
                  className="bg-orange-500/90 font-bold"
                >
                  {self.displayName}
                </AvatarNameTag>
              ) : null}
            </group>
          ) : null}
        </>
      )}
    </group>
  );
}

/** 高い壁の上のほうに並ぶ、光の入る窓。ガラスは不透明で、外の景色は見えない */
function HighWindow({ position, rotationY = 0, width, height, frameColor }: {
  position: [number, number, number];
  rotationY?: number;
  width: number;
  height: number;
  frameColor: string;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh>
        <boxGeometry args={[width + 0.14, height + 0.14, 0.1]} />
        <meshStandardMaterial color={frameColor} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0, 0.052]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial color="#dff1ff" emissive="#cfe9ff" emissiveIntensity={0.8} />
      </mesh>
      <mesh position={[0, 0, 0.06]}>
        <boxGeometry args={[0.05, height, 0.03]} />
        <meshStandardMaterial color={frameColor} roughness={0.8} />
      </mesh>
      <mesh position={[0, 0, 0.06]}>
        <boxGeometry args={[width, 0.05, 0.03]} />
        <meshStandardMaterial color={frameColor} roughness={0.8} />
      </mesh>
    </group>
  );
}

/** 手前の壁と天井。内側だけを描き、部屋を箱としてふさぐ */
function RoomEnclosure({
  width,
  depth,
  height,
  wallColor,
  beamColor,
}: {
  width: number;
  depth: number;
  height: number;
  wallColor: string;
  beamColor: string;
}) {
  const beams = Math.max(2, Math.round(depth / 2.5));
  // 家具や人の頭より上、天井より下に窓を並べる
  const windowBottom = 2.45;
  const windowH = height - 0.6 - windowBottom;
  const windowY = windowBottom + windowH / 2;
  const spread = (length: number) => {
    const count = Math.max(2, Math.round(length / 3));
    return Array.from({ length: count }, (_, i) => -length / 2 + ((i + 0.5) * length) / count);
  };
  return (
    <group>
      <mesh position={[0, height / 2, depth / 2]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[width + 0.4, height + 0.2]} />
        <meshStandardMaterial color={wallColor} roughness={0.9} />
      </mesh>
      <mesh position={[0, height, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width + 0.4, depth + 0.4]} />
        <meshStandardMaterial color="#f6efe2" roughness={1} />
      </mesh>
      {spread(width).map((x) => (
        <HighWindow
          key={`back-${x}`}
          position={[x, windowY, -depth / 2 + 0.1]}
          width={1.5}
          height={windowH}
          frameColor="#f3e6d4"
        />
      ))}
      {spread(depth).map((z) => (
        <HighWindow
          key={`left-${z}`}
          position={[-width / 2 + 0.1, windowY, z]}
          rotationY={Math.PI / 2}
          width={1.5}
          height={windowH}
          frameColor="#f3e6d4"
        />
      ))}
      {Array.from({ length: beams }, (_, i) => (
        <mesh key={i} position={[0, height - 0.06, -depth / 2 + ((i + 0.5) * depth) / beams]}>
          <boxGeometry args={[width, 0.12, 0.16]} />
          <meshStandardMaterial color={beamColor} roughness={0.9} />
        </mesh>
      ))}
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

/** 頭の上の名札の位置 */
function labelPosition(tx: number, ty: number, width: number, depth: number): [number, number, number] {
  const [x, , z] = tileToWorld(tx, ty, width, depth);
  return [x, 1.55, z];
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
