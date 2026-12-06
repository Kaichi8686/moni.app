"use client";

import type { OfficeItemId } from "@/lib/project-office/types";

type Props = {
  itemId: OfficeItemId;
  position?: [number, number, number];
};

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

function CoffeeMachine() {
  return (
    <group>
      <mesh position={[0, 0.22, 0]} castShadow>
        <boxGeometry args={[0.28, 0.4, 0.22]} />
        <meshStandardMaterial color="#f5efe4" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[0.3, 0.08, 0.24]} />
        <meshStandardMaterial color="#d9cfc0" />
      </mesh>
      <mesh position={[0, 0.18, 0.12]}>
        <boxGeometry args={[0.12, 0.1, 0.04]} />
        <meshStandardMaterial color="#3f3a36" />
      </mesh>
      <mesh position={[0.08, 0.48, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.12, 10]} />
        <meshStandardMaterial color="#8b5a2b" />
      </mesh>
      {/* steam puff */}
      <mesh position={[0.08, 0.6, 0]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.45} />
      </mesh>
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
