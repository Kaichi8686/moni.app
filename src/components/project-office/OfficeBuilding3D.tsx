"use client";

/**
 * プロジェクトの建物（外観）。レベルに合わせて、倉庫 → ブラウンストーン → れんがのロフト →
 * アールデコのオフィス → ガラスの摩天楼と、ニューヨーク風に育つ。正面は +z（通り側）、底は y=0。横幅は通りの区画（約2.5）に収める。
 */
import { useMemo } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import { Warehouse3D } from "@/components/project-office/Warehouse3D";
import {
  NycBuilding,
  type NycPalette,
} from "@/components/project-office/NycBuildings3D";
import {
  Ball,
  Block,
  Cyl,
  type V3,
} from "@/components/project-office/ToyPrimitives";
import { projectHashIndex } from "@/lib/projects/projectCardVisual";

/** れんがの色と、看板・ひさしの色（プロジェクトごとに決まる） */
const NYC_PALETTES: NycPalette[] = [
  { brick: "#b5553c", accent: "#2f7d5b" },
  { brick: "#a7493a", accent: "#c24a22" },
  { brick: "#9c5b45", accent: "#3e6fa8" },
  { brick: "#b8664a", accent: "#8a3ffc" },
  { brick: "#8f4b3c", accent: "#d9a441" },
  { brick: "#a95f3f", accent: "#2f6f7d" },
];

const WOOD = "#c8925a";
const WOOD_DARK = "#8f6138";

type Props = {
  expansionLevel: number;
  projectId?: string;
  /** 新規作成用の空き地 */
  createPlot?: boolean;
  /** 倉庫のドアを開けておくか（省くと閉じたまま） */
  isDoorOpen?: () => boolean;
  onPointerDown?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerUp?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerLeave?: () => void;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
};

export function OfficeBuilding3D({
  expansionLevel,
  projectId = "default",
  createPlot = false,
  isDoorOpen,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onClick,
}: Props) {
  const palette = useMemo(() => {
    const idx = projectHashIndex(projectId, NYC_PALETTES.length);
    return NYC_PALETTES[idx] ?? NYC_PALETTES[0]!;
  }, [projectId]);

  const handlers = { onPointerDown, onPointerUp, onPointerLeave, onClick };

  return (
    <group {...handlers}>
      {createPlot ? (
        <EmptyLot />
      ) : expansionLevel <= 0 ? (
        <Warehouse3D isDoorOpen={isDoorOpen} />
      ) : (
        <NycBuilding level={Math.min(expansionLevel, 4)} palette={palette} />
      )}
    </group>
  );
}

function Bush({
  p,
  r = 0.16,
  c = "#64a846",
}: {
  p: V3;
  r?: number;
  c?: string;
}) {
  return (
    <group position={p}>
      <Ball p={[0, r * 0.8, 0]} r={r} c={c} />
      <Ball p={[r * 0.8, r * 0.6, 0.02]} r={r * 0.7} c={c} />
      <Ball p={[-r * 0.8, r * 0.6, 0.02]} r={r * 0.7} c={c} />
    </group>
  );
}

function Cone({ p }: { p: V3 }) {
  return (
    <group position={p}>
      <Block p={[0, 0.015, 0]} s={[0.16, 0.03, 0.16]} c="#f07a2a" r={0.01} />
      <mesh position={[0, 0.14, 0]} castShadow>
        <coneGeometry args={[0.06, 0.24, 14]} />
        <meshStandardMaterial color="#f07a2a" />
      </mesh>
      <Cyl p={[0, 0.14, 0]} r={0.045} rTop={0.035} h={0.04} c="#ffffff" />
    </group>
  );
}

/** 新規作成の空き地：杭とロープで区切った区画と、＋の立て看板 */
function EmptyLot() {
  const stakes: V3[] = [
    [-1.05, 0, -0.7],
    [1.05, 0, -0.7],
    [1.05, 0, 0.75],
    [-1.05, 0, 0.75],
  ];
  return (
    <group>
      <mesh
        position={[0, 0.012, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <planeGeometry args={[2.1, 1.45]} />
        <meshStandardMaterial color="#b9a27c" roughness={1} />
      </mesh>
      {stakes.map((s, i) => {
        const n = stakes[(i + 1) % stakes.length]!;
        const len = Math.hypot(n[0] - s[0], n[2] - s[2]);
        return (
          <group key={i}>
            <Cyl p={[s[0], 0.15, s[2]]} r={0.03} h={0.3} c={WOOD} />
            <group
              position={[(s[0] + n[0]) / 2, 0.24, (s[2] + n[2]) / 2]}
              rotation={[0, Math.atan2(n[0] - s[0], n[2] - s[2]), 0]}
            >
              <Cyl
                p={[0, 0, 0]}
                r={0.012}
                h={len}
                c="#f3e6d4"
                rot={[Math.PI / 2, 0, 0]}
              />
            </group>
          </group>
        );
      })}
      <group position={[0, 0, 0.2]}>
        <Cyl p={[0, 0.45, 0]} r={0.04} h={0.9} c={WOOD_DARK} />
        <Block p={[0, 0.95, 0.03]} s={[0.78, 0.56, 0.07]} c={WOOD} r={0.05} />
        <Block
          p={[0, 0.95, 0.07]}
          s={[0.66, 0.44, 0.02]}
          c="#fff6e3"
          r={0.02}
        />
        <Block p={[0, 0.95, 0.09]} s={[0.3, 0.08, 0.02]} c="#8A3FFC" r={0.02} />
        <Block p={[0, 0.95, 0.09]} s={[0.08, 0.3, 0.02]} c="#8A3FFC" r={0.02} />
      </group>
      <Ball p={[-0.6, 0.06, 0.3]} r={0.09} c="#9a9183" s={[1.2, 0.6, 1]} />
      <Bush p={[0.65, 0, -0.3]} r={0.12} c="#7cc25e" />
      <Cone p={[-0.85, 0, 0.62]} />
      <Cone p={[0.85, 0, 0.62]} />
    </group>
  );
}
