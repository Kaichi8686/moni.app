"use client";

import { useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import type { BuildClock } from "@/components/project-office/BuildPart";
import { NYC_BUILDING_HEIGHT } from "@/components/project-office/NycBuildings3D";
import { OfficeBuilding3D } from "@/components/project-office/OfficeBuilding3D";
import { CAM_FOV, GROUND_Y, RENDER_RANGE } from "@/components/project-office/StreetTown";
import { Warehouse3D } from "@/components/project-office/Warehouse3D";
import { WAREHOUSE_BUILD_SECONDS } from "@/lib/project-office/constants";
import { StreetScenery, nextTapScale, streetLayout, wrapIndex } from "@/components/projects/ProjectCubeScene";

/** 空き地が片づくまでの秒数 */
const CLEAR_SECONDS = 0.3;
/** 完成したときに弾む秒数 */
const BOUNCE_SECONDS = 0.38;

/** となりに建つ建物。空き地なら level を null にする */
export type BuildNeighbor = { id: string; level: number | null };

type Props = {
  clock: BuildClock;
  /** 新しい建物の右どなりから、通りを一周する順番 */
  neighbors: BuildNeighbor[];
  /** 「中に入る」で建物が押されているか */
  isPressed: () => boolean;
  /** 最初の絵が描けたとき */
  onReady: () => void;
};

/** 空き地がしぼんで消える */
function ClearingLot({ clock }: { clock: BuildClock }) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const left = Math.max(0, 1 - clock() / CLEAR_SECONDS);
    g.visible = left > 0;
    g.scale.y = Math.max(0.02, left * left);
  });
  return (
    <group ref={ref}>
      <OfficeBuilding3D expansionLevel={0} projectId="create" createPlot />
    </group>
  );
}

/** 組み上がったら、ひと弾みする。押されたら通りの建物と同じように縮んで戻る */
function NewBuilding({
  clock,
  isPressed,
  children,
}: {
  clock: BuildClock;
  isPressed: () => boolean;
  children: ReactNode;
}) {
  const ref = useRef<Group>(null);
  const tapScale = useRef(1);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const t = (clock() - WAREHOUSE_BUILD_SECONDS) / BOUNCE_SECONDS;
    const squash = t > 0 && t < 1 ? Math.sin(t * Math.PI * 2) * (1 - t) * 0.09 : 0;
    tapScale.current = nextTapScale(tapScale.current, isPressed());
    g.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6).multiplyScalar(tapScale.current);
  });
  return <group ref={ref}>{children}</group>;
}

function BuildStreet({ clock, neighbors, isPressed, onReady }: Props) {
  const size = useThree((st) => st.size);
  const { dist, spacing } = streetLayout(size.width, size.height);
  const frames = useRef(0);

  useFrame(() => {
    frames.current += 1;
    // 1枚目は形や色の準備で時間がかかるので、描き終えたあとに知らせる
    if (frames.current === 3) onReady();
  });

  const count = neighbors.length + 1;
  const around = [];
  for (let i = -RENDER_RANGE; i <= RENDER_RANGE; i += 1) {
    if (i === 0) continue;
    const slot = wrapIndex(i, count);
    // 一周して自分の区画に戻った場所は空けておく
    const item = slot === 0 ? undefined : neighbors[slot - 1];
    if (item) around.push({ item, index: i });
  }

  return (
    <StreetScenery centerIndex={0} spacing={spacing} dist={dist} height={NYC_BUILDING_HEIGHT[0]}>
      <group position={[0, GROUND_Y, 0]}>
        <ClearingLot clock={clock} />
        <NewBuilding clock={clock} isPressed={isPressed}>
          <Warehouse3D buildClock={clock} />
        </NewBuilding>
      </group>
      {around.map(({ item, index }) => (
        <group key={index} position={[index * spacing, GROUND_Y, 0]}>
          <OfficeBuilding3D expansionLevel={item.level ?? 0} projectId={item.id} createPlot={item.level === null} />
        </group>
      ))}
    </StreetScenery>
  );
}

/** 新しいプロジェクトの倉庫が、街の空き地に建つ場面 */
export function ProjectBuildScene(props: Props) {
  return (
    <Canvas
      className="!absolute inset-0 h-full w-full"
      dpr={[1, 1.5]}
      camera={{ position: [0, 2.2, 8], fov: CAM_FOV, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ background: "transparent" }}
    >
      <BuildStreet {...props} />
    </Canvas>
  );
}
