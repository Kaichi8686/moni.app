"use client";

import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { CameraLookAt } from "@/components/project-office/CameraLookAt";
import {
  OfficeInteriorScene,
  officeCameraForStage,
} from "@/components/project-office/OfficeInteriorScene";
import type {
  AvatarLook,
  OfficePresenceMeta,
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
  interactive?: boolean;
  className?: string;
  onFloorClick?: (tileX: number, tileY: number) => void;
};

export function ProjectOfficeCanvas({
  office,
  self,
  peers,
  interactive = false,
  className,
  onFloorClick,
}: Props) {
  const cam = useMemo(
    () => officeCameraForStage(office.totalEarned, interactive),
    [office.totalEarned, interactive],
  );

  return (
    <div className={className ?? "h-full w-full"}>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: cam.position, fov: cam.fov, near: 0.1, far: 60 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ background: "transparent" }}
      >
        <color attach="background" args={["#d9efff"]} />
        <CameraLookAt target={cam.lookAt} />
        <Suspense fallback={null}>
          <OfficeInteriorScene
            office={office}
            self={self}
            peers={peers}
            interactive={interactive}
            onFloorClick={onFloorClick}
          />
          <ContactShadows
            position={[0, 0.01, 0]}
            opacity={0.25}
            scale={24}
            blur={2.2}
            far={8}
            resolution={256}
            color="#6b5344"
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
