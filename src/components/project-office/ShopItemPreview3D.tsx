"use client";

/** ショップで選んだ家具を、木の台の上でゆっくり回して見せる */
import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { OfficeFurniture3D } from "@/components/project-office/OfficeFurniture3D";
import type { OfficeItemId } from "@/lib/project-office/types";

/** 台にちょうど収まる大きさと高さ（机の上に置く物は台の上に直接のせる） */
const FIT: Record<OfficeItemId, { s: number; y?: number }> = {
  plant_small: { s: 1.5 },
  plant_large: { s: 0.6 },
  coffee_machine: { s: 0.72 },
  desk_lamp: { s: 1.9 },
  sofa: { s: 0.62 },
  whiteboard: { s: 0.66 },
  water_cooler: { s: 0.76 },
  bookshelf: { s: 0.6 },
  rug: { s: 0.5, y: 0.01 },
  aquarium: { s: 0.76 },
};

function Spinner({
  itemId,
  spin,
  pedestal,
}: {
  itemId: OfficeItemId;
  spin: boolean;
  pedestal: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (spin && ref.current) ref.current.rotation.y += dt * 0.6;
  });
  const fit = FIT[itemId];
  return (
    <group ref={ref} rotation={[0, 0.55, 0]}>
      {pedestal ? (
        <>
          <mesh position={[0, -0.05, 0]} receiveShadow>
            <cylinderGeometry args={[0.62, 0.66, 0.1, 40]} />
            <meshStandardMaterial color="#d9a46b" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.002, 0]} receiveShadow>
            <cylinderGeometry args={[0.56, 0.56, 0.01, 40]} />
            <meshStandardMaterial color="#e8bd85" roughness={0.9} />
          </mesh>
        </>
      ) : null}
      <group position={[0, fit.y ?? 0, 0]} scale={fit.s}>
        <OfficeFurniture3D itemId={itemId} withLights={false} />
      </group>
    </group>
  );
}

export function ShopItemPreview3D({
  itemId,
  spin = true,
  pedestal = true,
  className,
}: {
  itemId: OfficeItemId;
  spin?: boolean;
  /** 一覧のサムネイル用に台を消す */
  pedestal?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 1.25, 3.1], fov: 30 }}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
        style={{ background: "transparent" }}
        onCreated={({ camera }) => camera.lookAt(0, 0.4, 0)}
      >
        <ambientLight intensity={0.9} />
        <hemisphereLight args={["#fff6dc", "#c4a574", 0.5]} />
        <directionalLight
          position={[2.5, 4, 3]}
          intensity={1.2}
          color="#fff1d6"
        />
        <group>
          <Spinner itemId={itemId} spin={spin} pedestal={pedestal} />
        </group>
        <ContactShadows
          position={[0, -0.1, 0]}
          opacity={0.25}
          scale={2.4}
          blur={2}
          far={1}
          color="#6b5344"
        />
      </Canvas>
    </div>
  );
}
