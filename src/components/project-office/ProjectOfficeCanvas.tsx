"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import { OfficeCameraFeed, useShotCycle } from "@/components/project-office/OfficeCameraFeed";
import { SHOT_FADE_MS } from "@/lib/project-office/officeShots";
import { stageForPoints } from "@/lib/project-office/expansion";
import { OfficeWalkView } from "@/components/project-office/OfficeWalkView";
import type { OfficePlayer } from "@/lib/project-office/officePlayer";
import type {
  AvatarLook,
  OfficePresenceMeta,
  ProjectOfficeState,
} from "@/lib/project-office/types";

type Props = {
  office: ProjectOfficeState;
  self?: { look: AvatarLook; displayName?: string; userId?: string } | null;
  peers?: OfficePresenceMeta[];
  /**
   * 渡すと、このアバターを後ろから見ながら操作する表示になる。
   * 渡さないときは、室内の隅のカメラと建物の外観を順番に映す。人は自分で動いて作業し、建物を出入りする。
   */
  player?: OfficePlayer;
  /** ほかの画面に隠れているあいだは描画を止める */
  paused?: boolean;
  className?: string;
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
  player,
  paused = false,
  className,
}: Props) {
  const stage = useMemo(() => stageForPoints(office.totalEarned), [office.totalEarned]);
  const [wrapRef, onScreen] = useOnScreen<HTMLDivElement>();
  const running = onScreen && !paused;
  const still = useReducedMotion() ?? false;
  const shots = useShotCycle(!player && running && !still);
  // 名札（Html）の置き場所。キャンバスと同じ大きさで上に重ねる
  const labelLayerRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={wrapRef} className={className ?? "h-full w-full"}>
      {/* isolate: 名札（Html）の大きな z-index を中に閉じ込め、メニューなどの手前に出ないようにする */}
      <div className="relative isolate h-full w-full">
      <Canvas
        shadows
        frameloop={running ? "always" : "never"}
        dpr={[1, 1.5]}
        camera={{ near: 0.05, far: 60 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        style={{ background: "transparent" }}
      >
        <Suspense fallback={null}>
          {player ? (
            <OfficeWalkView
              player={player}
              still={still}
              office={office}
              stage={stage}
              self={self}
              peers={peers ?? NO_PEERS}
              labelLayer={labelLayerRef}
            />
          ) : (
            <OfficeCameraFeed
              shotIndex={shots.index}
              still={still}
              office={office}
              stage={stage}
              self={self}
              peers={peers ?? NO_PEERS}
              labelLayer={labelLayerRef}
            />
          )}
        </Suspense>
      </Canvas>
      <div
        ref={labelLayerRef}
        className="pointer-events-none absolute inset-0 isolate overflow-hidden"
      />
      {/* カットの切り替わりの暗転 */}
      {player ? null : (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[#1d211f] transition-opacity ease-in-out"
          style={{ opacity: shots.covered ? 1 : 0, transitionDuration: `${SHOT_FADE_MS}ms` }}
        />
      )}
      </div>
    </div>
  );
}
