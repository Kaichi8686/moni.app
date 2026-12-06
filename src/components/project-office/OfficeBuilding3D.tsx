"use client";

import { useMemo } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { projectHashIndex } from "@/lib/projects/projectCardVisual";

/** Animal Crossing 風のやわらかい外壁パレット */
const WALL_PALETTES = [
  { wall: "#f2d6b3", trim: "#c68642", roof: "#c45c3e", accent: "#7eb8da" },
  { wall: "#d7e7c5", trim: "#6b8f71", roof: "#5f7a5a", accent: "#f0c36a" },
  { wall: "#f7d7e0", trim: "#c97b91", roof: "#8b5a6b", accent: "#9ec5e8" },
  { wall: "#d9e4f5", trim: "#6e88b0", roof: "#4a627f", accent: "#f2c14e" },
  { wall: "#f6e2c2", trim: "#b08968", roof: "#8d6e4c", accent: "#89c5a0" },
  { wall: "#e8d5f2", trim: "#8e6aa8", roof: "#5e4472", accent: "#f0a878" },
] as const;

const WAREHOUSE = {
  wall: "#c4b39a",
  trim: "#7a6a55",
  roof: "#8a7b68",
  accent: "#9aa7b2",
  door: "#6b5b4a",
};

type Props = {
  expansionLevel: number;
  projectId?: string;
  /** 新規作成用の空き地サイン */
  createPlot?: boolean;
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerUp?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerLeave?: () => void;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
};

export function OfficeBuilding3D({
  expansionLevel,
  projectId = "default",
  createPlot = false,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onClick,
}: Props) {
  const palette = useMemo(() => {
    if (createPlot) return WALL_PALETTES[0]!;
    if (expansionLevel <= 0) return WAREHOUSE;
    const idx = projectHashIndex(projectId, WALL_PALETTES.length);
    return WALL_PALETTES[idx] ?? WALL_PALETTES[0]!;
  }, [createPlot, expansionLevel, projectId]);

  const handlers = {
    onPointerDown,
    onPointerUp,
    onPointerLeave,
    onClick,
  };

  if (createPlot) {
    return (
      <group {...handlers}>
        <mesh position={[0, 0.02, 0]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.1, 28]} />
          <meshStandardMaterial color="#8fbf6a" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.04, 0]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.85, 1.05, 28]} />
          <meshStandardMaterial color="#6f9a52" roughness={1} />
        </mesh>
        {/* 立て看板 */}
        <mesh position={[0, 0.55, 0.15]} castShadow>
          <boxGeometry args={[0.08, 1.1, 0.08]} />
          <meshStandardMaterial color="#b08968" />
        </mesh>
        <mesh position={[0, 1.15, 0.2]} castShadow>
          <boxGeometry args={[0.9, 0.7, 0.08]} />
          <meshStandardMaterial color="#fff7e8" />
        </mesh>
        <mesh position={[0, 1.15, 0.25]}>
          <boxGeometry args={[0.55, 0.12, 0.04]} />
          <meshStandardMaterial color="#ff5c35" />
        </mesh>
        <mesh position={[0, 1.15, 0.25]}>
          <boxGeometry args={[0.12, 0.55, 0.04]} />
          <meshStandardMaterial color="#ff5c35" />
        </mesh>
      </group>
    );
  }

  if (expansionLevel <= 0) {
    return (
      <group {...handlers}>
        <GroundPad />
        {/* 倉庫本体 */}
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 1.1, 1.35]} />
          <meshStandardMaterial color={palette.wall} roughness={0.88} />
        </mesh>
        {/* 屋根 */}
        <mesh position={[0, 1.25, 0]} castShadow rotation={[0, 0, 0]}>
          <boxGeometry args={[1.95, 0.18, 1.5]} />
          <meshStandardMaterial color={palette.roof} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.42, 0]} castShadow>
          <boxGeometry args={[0.2, 0.22, 1.5]} />
          <meshStandardMaterial color={palette.trim} />
        </mesh>
        {/* シャッター */}
        <mesh position={[0, 0.42, 0.69]} castShadow>
          <boxGeometry args={[0.85, 0.75, 0.06]} />
          <meshStandardMaterial color={WAREHOUSE.door} roughness={0.7} metalness={0.15} />
        </mesh>
        {[0.15, 0, -0.15, -0.3].map((y, i) => (
          <mesh key={i} position={[0, 0.55 + y, 0.73]}>
            <boxGeometry args={[0.82, 0.03, 0.02]} />
            <meshStandardMaterial color="#5a4b3c" />
          </mesh>
        ))}
        {/* 小さな窓 */}
        <mesh position={[-0.55, 0.75, 0.69]}>
          <boxGeometry args={[0.28, 0.28, 0.04]} />
          <meshStandardMaterial color="#9ec9e8" emissive="#7eb8da" emissiveIntensity={0.15} />
        </mesh>
        <mesh position={[0.55, 0.75, 0.69]}>
          <boxGeometry args={[0.28, 0.28, 0.04]} />
          <meshStandardMaterial color="#9ec9e8" emissive="#7eb8da" emissiveIntensity={0.15} />
        </mesh>
        {/* 木箱 */}
        <mesh position={[-0.95, 0.18, 0.55]} castShadow>
          <boxGeometry args={[0.28, 0.28, 0.28]} />
          <meshStandardMaterial color="#b08968" />
        </mesh>
        <mesh position={[0.95, 0.14, 0.4]} castShadow>
          <boxGeometry args={[0.22, 0.22, 0.22]} />
          <meshStandardMaterial color="#9a7b55" />
        </mesh>
        <Chimney x={0.55} z={-0.2} />
      </group>
    );
  }

  if (expansionLevel === 1) {
    return (
      <group {...handlers}>
        <GroundPad />
        <CuteHouse
          wall={palette.wall}
          trim={palette.trim}
          roof={palette.roof}
          accent={palette.accent}
          width={1.55}
          depth={1.35}
          height={1.05}
        />
        <Door accent={palette.trim} />
        <Window x={-0.42} y={0.72} z={0.69} color={palette.accent} />
        <Window x={0.42} y={0.72} z={0.69} color={palette.accent} />
        <FlowerPot x={-0.7} z={0.85} color="#ef7d9a" />
        <FlowerPot x={0.7} z={0.85} color="#f0c36a" />
      </group>
    );
  }

  if (expansionLevel === 2) {
    return (
      <group {...handlers}>
        <GroundPad size={1.35} />
        <CuteHouse
          wall={palette.wall}
          trim={palette.trim}
          roof={palette.roof}
          accent={palette.accent}
          width={1.85}
          depth={1.45}
          height={1.15}
          stories={2}
        />
        <Door accent={palette.trim} />
        <Window x={-0.5} y={0.7} z={0.74} color={palette.accent} />
        <Window x={0.5} y={0.7} z={0.74} color={palette.accent} />
        <Window x={-0.5} y={1.35} z={0.74} color={palette.accent} />
        <Window x={0.5} y={1.35} z={0.74} color={palette.accent} />
        <Awning color="#f0a878" />
        <FlowerPot x={-0.85} z={0.9} color="#89c5a0" />
        <FlowerPot x={0.85} z={0.9} color="#ef7d9a" />
      </group>
    );
  }

  // level 3+
  const premium = expansionLevel >= 4;
  return (
    <group {...handlers}>
      <GroundPad size={1.5} />
      <CuteHouse
        wall={palette.wall}
        trim={palette.trim}
        roof={palette.roof}
        accent={palette.accent}
        width={2.05}
        depth={1.55}
        height={1.2}
        stories={2}
      />
      {/* 翼 */}
      <mesh position={[1.15, 0.55, 0.1]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 1.0, 1.1]} />
        <meshStandardMaterial color={palette.wall} roughness={0.85} />
      </mesh>
      <mesh position={[1.15, 1.2, 0.1]} castShadow>
        <coneGeometry args={[0.55, 0.45, 4]} />
        <meshStandardMaterial color={palette.roof} />
      </mesh>
      <Door accent={palette.trim} />
      <Window x={-0.55} y={0.72} z={0.79} color={palette.accent} />
      <Window x={0.25} y={0.72} z={0.79} color={palette.accent} />
      <Window x={-0.55} y={1.4} z={0.79} color={palette.accent} />
      <Window x={0.25} y={1.4} z={0.79} color={palette.accent} />
      <Window x={1.15} y={0.7} z={0.66} color={palette.accent} />
      <Awning color={premium ? "#f2c14e" : "#f0a878"} />
      {premium ? (
        <>
          <mesh position={[0, 2.05, 0]} castShadow>
            <sphereGeometry args={[0.12, 12, 12]} />
            <meshStandardMaterial color="#f2c14e" emissive="#f2c14e" emissiveIntensity={0.35} />
          </mesh>
          <mesh position={[0, 1.85, 0.82]} castShadow>
            <boxGeometry args={[0.7, 0.22, 0.08]} />
            <meshStandardMaterial color="#fff7e8" />
          </mesh>
        </>
      ) : null}
      <FlowerPot x={-0.95} z={0.95} color="#89c5a0" />
      <FlowerPot x={0.55} z={0.95} color="#ef7d9a" />
      <FlowerPot x={1.35} z={0.75} color="#f0c36a" />
      <Tree x={-1.35} z={-0.2} />
    </group>
  );
}

function GroundPad({ size = 1.2 }: { size?: number }) {
  return (
    <mesh position={[0, 0.01, 0.15]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[size, 28]} />
      <meshStandardMaterial color="#8fbf6a" roughness={1} />
    </mesh>
  );
}

function CuteHouse({
  wall,
  trim,
  roof,
  width,
  depth,
  height,
  stories = 1,
}: {
  wall: string;
  trim: string;
  roof: string;
  accent?: string;
  width: number;
  depth: number;
  height: number;
  stories?: number;
}) {
  const bodyH = stories === 2 ? height * 1.55 : height;
  return (
    <group>
      <mesh position={[0, bodyH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, bodyH, depth]} />
        <meshStandardMaterial color={wall} roughness={0.86} />
      </mesh>
      {/* 屋根 */}
      <mesh position={[0, bodyH + 0.18, 0]} castShadow rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[width * 0.72, 0.55, 4]} />
        <meshStandardMaterial color={roof} roughness={0.8} />
      </mesh>
      {/* 縁取り */}
      <mesh position={[0, 0.08, depth / 2 + 0.02]}>
        <boxGeometry args={[width + 0.04, 0.1, 0.06]} />
        <meshStandardMaterial color={trim} />
      </mesh>
      <Chimney x={width * 0.28} z={-depth * 0.1} y={bodyH + 0.35} />
    </group>
  );
}

function Door({ accent }: { accent: string }) {
  return (
    <group>
      <mesh position={[0, 0.38, 0.7]} castShadow>
        <boxGeometry args={[0.32, 0.7, 0.06]} />
        <meshStandardMaterial color={accent} roughness={0.75} />
      </mesh>
      <mesh position={[0.1, 0.38, 0.74]}>
        <sphereGeometry args={[0.03, 8, 8]} />
        <meshStandardMaterial color="#f2c14e" metalness={0.4} roughness={0.35} />
      </mesh>
    </group>
  );
}

function Window({ x, y, z, color }: { x: number; y: number; z: number; color: string }) {
  return (
    <group position={[x, y, z]}>
      <mesh>
        <boxGeometry args={[0.28, 0.28, 0.05]} />
        <meshStandardMaterial color="#fff7e8" />
      </mesh>
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[0.22, 0.22, 0.03]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[0, 0, 0.04]}>
        <boxGeometry args={[0.02, 0.22, 0.02]} />
        <meshStandardMaterial color="#fff7e8" />
      </mesh>
      <mesh position={[0, 0, 0.04]}>
        <boxGeometry args={[0.22, 0.02, 0.02]} />
        <meshStandardMaterial color="#fff7e8" />
      </mesh>
    </group>
  );
}

function Awning({ color }: { color: string }) {
  return (
    <mesh position={[0, 0.78, 0.86]} rotation={[0.35, 0, 0]} castShadow>
      <boxGeometry args={[0.7, 0.06, 0.28]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function FlowerPot({ x, z, color }: { x: number; z: number; color: string }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.1, 0.14, 10]} />
        <meshStandardMaterial color="#c68642" />
      </mesh>
      <mesh position={[0, 0.22, 0]} castShadow>
        <sphereGeometry args={[0.1, 10, 10]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  );
}

function Chimney({ x, z, y = 1.55 }: { x: number; z: number; y?: number }) {
  return (
    <mesh position={[x, y, z]} castShadow>
      <boxGeometry args={[0.16, 0.35, 0.16]} />
      <meshStandardMaterial color="#9a7b55" />
    </mesh>
  );
}

function Tree({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.08, 0.5, 8]} />
        <meshStandardMaterial color="#8b5a2b" />
      </mesh>
      <mesh position={[0, 0.7, 0]} castShadow>
        <sphereGeometry args={[0.32, 12, 12]} />
        <meshStandardMaterial color="#5f9e4e" />
      </mesh>
      <mesh position={[0.12, 0.85, 0.05]} castShadow>
        <sphereGeometry args={[0.2, 10, 10]} />
        <meshStandardMaterial color="#6fb35a" />
      </mesh>
    </group>
  );
}
