"use client";

import type { AvatarLook } from "@/lib/project-office/types";
import { resolveHairStyleId } from "@/lib/project-office/avatarLooks";

type Mat = { color: string; roughness: number; metalness: number };

/**
 * 参考チャート「男性16種／女性16種」の髪型をプリミティブで再現。
 * 頭の中心は y≈1.28。
 */
export function HairMesh({ look, color }: { look: AvatarLook; color: string }) {
  // つなぎ目のスペキュラ帯を抑えるため、ややマット寄り
  const mat: Mat = { color, roughness: 0.82, metalness: 0.02 };
  const id = resolveHairStyleId(look.hair);

  switch (id) {
    case "m_messy":
      return <MaleMessy mat={mat} />;
    case "m_center_part":
      return <MaleCenterPart mat={mat} formal={false} />;
    case "m_bowl":
      return <MaleBowl mat={mat} soft={false} />;
    case "m_spiky":
      return <MaleSpiky mat={mat} />;
    case "m_wavy":
      return <MaleWavy mat={mat} />;
    case "m_curtain":
      return <MaleCurtain mat={mat} />;
    case "m_side_sweep":
      return <MaleSideSweep mat={mat} />;
    case "m_crop":
      return <MaleCrop mat={mat} />;
    case "m_buzz":
      return <MaleBuzz mat={mat} />;
    case "m_mushroom":
      return <MaleBowl mat={mat} soft />;
    case "m_formal_part":
      return <MaleCenterPart mat={mat} formal />;
    case "m_split_fringe":
      return <MaleSplitFringe mat={mat} />;
    case "m_curly":
      return <MaleCurly mat={mat} tight />;
    case "m_textured":
      return <MaleTextured mat={mat} />;
    case "m_fauxhawk":
      return <MaleFauxhawk mat={mat} />;
    case "m_schoolboy":
      return <MaleSchoolboy mat={mat} />;
    case "f_long_bangs":
      return <FemaleLong mat={mat} bangs="blunt" waves={false} />;
    case "f_shoulder_bob":
      return <FemaleBob mat={mat} length="shoulder" bangs="side" waves={false} />;
    case "f_blunt_bob":
      return <FemaleBob mat={mat} length="chin" bangs="blunt" waves={false} />;
    case "f_long_waves":
      return <FemaleLong mat={mat} bangs="none" waves />;
    case "f_ponytail":
      return <FemalePonytail mat={mat} />;
    case "f_pigtails":
      return <FemalePigtails mat={mat} />;
    case "f_aline_bob":
      return <FemaleAlineBob mat={mat} />;
    case "f_side_braid":
      return <FemaleSideBraid mat={mat} />;
    case "f_high_bun":
      return <FemaleHighBun mat={mat} messy={false} />;
    case "f_braided_updo":
      return <FemaleHighBun mat={mat} messy />;
    case "f_wavy_bob":
      return <FemaleBob mat={mat} length="chin" bangs="blunt" waves />;
    case "f_long_center":
      return <FemaleLong mat={mat} bangs="none" waves={false} />;
    case "f_half_bun":
      return <FemaleHalfBun mat={mat} />;
    case "f_long_blunt":
      return <FemaleLong mat={mat} bangs="heavy" waves={false} />;
    case "f_layered":
      return <FemaleLong mat={mat} bangs="side" waves />;
    case "f_inward_curl":
      return <FemaleBob mat={mat} length="shoulder" bangs="blunt" waves inward />;
    default:
      return <MaleMessy mat={mat} />;
  }
}

function HairMat({ mat }: { mat: Mat }) {
  return (
    <meshStandardMaterial
      {...mat}
      flatShading={false}
      // 境界のハイライト割れを抑える
      envMapIntensity={0.35}
    />
  );
}

/** 頭頂キャップ：主球＋裾ブレンドで繋ぎ目を消す */
function Cap({
  mat,
  y = 1.38,
  r = 0.285,
  z = -0.08,
  scale = [1.06, 0.92, 1.02] as [number, number, number],
}: {
  mat: Mat;
  y?: number;
  r?: number;
  z?: number;
  scale?: [number, number, number];
}) {
  return (
    <group>
      <mesh position={[0, y, z]} scale={scale} castShadow>
        <sphereGeometry args={[r, 32, 32]} />
        <HairMat mat={mat} />
      </mesh>
      {/* 後頭部・側頭部へのなだらかな裾 */}
      <mesh position={[0, y - 0.12, z - 0.02]} scale={[1.12, 0.55, 1.05]} castShadow>
        <sphereGeometry args={[r * 0.92, 24, 24]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.14, y - 0.08, z + 0.02]} scale={[0.85, 0.7, 0.85]} castShadow>
        <sphereGeometry args={[r * 0.55, 18, 18]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.14, y - 0.08, z + 0.02]} scale={[0.85, 0.7, 0.85]} castShadow>
        <sphereGeometry args={[r * 0.55, 18, 18]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

/** ぱっつん前髪：キャップと重ねて生え際を溶かす */
function BluntBangs({ mat, y = 1.26, z = 0.14 }: { mat: Mat; y?: number; z?: number }) {
  return (
    <group>
      <mesh position={[0, y + 0.04, z - 0.04]} scale={[1.2, 0.4, 0.5]} castShadow>
        <sphereGeometry args={[0.15, 20, 20]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, y, z]} scale={[1.18, 0.34, 0.45]} castShadow>
        <sphereGeometry args={[0.155, 20, 20]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.1, y - 0.01, z + 0.01]} scale={[0.7, 0.4, 0.5]} castShadow>
        <sphereGeometry args={[0.1, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.1, y - 0.01, z + 0.01]} scale={[0.7, 0.4, 0.5]} castShadow>
        <sphereGeometry args={[0.1, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

/** センターパート：分け目を細い溝ではなく、左右が根元でつながる柔らかい別れ */
function CenterBangs({
  mat,
  long = false,
}: {
  mat: Mat;
  long?: boolean;
}) {
  const drop = long ? 0.03 : 0;
  const len = long ? 0.12 : 0.09;
  return (
    <group>
      {/* 分け目の根元を橋渡し（硬い隙間を作らない） */}
      <mesh position={[0, 1.35, 0.08]} scale={[0.6, 0.38, 0.55]} castShadow>
        <sphereGeometry args={[0.1, 18, 18]} />
        <HairMat mat={mat} />
      </mesh>
      {/* 左房 — 頬まで落ちすぎない */}
      <mesh position={[-0.05, 1.33 - drop * 0.2, 0.13]} rotation={[0.12, 0.22, 0.06]} castShadow>
        <capsuleGeometry args={[0.055, len * 0.55, 8, 12]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.1, 1.3 - drop, 0.15]} rotation={[0.18, 0.32, 0.1]} castShadow>
        <capsuleGeometry args={[0.05, len, 8, 12]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.13, 1.27 - drop, 0.1]} rotation={[0.12, 0.4, 0.04]} castShadow>
        <capsuleGeometry args={[0.042, len * 0.75, 8, 12]} />
        <HairMat mat={mat} />
      </mesh>
      {/* 右房 */}
      <mesh position={[0.05, 1.33 - drop * 0.2, 0.13]} rotation={[0.12, -0.22, -0.06]} castShadow>
        <capsuleGeometry args={[0.055, len * 0.55, 8, 12]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.1, 1.3 - drop, 0.15]} rotation={[0.18, -0.32, -0.1]} castShadow>
        <capsuleGeometry args={[0.05, len, 8, 12]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.13, 1.27 - drop, 0.1]} rotation={[0.12, -0.4, -0.04]} castShadow>
        <capsuleGeometry args={[0.042, len * 0.75, 8, 12]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function SideLocks({
  mat,
  len = 0.22,
  y = 1.1,
}: {
  mat: Mat;
  len?: number;
  y?: number;
}) {
  return (
    <group>
      {/* 根元ブレンド → 本体の2段構成 */}
      <mesh position={[-0.18, y + len * 0.35, 0.02]} castShadow>
        <sphereGeometry args={[0.07, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.18, y + len * 0.35, 0.02]} castShadow>
        <sphereGeometry args={[0.07, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.2, y, 0.02]} castShadow>
        <capsuleGeometry args={[0.058, len, 8, 12]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.2, y, 0.02]} castShadow>
        <capsuleGeometry args={[0.058, len, 8, 12]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function BackFall({
  mat,
  len = 0.35,
  y = 0.95,
  wide = 0.12,
}: {
  mat: Mat;
  len?: number;
  y?: number;
  wide?: number;
}) {
  return (
    <group>
      {/* 後頭部との接続リング */}
      <mesh position={[0, y + len * 0.4, -0.1]} scale={[1.15, 0.45, 0.9]} castShadow>
        <sphereGeometry args={[0.16, 18, 18]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.12, y + len * 0.15, -0.06]} castShadow>
        <sphereGeometry args={[wide * 0.85, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.12, y + len * 0.15, -0.06]} castShadow>
        <sphereGeometry args={[wide * 0.85, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.14, y, -0.08]} castShadow>
        <capsuleGeometry args={[wide, len, 8, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.14, y, -0.08]} castShadow>
        <capsuleGeometry args={[wide, len, 8, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, y - 0.03, -0.13]} castShadow>
        <capsuleGeometry args={[wide + 0.015, len * 0.92, 8, 14]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

/* ——— Male ——— */

function MaleMessy({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} />
      {[
        [-0.1, 1.36, 0.18, 0.3],
        [-0.02, 1.4, 0.2, -0.1],
        [0.08, 1.38, 0.19, -0.25],
        [0.14, 1.34, 0.14, -0.4],
        [-0.14, 1.34, 0.12, 0.45],
        [0.04, 1.42, 0.08, 0.1],
        [-0.06, 1.42, 0.06, -0.15],
      ].map(([x, y, z, rz], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0.55, 0, rz]} castShadow>
          <capsuleGeometry args={[0.04, 0.12, 5, 8]} />
          <HairMat mat={mat} />
        </mesh>
      ))}
      <SideLocks mat={mat} len={0.1} y={1.2} />
      <mesh position={[0, 1.2, -0.14]} castShadow>
        <sphereGeometry args={[0.14, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function MaleCenterPart({ mat, formal }: { mat: Mat; formal: boolean }) {
  return (
    <group>
      <Cap mat={mat} scale={formal ? [1.08, 0.94, 1.04] : [1.06, 0.92, 1.02]} />
      <CenterBangs mat={mat} long={formal} />
      {/* 側髪は頬に食い込ませず、キャップ裾と重ねる */}
      <mesh position={[-0.17, 1.26, -0.02]} castShadow>
        <sphereGeometry args={[formal ? 0.095 : 0.08, 16, 16]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.17, 1.26, -0.02]} castShadow>
        <sphereGeometry args={[formal ? 0.095 : 0.08, 16, 16]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, 1.22, -0.14]} castShadow>
        <sphereGeometry args={[0.13, 16, 16]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function MaleBowl({ mat, soft }: { mat: Mat; soft: boolean }) {
  return (
    <group>
      <Cap mat={mat} />
      <BluntBangs mat={mat} y={1.25} z={0.15} />
      <SideLocks mat={mat} len={soft ? 0.14 : 0.1} y={1.16} />
      <mesh position={[0, 1.16, -0.14]} scale={[1.1, 0.7, 0.9]} castShadow>
        <sphereGeometry args={[0.14, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function MaleSpiky({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} scale={[1.02, 0.88, 1]} />
      {[
        [-0.12, 1.5, 0.06, -0.35],
        [-0.04, 1.58, 0.08, -0.1],
        [0.05, 1.6, 0.08, 0.1],
        [0.13, 1.5, 0.05, 0.35],
        [0, 1.56, -0.04, 0],
        [-0.08, 1.52, -0.08, -0.2],
        [0.08, 1.52, -0.08, 0.2],
        [-0.16, 1.44, 0.02, -0.5],
        [0.16, 1.44, 0.02, 0.5],
      ].map(([x, y, z, rz], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0.4, 0, rz]} castShadow>
          <coneGeometry args={[0.048, 0.28, 7]} />
          <HairMat mat={mat} />
        </mesh>
      ))}
    </group>
  );
}

function MaleWavy({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} />
      {[
        [-0.16, 1.38, 0.08],
        [0.16, 1.38, 0.08],
        [-0.08, 1.44, 0.02],
        [0.08, 1.44, 0.02],
        [-0.2, 1.24, 0.06],
        [0.2, 1.24, 0.06],
        [0, 1.42, -0.1],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <sphereGeometry args={[0.08 + (i % 3) * 0.01, 12, 12]} />
          <HairMat mat={mat} />
        </mesh>
      ))}
      <mesh position={[0, 1.28, 0.14]} scale={[1.1, 0.35, 0.4]} castShadow>
        <sphereGeometry args={[0.14, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function MaleCurtain({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} />
      <CenterBangs mat={mat} long />
      <mesh position={[-0.16, 1.12, 0.08]} rotation={[0.3, 0.4, 0]} castShadow>
        <capsuleGeometry args={[0.05, 0.2, 6, 10]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.16, 1.12, 0.08]} rotation={[0.3, -0.4, 0]} castShadow>
        <capsuleGeometry args={[0.05, 0.2, 6, 10]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, 1.16, -0.14]} castShadow>
        <sphereGeometry args={[0.13, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function MaleSideSweep({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} />
      <mesh position={[0.06, 1.3, 0.16]} rotation={[0.4, -0.5, -0.3]} castShadow>
        <capsuleGeometry args={[0.06, 0.18, 6, 10]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.05, 1.32, 0.14]} rotation={[0.35, -0.2, 0.1]} castShadow>
        <capsuleGeometry args={[0.05, 0.12, 6, 10]} />
        <HairMat mat={mat} />
      </mesh>
      <SideLocks mat={mat} len={0.12} y={1.16} />
      <mesh position={[0, 1.16, -0.14]} castShadow>
        <sphereGeometry args={[0.12, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function MaleCrop({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} scale={[1.05, 0.92, 1.05]} />
      {[
        [-0.06, 1.38, 0.08],
        [0, 1.4, 0.06],
        [0.06, 1.38, 0.08],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0.5, 0, (i - 1) * 0.2]} castShadow>
          <coneGeometry args={[0.035, 0.12, 6]} />
          <HairMat mat={mat} />
        </mesh>
      ))}
      <mesh position={[0, 1.22, -0.1]} scale={[1, 0.6, 0.8]} castShadow>
        <sphereGeometry args={[0.14, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function MaleBuzz({ mat }: { mat: Mat }) {
  return (
    <group>
      {/* 薄いシェル：頭に沿うベリーショート */}
      <mesh position={[0, 1.34, -0.03]} scale={[1.04, 0.96, 1.04]} castShadow>
        <sphereGeometry args={[0.268, 24, 24]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, 1.3, 0.1]} scale={[1.05, 0.18, 0.28]} castShadow>
        <sphereGeometry args={[0.12, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function MaleSplitFringe({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} />
      <mesh position={[-0.08, 1.28, 0.16]} rotation={[0.35, 0.15, 0.1]} castShadow>
        <capsuleGeometry args={[0.045, 0.1, 5, 8]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.08, 1.28, 0.16]} rotation={[0.35, -0.15, -0.1]} castShadow>
        <capsuleGeometry args={[0.045, 0.1, 5, 8]} />
        <HairMat mat={mat} />
      </mesh>
      <SideLocks mat={mat} len={0.1} y={1.16} />
    </group>
  );
}

function MaleCurly({ mat, tight }: { mat: Mat; tight: boolean }) {
  const pts = [
    [-0.16, 1.4, 0.08],
    [0, 1.48, 0.04],
    [0.16, 1.4, 0.08],
    [-0.22, 1.26, 0.1],
    [0.22, 1.26, 0.1],
    [-0.12, 1.46, -0.08],
    [0.12, 1.46, -0.08],
    [-0.2, 1.34, -0.1],
    [0.2, 1.34, -0.1],
    [0, 1.3, 0.18],
    [-0.08, 1.5, 0.1],
    [0.08, 1.5, 0.1],
  ];
  return (
    <group>
      <Cap mat={mat} />
      {pts.map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <sphereGeometry args={[tight ? 0.075 : 0.09, 12, 12]} />
          <HairMat mat={mat} />
        </mesh>
      ))}
    </group>
  );
}

function MaleTextured({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} />
      {[
        [-0.1, 1.3, 0.17, 0.25],
        [0, 1.32, 0.18, 0],
        [0.1, 1.3, 0.17, -0.25],
      ].map(([x, y, z, rz], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0.6, 0, rz]} castShadow>
          <coneGeometry args={[0.04, 0.14, 6]} />
          <HairMat mat={mat} />
        </mesh>
      ))}
      <SideLocks mat={mat} len={0.1} y={1.16} />
    </group>
  );
}

function MaleFauxhawk({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} scale={[1.05, 0.95, 1.05]} />
      {[
        [0, 1.42, 0.02, 0],
        [0, 1.4, 0.1, 0.15],
        [0, 1.36, -0.06, -0.1],
        [-0.04, 1.38, 0.04, -0.2],
        [0.04, 1.38, 0.04, 0.2],
      ].map(([x, y, z, rz], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0.45, 0, rz]} castShadow>
          <coneGeometry args={[0.04, 0.2, 6]} />
          <HairMat mat={mat} />
        </mesh>
      ))}
    </group>
  );
}

function MaleSchoolboy({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} scale={[1.1, 0.88, 1.06]} />
      <mesh position={[0, 1.26, 0.15]} scale={[1.2, 0.28, 0.4]} castShadow>
        <sphereGeometry args={[0.15, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.04, 1.24, 0.18]} castShadow>
        <sphereGeometry args={[0.04, 8, 8]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.04, 1.24, 0.18]} castShadow>
        <sphereGeometry args={[0.04, 8, 8]} />
        <HairMat mat={mat} />
      </mesh>
      <SideLocks mat={mat} len={0.08} y={1.18} />
    </group>
  );
}

/* ——— Female ——— */

function FemaleLong({
  mat,
  bangs,
  waves,
}: {
  mat: Mat;
  bangs: "none" | "blunt" | "heavy" | "side";
  waves: boolean;
}) {
  return (
    <group>
      <Cap mat={mat} />
      {bangs === "blunt" || bangs === "heavy" ? (
        <BluntBangs mat={mat} y={bangs === "heavy" ? 1.24 : 1.26} z={0.16} />
      ) : null}
      {bangs === "side" ? (
        <mesh position={[0.05, 1.28, 0.16]} rotation={[0.35, -0.45, -0.2]} castShadow>
          <capsuleGeometry args={[0.055, 0.16, 6, 10]} />
          <HairMat mat={mat} />
        </mesh>
      ) : null}
      {bangs === "none" ? <CenterBangs mat={mat} /> : null}
      <BackFall mat={mat} len={waves ? 0.42 : 0.45} y={0.88} wide={waves ? 0.1 : 0.11} />
      {waves
        ? [0.7, 0.55, 0.4].map((yy, i) => (
            <group key={i}>
              <mesh position={[-0.18 - i * 0.01, yy, -0.02]} castShadow>
                <sphereGeometry args={[0.07, 10, 10]} />
                <HairMat mat={mat} />
              </mesh>
              <mesh position={[0.18 + i * 0.01, yy, -0.02]} castShadow>
                <sphereGeometry args={[0.07, 10, 10]} />
                <HairMat mat={mat} />
              </mesh>
            </group>
          ))
        : null}
      <SideLocks mat={mat} len={0.35} y={0.95} />
    </group>
  );
}

function FemaleBob({
  mat,
  length,
  bangs,
  waves,
  inward = false,
}: {
  mat: Mat;
  length: "chin" | "shoulder";
  bangs: "blunt" | "side";
  waves: boolean;
  inward?: boolean;
}) {
  const yEnd = length === "chin" ? 1.05 : 0.92;
  return (
    <group>
      <Cap mat={mat} />
      {bangs === "blunt" ? <BluntBangs mat={mat} /> : null}
      {bangs === "side" ? (
        <mesh position={[0.06, 1.28, 0.16]} rotation={[0.3, -0.5, -0.2]} castShadow>
          <capsuleGeometry args={[0.05, 0.14, 6, 10]} />
          <HairMat mat={mat} />
        </mesh>
      ) : null}
      <mesh position={[-0.2, yEnd + 0.08, 0]} castShadow>
        <sphereGeometry args={[0.11, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.2, yEnd + 0.08, 0]} castShadow>
        <sphereGeometry args={[0.11, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, yEnd, -0.12]} castShadow>
        <sphereGeometry args={[0.14, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
      {waves || inward
        ? (
            <group>
              <mesh position={[-0.18, yEnd - 0.02, 0.06]} castShadow>
                <sphereGeometry args={[0.08, 10, 10]} />
                <HairMat mat={mat} />
              </mesh>
              <mesh position={[0.18, yEnd - 0.02, 0.06]} castShadow>
                <sphereGeometry args={[0.08, 10, 10]} />
                <HairMat mat={mat} />
              </mesh>
            </group>
          )
        : null}
    </group>
  );
}

function FemaleAlineBob({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} />
      <mesh position={[0.08, 1.28, 0.15]} rotation={[0.25, -0.4, -0.15]} castShadow>
        <capsuleGeometry args={[0.05, 0.12, 6, 10]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.22, 1.12, -0.02]} castShadow>
        <sphereGeometry args={[0.1, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.2, 1.08, 0.02]} castShadow>
        <sphereGeometry args={[0.09, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, 1.05, -0.14]} castShadow>
        <sphereGeometry args={[0.13, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function FemalePonytail({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} />
      <BluntBangs mat={mat} />
      <SideLocks mat={mat} len={0.18} y={1.08} />
      {/* 結び目〜毛束を重ねて段差を消す */}
      <mesh position={[0, 1.48, -0.06]} castShadow>
        <sphereGeometry args={[0.08, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, 1.52, -0.08]} castShadow>
        <sphereGeometry args={[0.09, 16, 16]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, 1.35, -0.14]} rotation={[0.4, 0, 0]} castShadow>
        <capsuleGeometry args={[0.075, 0.12, 8, 12]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, 1.2, -0.2]} rotation={[0.55, 0, 0]} castShadow>
        <capsuleGeometry args={[0.085, 0.42, 8, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, 0.88, -0.28]} castShadow>
        <sphereGeometry args={[0.1, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function FemalePigtails({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} />
      <BluntBangs mat={mat} />
      <mesh position={[-0.2, 1.12, -0.04]} castShadow>
        <sphereGeometry args={[0.06, 10, 10]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.2, 1.12, -0.04]} castShadow>
        <sphereGeometry args={[0.06, 10, 10]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.22, 0.9, -0.02]} castShadow>
        <capsuleGeometry args={[0.07, 0.28, 6, 10]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.22, 0.9, -0.02]} castShadow>
        <capsuleGeometry args={[0.07, 0.28, 6, 10]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.22, 0.72, 0]} castShadow>
        <sphereGeometry args={[0.075, 10, 10]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.22, 0.72, 0]} castShadow>
        <sphereGeometry args={[0.075, 10, 10]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function FemaleSideBraid({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} />
      <BluntBangs mat={mat} />
      <SideLocks mat={mat} len={0.15} y={1.12} />
      {[
        [0.16, 1.15, -0.02],
        [0.18, 1.0, 0.02],
        [0.2, 0.85, 0.04],
        [0.18, 0.7, 0.02],
        [0.16, 0.58, 0],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <sphereGeometry args={[0.07 - i * 0.004, 10, 10]} />
          <HairMat mat={mat} />
        </mesh>
      ))}
      <mesh position={[-0.16, 1.05, -0.08]} castShadow>
        <capsuleGeometry args={[0.08, 0.2, 6, 10]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function FemaleHighBun({ mat, messy }: { mat: Mat; messy: boolean }) {
  return (
    <group>
      <Cap mat={mat} />
      <BluntBangs mat={mat} />
      <SideLocks mat={mat} len={messy ? 0.22 : 0.18} y={1.05} />
      {/* 結び目とキャップの橋渡し */}
      <mesh position={[0, 1.48, -0.05]} castShadow>
        <sphereGeometry args={[0.09, 16, 16]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, 1.55, -0.04]} castShadow>
        <sphereGeometry args={[messy ? 0.13 : 0.11, 20, 20]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, 1.46, -0.04]} castShadow>
        <torusGeometry args={[0.08, 0.028, 10, 20]} />
        <HairMat mat={mat} />
      </mesh>
      {messy
        ? (
            <>
              <mesh position={[-0.08, 1.58, 0.04]} castShadow>
                <sphereGeometry args={[0.055, 12, 12]} />
                <HairMat mat={mat} />
              </mesh>
              <mesh position={[0.08, 1.58, 0.02]} castShadow>
                <sphereGeometry args={[0.055, 12, 12]} />
                <HairMat mat={mat} />
              </mesh>
            </>
          )
        : null}
    </group>
  );
}

function FemaleHalfBun({ mat }: { mat: Mat }) {
  return (
    <group>
      <Cap mat={mat} />
      <BluntBangs mat={mat} />
      <BackFall mat={mat} len={0.4} y={0.9} />
      <SideLocks mat={mat} len={0.3} y={0.98} />
      <mesh position={[0, 1.52, -0.06]} castShadow>
        <sphereGeometry args={[0.08, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, 1.46, -0.06]} castShadow>
        <torusGeometry args={[0.06, 0.016, 8, 14]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}
