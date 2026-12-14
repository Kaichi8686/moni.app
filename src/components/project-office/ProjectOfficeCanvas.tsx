"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { DollhouseCamera } from "@/components/project-office/DollhouseCamera";
import { RoomInteriorCamera } from "@/components/project-office/RoomInteriorCamera";
import { stageForPoints } from "@/lib/project-office/expansion";
import {
  DOLLHOUSE_PLINTH,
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
   * dollhouse: 外から斜め上に見下ろす断面模型。部屋全体が必ず収まる。
   */
  view?: "interior" | "dollhouse";
  /** dollhouse 表示で、下に重ねる文字のぶん空ける余白（px） */
  bottomInset?: number;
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
  bottomInset = 0,
  className,
  onFloorClick,
}: Props) {
  const cam = useMemo(
    () => officeCameraForStage(office.totalEarned, interactive),
    [office.totalEarned, interactive],
  );
  const stage = useMemo(() => stageForPoints(office.totalEarned), [office.totalEarned]);
  const dollhouse = view === "dollhouse";
  const [wrapRef, onScreen] = useOnScreen<HTMLDivElement>();
  // 名札（Html）の置き場所。キャンバスと同じ大きさで上に重ねる
  const labelLayerRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={wrapRef} className={className ?? "h-full w-full"}>
      <div className="relative h-full w-full">
      <Canvas
        key={view}
        shadows
        orthographic={dollhouse}
        frameloop={onScreen ? "always" : "never"}
        dpr={dollhouse ? [1, 1.25] : [1, 1.5]}
        camera={
          dollhouse
            ? { position: [10, 10, 10], zoom: 30, near: 0.1, far: 200 }
            : { position: cam.position, fov: cam.fov, near: 0.1, far: 60 }
        }
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ background: "transparent" }}
      >
        {dollhouse ? (
          <DollhouseCamera
            width={stage.width}
            depth={stage.height}
            plinth={DOLLHOUSE_PLINTH}
            padding={{ top: 18, right: 18, bottom: 14 + bottomInset, left: 18 }}
          />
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
          </>
        )}
        <Suspense fallback={null}>
          <OfficeInteriorScene
            office={office}
            self={self}
            peers={peers}
            interactive={interactive}
            onFloorClick={onFloorClick}
            cutaway={dollhouse}
            labelLayer={labelLayerRef}
          />
          {dollhouse ? (
            <>
              {/* 室内の家具・人の影（床の範囲だけ） */}
              <ContactShadows
                position={[0, 0.01, 0]}
                opacity={0.25}
                scale={[stage.width, stage.height]}
                blur={2.2}
                far={8}
                resolution={256}
                color="#6b5344"
              />
              {/* 台座が地面に落とす影 */}
              <ContactShadows
                position={[0, -DOLLHOUSE_PLINTH - 0.01, 0]}
                opacity={0.35}
                scale={Math.max(stage.width, stage.height) * 1.6}
                blur={3}
                far={1.5}
                resolution={256}
                color="#3b4a3f"
              />
            </>
          ) : (
            <ContactShadows
              position={[0, 0.01, 0]}
              opacity={0.25}
              scale={24}
              blur={2.2}
              far={8}
              resolution={256}
              color="#6b5344"
            />
          )}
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
