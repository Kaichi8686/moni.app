"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { RoomInteriorCamera } from "@/components/project-office/RoomInteriorCamera";
import { SecurityCamera } from "@/components/project-office/SecurityCamera";
import { stageForPoints } from "@/lib/project-office/expansion";
import {
  OfficeInteriorScene,
  ceilingHeightForStage,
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
   * security: 天井の隅に付けたカメラの映像。人は自分で動いて作業する。
   */
  view?: "interior" | "security";
  className?: string;
  onFloorClick?: (tileX: number, tileY: number) => void;
};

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
        {/* 部屋の外は映さない。万一の隙間も外の空色ではなく暗い室内色にする */}
        <color attach="background" args={["#3f4a45"]} />
        {security ? (
          <SecurityCamera
            width={stage.width}
            depth={stage.height}
            ceiling={ceilingHeightForStage(stage)}
            // 狭い倉庫では人が小さくなりすぎないよう、少し寄る
            hFovDeg={stage.level <= 0 ? 78 : 84}
          />
        ) : (
          <RoomInteriorCamera
            width={stage.width}
            depth={stage.height}
            fov={interactive ? 46 : 32}
            pitchDeg={interactive ? 40 : 30}
          />
        )}
        <Suspense fallback={null}>
          <OfficeInteriorScene
            office={office}
            self={self}
            peers={peers}
            interactive={interactive}
            onFloorClick={onFloorClick}
            securityCam={security}
            labelLayer={labelLayerRef}
          />
          <ContactShadows
            position={[0, 0.01, 0]}
            opacity={0.25}
            scale={security ? [stage.width, stage.height] : 24}
            blur={2.2}
            // 天井まで拾うと床全体が影になるので、人の背の高さまでにする
            far={security ? 1.8 : 8}
            resolution={256}
            color="#6b5344"
          />
        </Suspense>
      </Canvas>
      <div
        ref={labelLayerRef}
        className="pointer-events-none absolute inset-0 overflow-hidden"
      />
      </div>
    </div>
  );
}
