"use client";

import type { AvatarLook } from "@/lib/project-office/types";
import { resolveHairStyleId } from "@/lib/project-office/avatarLooks";

type Mat = { color: string; roughness: number; metalness: number };

/**
 * 参考チャート「男性16種／女性16種」の髪型をプリミティブで再現。
 * 頭の中心は y≈1.28。
 */
function shadeHair(hex: string, amount: number): string {
  const raw = hex.replace("#", "");
  if (raw.length !== 6) return hex;
  const n = parseInt(raw, 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.max(0, Math.min(255, Math.round(c + (amount >= 0 ? 255 - c : c) * amount))),
  );
  return `#${ch.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

export function HairMesh({ look, color }: { look: AvatarLook; color: string }) {
  // 表層はやや艶、下層は暗め → 厚みの陰影が出る
  const mat: Mat = { color, roughness: 0.72, metalness: 0.04 };
  const matDeep: Mat = { color: shadeHair(color, -0.18), roughness: 0.88, metalness: 0.02 };
  const id = resolveHairStyleId(look.hair);
  const props = { mat, matDeep };

  switch (id) {
    case "m_messy":
      return <MaleMessy {...props} />;
    case "m_center_part":
      return <MaleCenterPart {...props} formal={false} />;
    case "m_bowl":
      return <MaleBowl {...props} soft={false} />;
    case "m_spiky":
      return <MaleSpiky {...props} />;
    case "m_wavy":
      return <MaleWavy {...props} />;
    case "m_curtain":
      return <MaleCurtain {...props} />;
    case "m_side_sweep":
      return <MaleSideSweep {...props} />;
    case "m_crop":
      return <MaleCrop {...props} />;
    case "m_buzz":
      return <MaleBuzz {...props} />;
    case "m_mushroom":
      return <MaleBowl {...props} soft />;
    case "m_formal_part":
      return <MaleCenterPart {...props} formal />;
    case "m_split_fringe":
      return <MaleSplitFringe {...props} />;
    case "m_curly":
      return <MaleCurly {...props} tight />;
    case "m_textured":
      return <MaleTextured {...props} />;
    case "m_fauxhawk":
      return <MaleFauxhawk {...props} />;
    case "m_schoolboy":
      return <MaleSchoolboy {...props} />;
    case "f_long_bangs":
      return <FemaleLong {...props} bangs="blunt" waves={false} />;
    case "f_shoulder_bob":
      return <FemaleBob {...props} length="shoulder" bangs="side" waves={false} />;
    case "f_blunt_bob":
      return <FemaleBob {...props} length="chin" bangs="blunt" waves={false} />;
    case "f_long_waves":
      return <FemaleLong {...props} bangs="none" waves />;
    case "f_ponytail":
      return <FemalePonytail {...props} />;
    case "f_pigtails":
      return <FemalePigtails {...props} />;
    case "f_aline_bob":
      return <FemaleAlineBob {...props} />;
    case "f_side_braid":
      return <FemaleSideBraid {...props} />;
    case "f_high_bun":
      return <FemaleHighBun {...props} messy={false} />;
    case "f_braided_updo":
      return <FemaleHighBun {...props} messy />;
    case "f_wavy_bob":
      return <FemaleBob {...props} length="chin" bangs="blunt" waves />;
    case "f_long_center":
      return <FemaleLong {...props} bangs="none" waves={false} />;
    case "f_half_bun":
      return <FemaleHalfBun {...props} />;
    case "f_long_blunt":
      return <FemaleLong {...props} bangs="heavy" waves={false} />;
    case "f_layered":
      return <FemaleLong {...props} bangs="side" waves />;
    case "f_inward_curl":
      return <FemaleBob {...props} length="shoulder" bangs="blunt" waves inward />;
    default:
      return <MaleMessy {...props} />;
  }
}

type HairMats = { mat: Mat; matDeep: Mat };

function HairMat({ mat }: { mat: Mat }) {
  return (
    <meshStandardMaterial
      {...mat}
      flatShading={false}
      envMapIntensity={0.45}
    />
  );
}

/** 頭頂キャップ：下層＋表層＋クラウンの畝で立体感 */
function Cap({
  mat,
  matDeep,
  y = 1.38,
  r = 0.285,
  z = -0.08,
  scale = [1.06, 0.92, 1.02] as [number, number, number],
}: HairMats & {
  y?: number;
  r?: number;
  z?: number;
  scale?: [number, number, number];
}) {
  return (
    <group>
      {/* 暗い下層シェル（厚みの影） */}
      <mesh position={[0, y - 0.02, z - 0.02]} scale={[1.02, 0.95, 1.04]} castShadow>
        <sphereGeometry args={[r * 1.02, 28, 28]} />
        <HairMat mat={matDeep} />
      </mesh>
      <mesh position={[0, y, z]} scale={scale} castShadow>
        <sphereGeometry args={[r, 32, 32]} />
        <HairMat mat={mat} />
      </mesh>
      {/* 頭頂の盛り上がり */}
      <mesh position={[0, y + 0.08, z - 0.02]} scale={[0.85, 0.55, 0.8]} castShadow>
        <sphereGeometry args={[r * 0.72, 20, 20]} />
        <HairMat mat={mat} />
      </mesh>
      {/* 後頭部・側頭部へのなだらかな裾 */}
      <mesh position={[0, y - 0.14, z - 0.04]} scale={[1.18, 0.58, 1.1]} castShadow>
        <sphereGeometry args={[r * 0.95, 24, 24]} />
        <HairMat mat={matDeep} />
      </mesh>
      <mesh position={[-0.15, y - 0.06, z]} scale={[0.9, 0.75, 0.95]} castShadow>
        <sphereGeometry args={[r * 0.58, 18, 18]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.15, y - 0.06, z]} scale={[0.9, 0.75, 0.95]} castShadow>
        <sphereGeometry args={[r * 0.58, 18, 18]} />
        <HairMat mat={mat} />
      </mesh>
      {/* チャート風の流れの畝 */}
      <mesh position={[-0.08, y + 0.02, z + 0.06]} rotation={[0.2, 0.3, 0.1]} scale={[0.45, 0.35, 0.7]} castShadow>
        <sphereGeometry args={[0.14, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.08, y + 0.02, z + 0.06]} rotation={[0.2, -0.3, -0.1]} scale={[0.45, 0.35, 0.7]} castShadow>
        <sphereGeometry args={[0.14, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

/** ぱっつん前髪：厚みのある層で立体的に */
function BluntBangs({
  mat,
  matDeep,
  y = 1.26,
  z = 0.14,
}: HairMats & { y?: number; z?: number }) {
  return (
    <group>
      <mesh position={[0, y + 0.05, z - 0.06]} scale={[1.22, 0.42, 0.55]} castShadow>
        <sphereGeometry args={[0.15, 20, 20]} />
        <HairMat mat={matDeep} />
      </mesh>
      <mesh position={[0, y + 0.02, z - 0.02]} scale={[1.2, 0.38, 0.52]} castShadow>
        <sphereGeometry args={[0.152, 20, 20]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, y, z + 0.02]} scale={[1.15, 0.32, 0.42]} castShadow>
        <sphereGeometry args={[0.15, 20, 20]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.1, y - 0.01, z + 0.02]} scale={[0.72, 0.42, 0.55]} castShadow>
        <sphereGeometry args={[0.1, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.1, y - 0.01, z + 0.02]} scale={[0.72, 0.42, 0.55]} castShadow>
        <sphereGeometry args={[0.1, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

/** センターパート：分け目を細い溝ではなく、左右が根元でつながる柔らかい別れ */
function CenterBangs({
  mat,
  matDeep,
  long = false,
}: HairMats & {
  long?: boolean;
}) {
  const drop = long ? 0.03 : 0;
  const len = long ? 0.12 : 0.09;
  return (
    <group>
      {/* 分け目の根元を橋渡し（硬い隙間を作らない） */}
      <mesh position={[0, 1.35, 0.06]} scale={[0.65, 0.4, 0.6]} castShadow>
        <sphereGeometry args={[0.1, 18, 18]} />
        <HairMat mat={matDeep} />
      </mesh>
      <mesh position={[0, 1.36, 0.1]} scale={[0.55, 0.35, 0.5]} castShadow>
        <sphereGeometry args={[0.095, 16, 16]} />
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
  matDeep,
  len = 0.22,
  y = 1.1,
}: HairMats & {
  len?: number;
  y?: number;
}) {
  return (
    <group>
      {/* 根元ブレンド → 前後層で厚み */}
      <mesh position={[-0.18, y + len * 0.35, -0.02]} castShadow>
        <sphereGeometry args={[0.075, 14, 14]} />
        <HairMat mat={matDeep} />
      </mesh>
      <mesh position={[0.18, y + len * 0.35, -0.02]} castShadow>
        <sphereGeometry args={[0.075, 14, 14]} />
        <HairMat mat={matDeep} />
      </mesh>
      <mesh position={[-0.2, y + len * 0.2, 0]} castShadow>
        <sphereGeometry args={[0.065, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.2, y + len * 0.2, 0]} castShadow>
        <sphereGeometry args={[0.065, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.22, y, -0.04]} castShadow>
        <capsuleGeometry args={[0.06, len, 8, 12]} />
        <HairMat mat={matDeep} />
      </mesh>
      <mesh position={[0.22, y, -0.04]} castShadow>
        <capsuleGeometry args={[0.06, len, 8, 12]} />
        <HairMat mat={matDeep} />
      </mesh>
      <mesh position={[-0.21, y - 0.01, 0.01]} castShadow>
        <capsuleGeometry args={[0.052, len * 0.92, 8, 12]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.21, y - 0.01, 0.01]} castShadow>
        <capsuleGeometry args={[0.052, len * 0.92, 8, 12]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function BackFall({
  mat,
  matDeep,
  len = 0.35,
  y = 0.95,
  wide = 0.12,
}: HairMats & {
  len?: number;
  y?: number;
  wide?: number;
}) {
  return (
    <group>
      {/* 後頭部との接続リング（厚み） */}
      <mesh position={[0, y + len * 0.42, -0.12]} scale={[1.2, 0.5, 1]} castShadow>
        <sphereGeometry args={[0.17, 18, 18]} />
        <HairMat mat={matDeep} />
      </mesh>
      <mesh position={[0, y + len * 0.38, -0.08]} scale={[1.1, 0.42, 0.85]} castShadow>
        <sphereGeometry args={[0.15, 18, 18]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.12, y + len * 0.18, -0.08]} castShadow>
        <sphereGeometry args={[wide * 0.9, 14, 14]} />
        <HairMat mat={matDeep} />
      </mesh>
      <mesh position={[0.12, y + len * 0.18, -0.08]} castShadow>
        <sphereGeometry args={[wide * 0.9, 14, 14]} />
        <HairMat mat={matDeep} />
      </mesh>
      <mesh position={[-0.14, y, -0.1]} castShadow>
        <capsuleGeometry args={[wide, len, 8, 14]} />
        <HairMat mat={matDeep} />
      </mesh>
      <mesh position={[0.14, y, -0.1]} castShadow>
        <capsuleGeometry args={[wide, len, 8, 14]} />
        <HairMat mat={matDeep} />
      </mesh>
      <mesh position={[-0.13, y - 0.02, -0.05]} castShadow>
        <capsuleGeometry args={[wide * 0.9, len * 0.95, 8, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.13, y - 0.02, -0.05]} castShadow>
        <capsuleGeometry args={[wide * 0.9, len * 0.95, 8, 14]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0, y - 0.04, -0.14]} castShadow>
        <capsuleGeometry args={[wide + 0.02, len * 0.92, 8, 14]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

/* ——— Male ——— */

function MaleMessy({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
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
      <SideLocks mat={mat} matDeep={matDeep} len={0.1} y={1.2} />
      <mesh position={[0, 1.2, -0.14]} castShadow>
        <sphereGeometry args={[0.14, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function MaleCenterPart({ mat, matDeep, formal }: HairMats & {formal: boolean}) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} scale={formal ? [1.08, 0.94, 1.04] : [1.06, 0.92, 1.02]} />
      <CenterBangs mat={mat} matDeep={matDeep} long={formal} />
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

function MaleBowl({ mat, matDeep, soft }: HairMats & {soft: boolean}) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
      <BluntBangs mat={mat} matDeep={matDeep} y={1.25} z={0.15} />
      <SideLocks mat={mat} matDeep={matDeep} len={soft ? 0.14 : 0.1} y={1.16} />
      <mesh position={[0, 1.16, -0.14]} scale={[1.1, 0.7, 0.9]} castShadow>
        <sphereGeometry args={[0.14, 14, 14]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function MaleSpiky({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} scale={[1.02, 0.88, 1]} />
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

function MaleWavy({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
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

function MaleCurtain({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
      <CenterBangs mat={mat} matDeep={matDeep} long />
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

function MaleSideSweep({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
      <mesh position={[0.06, 1.3, 0.16]} rotation={[0.4, -0.5, -0.3]} castShadow>
        <capsuleGeometry args={[0.06, 0.18, 6, 10]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[-0.05, 1.32, 0.14]} rotation={[0.35, -0.2, 0.1]} castShadow>
        <capsuleGeometry args={[0.05, 0.12, 6, 10]} />
        <HairMat mat={mat} />
      </mesh>
      <SideLocks mat={mat} matDeep={matDeep} len={0.12} y={1.16} />
      <mesh position={[0, 1.16, -0.14]} castShadow>
        <sphereGeometry args={[0.12, 12, 12]} />
        <HairMat mat={mat} />
      </mesh>
    </group>
  );
}

function MaleCrop({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} scale={[1.05, 0.92, 1.05]} />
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

function MaleBuzz({ mat, matDeep }: HairMats) {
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

function MaleSplitFringe({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
      <mesh position={[-0.08, 1.28, 0.16]} rotation={[0.35, 0.15, 0.1]} castShadow>
        <capsuleGeometry args={[0.045, 0.1, 5, 8]} />
        <HairMat mat={mat} />
      </mesh>
      <mesh position={[0.08, 1.28, 0.16]} rotation={[0.35, -0.15, -0.1]} castShadow>
        <capsuleGeometry args={[0.045, 0.1, 5, 8]} />
        <HairMat mat={mat} />
      </mesh>
      <SideLocks mat={mat} matDeep={matDeep} len={0.1} y={1.16} />
    </group>
  );
}

function MaleCurly({ mat, matDeep, tight }: HairMats & {tight: boolean}) {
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
      <Cap mat={mat} matDeep={matDeep} />
      {pts.map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <sphereGeometry args={[tight ? 0.075 : 0.09, 12, 12]} />
          <HairMat mat={mat} />
        </mesh>
      ))}
    </group>
  );
}

function MaleTextured({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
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
      <SideLocks mat={mat} matDeep={matDeep} len={0.1} y={1.16} />
    </group>
  );
}

function MaleFauxhawk({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} scale={[1.05, 0.95, 1.05]} />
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

function MaleSchoolboy({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} scale={[1.1, 0.88, 1.06]} />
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
      <SideLocks mat={mat} matDeep={matDeep} len={0.08} y={1.18} />
    </group>
  );
}

/* ——— Female ——— */

function FemaleLong({
  mat,
  matDeep,
  bangs,
  waves,
}: HairMats & {
  bangs: "none" | "blunt" | "heavy" | "side";
  waves: boolean;
}) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
      {bangs === "blunt" || bangs === "heavy" ? (
        <BluntBangs mat={mat} matDeep={matDeep} y={bangs === "heavy" ? 1.24 : 1.26} z={0.16} />
      ) : null}
      {bangs === "side" ? (
        <mesh position={[0.05, 1.28, 0.16]} rotation={[0.35, -0.45, -0.2]} castShadow>
          <capsuleGeometry args={[0.055, 0.16, 6, 10]} />
          <HairMat mat={mat} />
        </mesh>
      ) : null}
      {bangs === "none" ? <CenterBangs mat={mat} matDeep={matDeep} /> : null}
      <BackFall mat={mat} matDeep={matDeep} len={waves ? 0.42 : 0.45} y={0.88} wide={waves ? 0.1 : 0.11} />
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
      <SideLocks mat={mat} matDeep={matDeep} len={0.35} y={0.95} />
    </group>
  );
}

function FemaleBob({
  mat,
  matDeep,
  length,
  bangs,
  waves,
  inward = false,
}: HairMats & {
  length: "chin" | "shoulder";
  bangs: "blunt" | "side";
  waves: boolean;
  inward?: boolean;
}) {
  const yEnd = length === "chin" ? 1.05 : 0.92;
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
      {bangs === "blunt" ? <BluntBangs mat={mat} matDeep={matDeep} /> : null}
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

function FemaleAlineBob({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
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

function FemalePonytail({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
      <BluntBangs mat={mat} matDeep={matDeep} />
      <SideLocks mat={mat} matDeep={matDeep} len={0.18} y={1.08} />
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

function FemalePigtails({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
      <BluntBangs mat={mat} matDeep={matDeep} />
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

function FemaleSideBraid({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
      <BluntBangs mat={mat} matDeep={matDeep} />
      <SideLocks mat={mat} matDeep={matDeep} len={0.15} y={1.12} />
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

function FemaleHighBun({ mat, matDeep, messy }: HairMats & {messy: boolean}) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
      <BluntBangs mat={mat} matDeep={matDeep} />
      <SideLocks mat={mat} matDeep={matDeep} len={messy ? 0.22 : 0.18} y={1.05} />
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

function FemaleHalfBun({ mat, matDeep }: HairMats) {
  return (
    <group>
      <Cap mat={mat} matDeep={matDeep} />
      <BluntBangs mat={mat} matDeep={matDeep} />
      <BackFall mat={mat} matDeep={matDeep} len={0.4} y={0.9} />
      <SideLocks mat={mat} matDeep={matDeep} len={0.3} y={0.98} />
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
