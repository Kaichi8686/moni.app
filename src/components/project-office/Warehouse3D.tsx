"use client";

/**
 * 起業したての「お金がない頃の作業場」倉庫。
 * 壁・ドア・窓は、部屋の中（WarehouseRoom3D・RoomEnclosure）と同じデザインにそろえる。
 * ドアが開くと、最初からある机と椅子が見える。
 */
import { useMemo } from "react";
import { Block, Cyl } from "@/components/project-office/ToyPrimitives";
import {
  StarterChair,
  StarterDesk,
} from "@/components/project-office/OfficeFurniture3D";
import {
  WAREHOUSE_TRIM,
  WOOD_DOOR_H,
  WOOD_DOOR_W,
  WoodDoor,
} from "@/components/project-office/WoodDoor";
import * as THREE from "three";

export const WAREHOUSE_COLORS = {
  wall: "#8fb8b0",
  rib: "#a6ccc3",
  roof: "#d9775a",
  roofRib: "#e89274",
  rust: "#a8603f",
  wood: "#c8925a",
  woodDark: "#8f6138",
  metal: "#cfd5d6",
  metalDark: "#6f7a80",
  cardboard: "#d6a96d",
  tape: "#f1dcae",
  floor: "#b9b0a2",
  cream: "#fff4dc",
  dark: "#3c4148",
} as const;
const C = WAREHOUSE_COLORS;

const W = 1.96;
const D = 1.4;
const H = 1.18;
const T = 0.08;
const RISE = 0.46;
const HALF = W / 2;
const SLOPE = Math.atan2(RISE, HALF);
const SLAB = Math.hypot(RISE, HALF) + 0.17;
/** 部屋の中から外観への縮尺（ドアと窓の大きさに使う） */
const ROOM_SCALE = 0.32;
const FLOOR_Y = 0.115;
/** 部屋の中のドアと同じ、正面から見て少し左 */
const DOOR_X = -W * 0.15;
const DOOR_TOP = FLOOR_Y + WOOD_DOOR_H * ROOM_SCALE;
const RIBS_X = [-0.84, -0.66, -0.48, -0.3, -0.12, 0.06, 0.24, 0.42, 0.6, 0.78];

function Gable({ z }: { z: number }) {
  const shape = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-HALF, 0);
    s.lineTo(HALF, 0);
    s.lineTo(0, RISE);
    s.closePath();
    return s;
  }, []);
  return (
    <mesh position={[0, H, z - T / 2]} castShadow receiveShadow>
      <extrudeGeometry args={[shape, { depth: T, bevelEnabled: false }]} />
      <meshStandardMaterial color={C.wall} roughness={0.85} />
    </mesh>
  );
}

/** トタン屋根（片側） */
function RoofSide({ dir }: { dir: -1 | 1 }) {
  const cx = dir * (HALF / 2 + 0.05);
  const cy = H + RISE / 2 + 0.02;
  return (
    <group position={[cx, cy, 0]} rotation={[0, 0, -dir * SLOPE]}>
      <Block p={[0, 0, 0]} s={[SLAB, 0.08, D + 0.26]} c={C.roof} />
      {[-0.66, -0.4, -0.14, 0.12, 0.38, 0.64].map((z) => (
        <Cyl
          key={z}
          p={[0, 0.045, z]}
          r={0.032}
          h={SLAB}
          c={C.roofRib}
          rot={[0, 0, Math.PI / 2]}
        />
      ))}
    </group>
  );
}

/** 割れたガラスをテープで留めた窓（部屋の中の大きさ） */
export function TapedWindow({ x, z }: { x: number; z: number }) {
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

/** 正面の波板の壁。ドアの分だけ開いている */
function FrontWall({ isDoorOpen }: { isDoorOpen?: () => boolean }) {
  const shape = useMemo(() => {
    const half = (WOOD_DOOR_W * ROOM_SCALE) / 2;
    const s = new THREE.Shape();
    s.moveTo(-HALF, 0);
    s.lineTo(DOOR_X - half, 0);
    s.lineTo(DOOR_X - half, DOOR_TOP);
    s.lineTo(DOOR_X + half, DOOR_TOP);
    s.lineTo(DOOR_X + half, 0);
    s.lineTo(HALF, 0);
    s.lineTo(HALF, H);
    s.lineTo(-HALF, H);
    s.closePath();
    return s;
  }, []);
  const top = H - 0.03;
  return (
    <group>
      <mesh position={[0, 0, D / 2 - T]} castShadow receiveShadow>
        <extrudeGeometry args={[shape, { depth: T, bevelEnabled: false }]} />
        <meshStandardMaterial color={C.wall} roughness={0.85} />
      </mesh>
      {[-0.95, ...RIBS_X, 0.95].map((x) => {
        const bottom = Math.abs(x - DOOR_X) < 0.21 ? DOOR_TOP + 0.03 : 0.08;
        return <Cyl key={x} p={[x, (top + bottom) / 2, D / 2]} r={0.028} h={top - bottom} c={C.rib} />;
      })}
      {/* 上端のさび縁 */}
      <Block p={[0, H, D / 2]} s={[W + 0.04, 0.06, 0.1]} c={C.rust} r={0.02} />
      <group position={[DOOR_X, FLOOR_Y, D / 2 - T / 2]} rotation={[0, Math.PI, 0]} scale={ROOM_SCALE}>
        <WoodDoor trimColor={WAREHOUSE_TRIM} isOpen={isDoorOpen} frameDepth={0.4} leafZ={-0.08} />
      </group>
    </group>
  );
}

function Interior() {
  return (
    <group>
      {/* 内壁と床 */}
      <Block p={[0, 0.56, -0.6]} s={[1.78, 1.04, 0.04]} c={C.wall} />
      <Block p={[0, 0.09, 0]} s={[1.8, 0.05, 1.26]} c={C.wood} />
      <group position={[0, FLOOR_Y, -0.57]} scale={ROOM_SCALE}>
        <TapedWindow x={(HALF * 0.55) / ROOM_SCALE} z={0} />
      </group>

      {/* 最初からあるのは机と椅子だけ */}
      <group position={[-0.25, 0.09, -0.3]} scale={0.42}>
        <StarterDesk />
      </group>
      <group
        position={[-0.29, 0.09, 0.02]}
        scale={0.42}
        rotation={[0, Math.PI, 0]}
      >
        <StarterChair />
      </group>

      {/* 机の上の裸電球 */}
      <group position={[-0.55, 0, 0]}>
      <Cyl p={[0.3, 1.06, 0.12]} r={0.006} h={0.4} c={C.dark} />
      <Cyl p={[0.3, 0.87, 0.12]} r={0.03} h={0.05} c={C.metalDark} />
      <mesh position={[0.3, 0.81, 0.12]}>
        <sphereGeometry args={[0.055, 14, 14]} />
        <meshBasicMaterial color="#fff0a8" />
      </mesh>
      <mesh position={[0.3, 0.81, 0.12]}>
        <sphereGeometry args={[0.13, 14, 14]} />
        <meshBasicMaterial
          color="#ffd86b"
          transparent
          opacity={0.25}
          depthWrite={false}
        />
      </mesh>
      <pointLight
        position={[0.3, 0.76, 0.2]}
        color="#ffc46b"
        intensity={0.9}
        distance={1.7}
      />
      </group>
    </group>
  );
}

export function Warehouse3D({ isDoorOpen }: { isDoorOpen?: () => boolean }) {
  const ribsZ = [-0.56, -0.4, -0.24, -0.08, 0.08, 0.24, 0.4, 0.56];
  return (
    <group>
      {/* コンクリの土台 */}
      <Block
        p={[0, 0.045, 0.05]}
        s={[W + 0.14, 0.09, D + 0.24]}
        c={C.floor}
        r={0.04}
      />

      {/* 後ろ・左右の壁 */}
      <Block p={[0, H / 2, -D / 2 + T / 2]} s={[W, H, T]} c={C.wall} />
      {[-1, 1].map((d) => (
        <group key={d}>
          <Block p={[d * (HALF - T / 2), H / 2, 0]} s={[T, H, D]} c={C.wall} />
          {ribsZ.map((z) => (
            <Cyl
              key={z}
              p={[d * HALF, H / 2 + 0.03, z]}
              r={0.028}
              h={H - 0.08}
              c={C.rib}
            />
          ))}
        </group>
      ))}
      {RIBS_X.map((x) => (
        <Cyl
          key={x}
          p={[x, H / 2 + 0.03, -D / 2]}
          r={0.028}
          h={H - 0.08}
          c={C.rib}
        />
      ))}

      <Gable z={D / 2 - T / 2} />
      <Gable z={-D / 2 + T / 2} />
      <RoofSide dir={-1} />
      <RoofSide dir={1} />
      <Cyl
        p={[0, H + RISE + 0.085, 0]}
        r={0.06}
        h={D + 0.3}
        c={C.rust}
        rot={[Math.PI / 2, 0, 0]}
      />

      {/* 屋根の継ぎはぎ */}
      <group
        position={[-0.5, H + RISE / 2 + 0.11, 0.18]}
        rotation={[0, 0, SLOPE]}
      >
        <Block p={[0, 0, 0]} s={[0.34, 0.025, 0.38]} c={C.metal} />
      </group>
      {/* 煙突パイプ */}
      <Cyl p={[0.56, H + 0.38, -0.3]} r={0.065} h={0.42} c={C.metalDark} />
      <Cyl
        p={[0.56, H + 0.62, -0.3]}
        r={0.11}
        rTop={0.03}
        h={0.09}
        c={C.dark}
      />

      <FrontWall isDoorOpen={isDoorOpen} />

      {/* 丸窓 */}
      <group position={[0, H + 0.19, D / 2 + 0.005]}>
        <mesh>
          <torusGeometry args={[0.13, 0.028, 10, 24]} />
          <meshStandardMaterial color={C.cream} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.125, 24]} />
          <meshStandardMaterial
            color="#ffe7a3"
            emissive="#ffd86b"
            emissiveIntensity={0.4}
          />
        </mesh>
        <Block p={[0, 0, 0.012]} s={[0.25, 0.022, 0.015]} c={C.cream} />
        <Block p={[0, 0, 0.012]} s={[0.022, 0.25, 0.015]} c={C.cream} />
      </group>

      <Interior />

      {/* 外の段ボール */}
      <group position={[1.0, 0, 0.72]}>
        <Block
          p={[0, 0.14, 0]}
          s={[0.32, 0.28, 0.3]}
          c={C.cardboard}
          rot={[0, -0.25, 0]}
        />
        <Block
          p={[0, 0.285, 0]}
          s={[0.08, 0.012, 0.3]}
          c={C.tape}
          rot={[0, -0.25, 0]}
        />
        <Block
          p={[-0.01, 0.39, -0.01]}
          s={[0.21, 0.19, 0.2]}
          c="#c99a60"
          rot={[0, 0.2, 0]}
        />
      </group>
      {/* ドラム缶と中古タイヤ */}
      <group position={[-1.04, 0, 0.62]}>
        <Cyl p={[0, 0.2, 0]} r={0.14} h={0.4} c="#e2a23c" />
        <Cyl p={[0, 0.1, 0]} r={0.148} h={0.035} c={C.woodDark} />
        <Cyl p={[0, 0.3, 0]} r={0.148} h={0.035} c={C.woodDark} />
      </group>
      {/* まるい草むら */}
      {[
        [-1.14, 0.12, 0.15, 0.17],
        [-1.12, 0.09, 0.34, 0.12],
        [1.13, 0.12, -0.2, 0.18],
        [1.12, 0.08, 0.04, 0.11],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x!, y!, z!]} castShadow>
          <sphereGeometry args={[r!, 14, 12]} />
          <meshStandardMaterial
            color={i % 2 ? "#7fbf55" : "#64a846"}
            roughness={1}
          />
        </mesh>
      ))}
    </group>
  );
}
