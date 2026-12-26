"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { useReducedMotion } from "framer-motion";
import { RoomInteriorCamera } from "@/components/project-office/RoomInteriorCamera";
import { OfficeCameraFeed, useShotCycle } from "@/components/project-office/OfficeCameraFeed";
import { SHOT_FADE_MS } from "@/lib/project-office/officeShots";
import { stageForPoints } from "@/lib/project-office/expansion";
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
  /**
   * interior: 部屋の中から見る（外は映さない）。
   * security: 室内の隅のカメラと、建物の外観を順番に映す。人は自分で動いて作業し、建物を出入りする。
   */
  view?: "interior" | "security";
  className?: string;
  onFloorClick?: (tileX: number, tileY: number) => void;
};

const NO_PEERS: OfficePresenceMeta[] = [];

/** 画面外にあるあいだは描画を止める */
function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? true));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, visible] as const;
}

export function ProjectOfficeCanvas({
  office,
  self,
  peers,
  interactive = false,
  view = "interior",
  className,
  onFloorClick,
}: Props) {
  const cam = useMemo(
    () => officeCameraForStage(office.totalEarned, interactive),
    [office.totalEarned, interactive],
  );
  const stage = useMemo(() => stageForPoints(office.totalEarned), [office.totalEarned]);
  const security = view === "security";
  const [wrapRef, onScreen] = useOnScreen<HTMLDivElement>();
  const still = useReducedMotion() ?? false;
  const shots = useShotCycle(security && onScreen && !still);
  // 名札（Html）の置き場所。キャンバスと同じ大きさで上に重ねる
  const labelLayerRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={wrapRef} className={className ?? "h-full w-full"}>
      {/* isolate: 名札（Html）の大きな z-index を中に閉じ込め、メニューなどの手前に出ないようにする */}
      <div className="relative isolate h-full w-full">
      <Canvas
        key={view}
        shadows
        frameloop={onScreen ? "always" : "never"}
        dpr={[1, 1.5]}
        camera={{ position: cam.position, fov: cam.fov, near: 0.1, far: 60 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ background: "transparent" }}
      >
        {security ? (
          <Suspense fallback={null}>
            <OfficeCameraFeed
              shotIndex={shots.index}
              still={still}
              office={office}
              stage={stage}
              self={self}
              peers={peers ?? NO_PEERS}
              labelLayer={labelLayerRef}
            />
          </Suspense>
        ) : (
          <>
            {/* 部屋の外は映さない。万一の隙間も外の空色ではなく暗い室内色にする */}
            <color attach="background" args={["#3f4a45"]} />
            <RoomInteriorCamera
              width={stage.width}
              depth={stage.height}
              fov={interactive ? 46 : 32}
              pitchDeg={interactive ? 40 : 30}
            />
            <Suspense fallback={null}>
              <OfficeInteriorScene
                office={office}
                self={self}
                peers={peers}
                interactive={interactive}
                onFloorClick={onFloorClick}
                labelLayer={labelLayerRef}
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
          </>
        )}
      </Canvas>
      <div
        ref={labelLayerRef}
        className="pointer-events-none absolute inset-0 isolate overflow-hidden"
      />
      {/* カットの切り替わりの暗転 */}
      {security ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[#1d211f] transition-opacity ease-in-out"
          style={{ opacity: shots.covered ? 1 : 0, transitionDuration: `${SHOT_FADE_MS}ms` }}
        />
      ) : null}
      </div>
    </div>
  );
}
