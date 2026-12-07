"use client";

import { RoundedBox } from "@react-three/drei";
import type { OfficeItemId } from "@/lib/project-office/types";

type Props = {
  itemId: OfficeItemId;
  position?: [number, number, number];
};

const CREAM = "#f3e6d4";
const BROWN = "#6b4633";
const BROWN_SOFT = "#7a5340";
const SILVER = "#c9ced4";
const SILVER_DARK = "#9aa1a9";

/** どうぶつの森風の丸みのある家具 */
export function OfficeFurniture3D({ itemId, position = [0, 0, 0] }: Props) {
  return (
    <group position={position}>
      {itemId === "plant_small" ? <PlantSmall /> : null}
      {itemId === "plant_large" ? <PlantLarge /> : null}
      {itemId === "coffee_machine" ? <CoffeeMachine /> : null}
      {itemId === "desk_lamp" ? <DeskLamp /> : null}
      {itemId === "sofa" ? <Sofa /> : null}
      {itemId === "whiteboard" ? <Whiteboard /> : null}
      {itemId === "water_cooler" ? <WaterCooler /> : null}
      {itemId === "bookshelf" ? <Bookshelf /> : null}
      {itemId === "rug" ? <Rug /> : null}
      {itemId === "aquarium" ? <Aquarium /> : null}
    </group>
  );
}

function PlantSmall() {
  return (
    <group>
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.12, 0.18, 10]} />
        <meshStandardMaterial color="#c68642" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.32, 0]} castShadow>
        <sphereGeometry args={[0.16, 12, 12]} />
        <meshStandardMaterial color="#5f9e4e" />
      </mesh>
      <mesh position={[0.08, 0.4, 0.04]} castShadow>
        <sphereGeometry args={[0.1, 10, 10]} />
        <meshStandardMaterial color="#6fb35a" />
      </mesh>
    </group>
  );
}

function PlantLarge() {
  return (
    <group>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.35, 12]} />
        <meshStandardMaterial color="#b08968" />
      </mesh>
      <mesh position={[0, 0.55, 0]} castShadow>
        <sphereGeometry args={[0.28, 14, 14]} />
        <meshStandardMaterial color="#4f8f45" />
      </mesh>
      <mesh position={[0.15, 0.7, 0.1]} castShadow>
        <sphereGeometry args={[0.18, 12, 12]} />
        <meshStandardMaterial color="#6fb35a" />
      </mesh>
      <mesh position={[-0.12, 0.72, -0.05]} castShadow>
        <sphereGeometry args={[0.16, 12, 12]} />
        <meshStandardMaterial color="#7ec96a" />
      </mesh>
    </group>
  );
}

/**
 * ユーザー提供の2Dアートを参考にしたエスプレッソマシン。
 * クリーム本体 + 茶の天板/底板、ポルタフィルター、スチームワンド、マグ。
 */
function CoffeeMachine() {
  return (
    <group scale={1.15}>
      {/* 脚 */}
      {[
        [-0.15, -0.15],
        [0.15, -0.15],
        [-0.15, 0.15],
        [0.15, 0.15],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.025, z]} castShadow>
          <cylinderGeometry args={[0.025, 0.028, 0.04, 10]} />
          <meshStandardMaterial color={BROWN} roughness={0.85} />
        </mesh>
      ))}

      {/* 底板 */}
      <RoundedBox
        args={[0.42, 0.08, 0.34]}
        radius={0.035}
        smoothness={4}
        position={[0, 0.085, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={BROWN} roughness={0.82} />
      </RoundedBox>

      {/* 下段クリーム（ドリップトレイ周り） */}
      <RoundedBox
        args={[0.38, 0.1, 0.3]}
        radius={0.03}
        smoothness={4}
        position={[0, 0.165, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={CREAM} roughness={0.72} />
      </RoundedBox>

      {/* ドリップトレイ（銀・スリット） */}
      <RoundedBox
        args={[0.26, 0.02, 0.2]}
        radius={0.012}
        smoothness={3}
        position={[0, 0.22, 0.02]}
        receiveShadow
      >
        <meshStandardMaterial color={SILVER} metalness={0.45} roughness={0.35} />
      </RoundedBox>
      {[-0.06, -0.03, 0, 0.03, 0.06].map((z, i) => (
        <mesh key={i} position={[0, 0.232, z + 0.02]}>
          <boxGeometry args={[0.22, 0.004, 0.012]} />
          <meshStandardMaterial color={SILVER_DARK} metalness={0.35} roughness={0.4} />
        </mesh>
      ))}

      {/* 背面ピラー */}
      <RoundedBox
        args={[0.38, 0.22, 0.12]}
        radius={0.03}
        smoothness={4}
        position={[0, 0.32, -0.09]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={CREAM} roughness={0.72} />
      </RoundedBox>

      {/* 上部本体（オーバーハング） */}
      <RoundedBox
        args={[0.38, 0.18, 0.3]}
        radius={0.035}
        smoothness={4}
        position={[0, 0.48, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={CREAM} roughness={0.72} />
      </RoundedBox>

      {/* 天板 */}
      <RoundedBox
        args={[0.4, 0.07, 0.32]}
        radius={0.032}
        smoothness={4}
        position={[0, 0.595, 0]}
        castShadow
      >
        <meshStandardMaterial color={BROWN} roughness={0.8} />
      </RoundedBox>

      {/* 前面カップアイコン */}
      <mesh position={[-0.1, 0.5, 0.152]}>
        <cylinderGeometry args={[0.028, 0.028, 0.035, 12]} />
        <meshStandardMaterial color={BROWN_SOFT} roughness={0.7} />
      </mesh>
      <mesh position={[-0.072, 0.5, 0.152]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.015, 0.005, 8, 12, Math.PI]} />
        <meshStandardMaterial color={BROWN_SOFT} />
      </mesh>

      {/* 操作ノブ */}
      <mesh position={[0.11, 0.5, 0.155]} castShadow>
        <cylinderGeometry args={[0.038, 0.038, 0.028, 16]} />
        <meshStandardMaterial color={CREAM} roughness={0.65} />
      </mesh>
      <mesh position={[0.11, 0.5, 0.172]}>
        <cylinderGeometry args={[0.028, 0.028, 0.012, 16]} />
        <meshStandardMaterial color={BROWN} roughness={0.75} />
      </mesh>

      {/* グループヘッド */}
      <mesh position={[0, 0.37, 0.04]} castShadow>
        <cylinderGeometry args={[0.035, 0.04, 0.05, 14]} />
        <meshStandardMaterial color={SILVER} metalness={0.55} roughness={0.28} />
      </mesh>

      {/* ポルタフィルター（ハンドル左前） */}
      <group position={[-0.02, 0.355, 0.06]} rotation={[0.15, 0.55, -0.05]}>
        <mesh position={[0, 0, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.032, 0.04, 12]} />
          <meshStandardMaterial color={SILVER} metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[-0.09, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.022, 0.026, 0.16, 12]} />
          <meshStandardMaterial color={BROWN} roughness={0.8} />
        </mesh>
        <mesh position={[-0.17, 0, 0]}>
          <sphereGeometry args={[0.028, 12, 12]} />
          <meshStandardMaterial color={BROWN} roughness={0.8} />
        </mesh>
      </group>

      {/* スチームワンド */}
      <group position={[0.08, 0.36, 0.08]}>
        <mesh position={[0.02, -0.02, 0.02]} rotation={[0.9, 0.2, -0.4]} castShadow>
          <cylinderGeometry args={[0.01, 0.01, 0.12, 8]} />
          <meshStandardMaterial color={SILVER} metalness={0.6} roughness={0.25} />
        </mesh>
        <mesh position={[0.05, -0.08, 0.05]} castShadow>
          <cylinderGeometry args={[0.014, 0.014, 0.035, 10]} />
          <meshStandardMaterial color={BROWN} roughness={0.75} />
        </mesh>
        <mesh position={[0.055, -0.11, 0.055]}>
          <sphereGeometry args={[0.012, 8, 8]} />
          <meshStandardMaterial color={SILVER} metalness={0.55} roughness={0.3} />
        </mesh>
      </group>

      {/* マグ */}
      <group position={[0.02, 0.245, 0.05]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.045, 0.05, 0.07, 16]} />
          <meshStandardMaterial color={CREAM} roughness={0.7} />
        </mesh>
        <mesh position={[0.055, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.025, 0.008, 8, 16, Math.PI * 1.3]} />
          <meshStandardMaterial color={CREAM} roughness={0.7} />
        </mesh>
      </group>
    </group>
  );
}

function DeskLamp() {
  return (
    <group>
      <mesh position={[0, 0.04, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.14, 0.05, 12]} />
        <meshStandardMaterial color="#d9cfc0" />
      </mesh>
      <mesh position={[0, 0.2, 0]} castShadow rotation={[0.3, 0, 0.2]}>
        <cylinderGeometry args={[0.025, 0.025, 0.35, 8]} />
        <meshStandardMaterial color="#8b5a2b" />
      </mesh>
      <mesh position={[0.08, 0.38, 0.08]} castShadow rotation={[0.6, 0, 0]}>
        <coneGeometry args={[0.1, 0.14, 12]} />
        <meshStandardMaterial color="#f0a878" />
      </mesh>
      <pointLight position={[0.08, 0.32, 0.12]} intensity={0.35} distance={2.2} color="#ffe4b8" />
    </group>
  );
}

function Sofa() {
  return (
    <group>
      <mesh position={[0, 0.18, 0]} castShadow>
        <boxGeometry args={[0.9, 0.28, 0.4]} />
        <meshStandardMaterial color="#7eb8da" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.38, -0.12]} castShadow>
        <boxGeometry args={[0.9, 0.28, 0.16]} />
        <meshStandardMaterial color="#6aa8cc" />
      </mesh>
      <mesh position={[-0.42, 0.3, 0.02]} castShadow>
        <boxGeometry args={[0.12, 0.2, 0.36]} />
        <meshStandardMaterial color="#6aa8cc" />
      </mesh>
      <mesh position={[0.42, 0.3, 0.02]} castShadow>
        <boxGeometry args={[0.12, 0.2, 0.36]} />
        <meshStandardMaterial color="#6aa8cc" />
      </mesh>
    </group>
  );
}

function Whiteboard() {
  return (
    <group>
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[0.7, 0.5, 0.06]} />
        <meshStandardMaterial color="#fffdf8" />
      </mesh>
      <mesh position={[0, 0.55, -0.04]} castShadow>
        <boxGeometry args={[0.76, 0.56, 0.04]} />
        <meshStandardMaterial color="#b08968" />
      </mesh>
      <mesh position={[-0.12, 0.6, 0.04]}>
        <boxGeometry args={[0.25, 0.02, 0.01]} />
        <meshStandardMaterial color="#7eb8da" />
      </mesh>
      <mesh position={[0.1, 0.5, 0.04]}>
        <boxGeometry args={[0.2, 0.02, 0.01]} />
        <meshStandardMaterial color="#ef7d9a" />
      </mesh>
    </group>
  );
}

function WaterCooler() {
  return (
    <group>
      <mesh position={[0, 0.28, 0]} castShadow>
        <boxGeometry args={[0.28, 0.5, 0.28]} />
        <meshStandardMaterial color="#f5efe4" />
      </mesh>
      <mesh position={[0, 0.62, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 0.28, 12]} />
        <meshStandardMaterial color="#9ec9e8" transparent opacity={0.75} />
      </mesh>
      <mesh position={[0.1, 0.35, 0.15]}>
        <boxGeometry args={[0.05, 0.05, 0.08]} />
        <meshStandardMaterial color="#7eb8da" />
      </mesh>
    </group>
  );
}

function Bookshelf() {
  return (
    <group>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[0.55, 0.85, 0.22]} />
        <meshStandardMaterial color="#b08968" />
      </mesh>
      {[0.2, 0.45, 0.7].map((y) => (
        <mesh key={y} position={[0, y, 0.02]}>
          <boxGeometry args={[0.48, 0.03, 0.18]} />
          <meshStandardMaterial color="#9a7b55" />
        </mesh>
      ))}
      {[
        [-0.14, 0.32, "#ef7d9a"],
        [0.02, 0.32, "#7eb8da"],
        [0.16, 0.32, "#f0c36a"],
        [-0.1, 0.57, "#89c5a0"],
        [0.08, 0.57, "#c97b91"],
      ].map(([x, y, c], i) => (
        <mesh key={i} position={[x as number, y as number, 0.05]} castShadow>
          <boxGeometry args={[0.1, 0.16, 0.08]} />
          <meshStandardMaterial color={c as string} />
        </mesh>
      ))}
    </group>
  );
}

function Rug() {
  return (
    <mesh position={[0, 0.02, 0]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.55, 24]} />
      <meshStandardMaterial color="#e8a0b0" roughness={1} />
    </mesh>
  );
}

function Aquarium() {
  return (
    <group>
      <mesh position={[0, 0.28, 0]} castShadow>
        <boxGeometry args={[0.55, 0.4, 0.3]} />
        <meshStandardMaterial color="#9ec9e8" transparent opacity={0.45} />
      </mesh>
      <mesh position={[0, 0.08, 0]} castShadow>
        <boxGeometry args={[0.58, 0.08, 0.33]} />
        <meshStandardMaterial color="#b08968" />
      </mesh>
      <mesh position={[-0.1, 0.25, 0]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color="#f0a878" />
      </mesh>
      <mesh position={[0.12, 0.3, 0.05]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshStandardMaterial color="#ef7d9a" />
      </mesh>
    </group>
  );
}
