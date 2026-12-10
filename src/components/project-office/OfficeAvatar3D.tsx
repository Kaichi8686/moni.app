"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector2, type Group } from "three";
import {
  clothesHex,
  hairHex,
  pantsHex,
  skinHex,
} from "@/lib/project-office/avatarLooks";
import type { AvatarLook } from "@/lib/project-office/types";

/**
 * 参考チャート「顔の形の例（全８種類）」準拠。
 * 額はほぼ共通、差は頬〜顎。1本の連続カーブ（つなぎ目なし）。
 */
const FACE_PROFILE_HEIGHT: Record<string, number> = {
  round: 0.52,
  oval: 0.6,
  square: 0.5,
  heart: 0.54,
  long: 0.7,
  triangle: 0.54,
  diamond: 0.56,
  plump: 0.52,
};

/** 超楕円ベース（n=2 で円、大きいほど角ばる） */
function superEllipseR(rx: number, y: number, n: number): number {
  return rx * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y), n)), 1 / n);
}

/** t: 0=顎 → 1=頭頂。全体を1式で描き、段差を出さない。 */
function faceRadiusAt(shape: string, t: number): number {
  const y = (t - 0.5) * 2; // -1..1
  // 下半分の正規化: 顎0 → 中央1
  const lower = Math.max(0, Math.min(1, (y + 1) / 1));

  switch (shape) {
    case "oval": {
      // 卵型: やや細長く、顎へゆるくすぼむ
      return superEllipseR(0.23, y, 2) * (0.94 + 0.08 * ((y + 1) / 2));
    }
    case "square": {
      // 四角顔: 側面まっすぐ・顎角・底が平たい
      return superEllipseR(0.275, y, 4.4);
    }
    case "heart": {
      // ハート型: 頬を長く残し、顎付近だけ曲線ですぼむ
      const base = superEllipseR(0.27, y, 2);
      if (y >= 0) return base;
      const s = Math.max(0, Math.min(1, (-y - 0.28) / 0.72));
      const smooth = s * s * (3 - 2 * s);
      return base * (1 - 0.36 * smooth);
    }
    case "long": {
      // 面長: 細く側面ほぼ直線（高さは HEIGHT）
      return superEllipseR(0.2, y, 2.5);
    }
    case "triangle": {
      // 三角顔: 頬から顎へなだらかに直線的（つなぎのキンクを避ける）
      const base = superEllipseR(0.268, y, 2.15);
      const blend = Math.max(0, Math.min(1, (-y + 0.15) / 1.15));
      const ease = blend * blend * (3 - 2 * blend);
      return base * (0.98 - 0.36 * ease);
    }
    case "diamond": {
      // ひし形: 頬骨が最大、こめかみと顎の両方へすぼむ
      const envelope = superEllipseR(0.255, y, 2.05);
      const cheekPeak = Math.exp(-Math.pow((y + 0.12) * 2.9, 2));
      let r = envelope * (0.74 + 0.42 * cheekPeak);
      if (y > 0.15) r *= 0.9;
      return r;
    }
    case "plump": {
      // ふっくら顔: 丸＋下頬の膨らみ（丸顔より顎周りが厚い）
      const round = superEllipseR(0.268, y, 2);
      const jowl = 0.06 * Math.exp(-Math.pow((y + 0.42) * 2.6, 2));
      return round + jowl;
    }
    case "round":
    default:
      // 丸顔: きれいな円
      return superEllipseR(0.255, y, 2);
  }
}

function buildFaceLathePoints(shape: string): Vector2[] {
  const height = FACE_PROFILE_HEIGHT[shape] ?? FACE_PROFILE_HEIGHT.round;
  const samples = 64;
  const points: Vector2[] = [];
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const r = Math.max(0.01, faceRadiusAt(shape, t));
    const y = (t - 0.5) * height;
    points.push(new Vector2(r, y));
  }
  return points;
}

function faceRadiusAtWorldY(shape: string, worldY: number): number {
  const height = FACE_PROFILE_HEIGHT[shape] ?? FACE_PROFILE_HEIGHT.round;
  const t = (worldY - 1.28) / height + 0.5;
  return faceRadiusAt(shape, Math.max(0, Math.min(1, t)));
}

type Props = {
  look: AvatarLook;
  position?: [number, number, number];
  facing?: "down" | "up" | "left" | "right";
  walking?: boolean;
  scale?: number;
};

/**
 * スタイリッシュな GeoGuessr 風アバター:
 * - 大きな頭＋読みやすい顔はそのまま
 * - 胴は細身、肩・襟・ベルトでシルエットを整える
 * - 髪・服・素材感をくっきり
 */
const FACING_YAW: Record<NonNullable<Props["facing"]>, number> = {
  down: 0,
  up: Math.PI,
  left: Math.PI / 2,
  right: -Math.PI / 2,
};

export function OfficeAvatar3D({
  look,
  position = [0, 0, 0],
  facing = "down",
  walking = false,
  scale = 1,
}: Props) {
  const group = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);

  const colors = useMemo(
    () => ({
      skin: skinHex(look),
      hair: hairHex(look),
      clothes: clothesHex(look),
      pants: pantsHex(look),
      clothesDark: shadeHex(clothesHex(look), -0.18),
      clothesLite: shadeHex(clothesHex(look), 0.12),
      pantsDark: shadeHex(pantsHex(look), -0.22),
    }),
    [look],
  );

  const isHoodie = look.clothes.includes("hoodie");
  const isSweater = look.clothes.includes("sweater");
  const isShirt = look.clothes.includes("shirt");

  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    if (walking) {
      const swing = Math.sin(t * 10) * 0.65;
      if (leftLeg.current) leftLeg.current.rotation.x = swing;
      if (rightLeg.current) rightLeg.current.rotation.x = -swing;
      if (leftArm.current) leftArm.current.rotation.x = -swing * 0.7;
      if (rightArm.current) rightArm.current.rotation.x = swing * 0.7;
      group.current.position.y = position[1] + Math.abs(Math.sin(t * 10)) * 0.045;
    } else {
      if (leftLeg.current) leftLeg.current.rotation.x = 0.04;
      if (rightLeg.current) rightLeg.current.rotation.x = -0.02;
      if (leftArm.current) leftArm.current.rotation.x = 0.05 + Math.sin(t * 1.4) * 0.03;
      if (rightArm.current) rightArm.current.rotation.x = 0.05 - Math.sin(t * 1.4) * 0.03;
      group.current.position.y = position[1] + Math.sin(t * 1.8) * 0.012;
    }
  });

  return (
    <group
      ref={group}
      position={position}
      rotation={[0, FACING_YAW[facing], 0]}
      scale={scale}
    >
      {/* legs — longer, tapered */}
      <group ref={leftLeg} position={[-0.11, 0.34, 0]}>
        <mesh position={[0, -0.12, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.16, 6, 12]} />
          <meshStandardMaterial color={colors.pants} roughness={0.78} />
        </mesh>
        <mesh position={[0, -0.02, 0.01]} castShadow>
          <torusGeometry args={[0.07, 0.016, 8, 16]} />
          <meshStandardMaterial color={colors.pantsDark} roughness={0.7} />
        </mesh>
        <Shoe />
      </group>
      <group ref={rightLeg} position={[0.11, 0.34, 0]}>
        <mesh position={[0, -0.12, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.16, 6, 12]} />
          <meshStandardMaterial color={colors.pants} roughness={0.78} />
        </mesh>
        <mesh position={[0, -0.02, 0.01]} castShadow>
          <torusGeometry args={[0.07, 0.016, 8, 16]} />
          <meshStandardMaterial color={colors.pantsDark} roughness={0.7} />
        </mesh>
        <Shoe />
      </group>

      {/* slim torso (ends cleanly above belt) */}
      <mesh position={[0, 0.68, 0]} castShadow>
        <capsuleGeometry args={[0.185, 0.22, 8, 16]} />
        <meshStandardMaterial color={colors.clothes} roughness={isSweater ? 0.9 : 0.72} />
      </mesh>
      {/* flat shirt hem */}
      <mesh position={[0, 0.54, 0]} castShadow>
        <cylinderGeometry args={[0.19, 0.195, 0.05, 20]} />
        <meshStandardMaterial color={colors.clothes} roughness={0.72} />
      </mesh>

      {/* belt — solid band between shirt and pants */}
      <mesh position={[0, 0.49, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 0.045, 22]} />
        <meshStandardMaterial color="#1a1613" roughness={0.48} metalness={0.22} />
      </mesh>
      <mesh position={[0, 0.49, 0.195]} castShadow>
        <boxGeometry args={[0.06, 0.038, 0.028]} />
        <meshStandardMaterial color="#d4af37" roughness={0.28} metalness={0.6} />
      </mesh>

      {/* pants waist under belt */}
      <mesh position={[0, 0.42, 0]} castShadow>
        <cylinderGeometry args={[0.175, 0.185, 0.08, 18]} />
        <meshStandardMaterial color={colors.pants} roughness={0.8} />
      </mesh>

      {/* collar / neckline */}
      {isHoodie ? (
        <mesh position={[0, 0.88, -0.02]} castShadow>
          <torusGeometry args={[0.14, 0.045, 10, 20]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.78} />
        </mesh>
      ) : isShirt ? (
        <group position={[0, 0.9, 0.05]}>
          <mesh position={[-0.04, 0, 0.02]} rotation={[0.15, 0, 0.4]} castShadow>
            <boxGeometry args={[0.065, 0.045, 0.016]} />
            <meshStandardMaterial color={colors.clothesLite} roughness={0.6} />
          </mesh>
          <mesh position={[0.04, 0, 0.02]} rotation={[0.15, 0, -0.4]} castShadow>
            <boxGeometry args={[0.065, 0.045, 0.016]} />
            <meshStandardMaterial color={colors.clothesLite} roughness={0.6} />
          </mesh>
        </group>
      ) : (
        <mesh position={[0, 0.9, 0.03]} castShadow>
          <torusGeometry args={[0.085, 0.018, 8, 18]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.7} />
        </mesh>
      )}

      {/* neck — sits above shirt, below head (no overlap) */}
      <mesh position={[0, 0.98, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.085, 0.12, 14]} />
        <meshStandardMaterial color={colors.skin} roughness={0.55} />
      </mesh>

      {/* sculpted shoulders */}
      <mesh position={[-0.19, 0.84, 0]} scale={[1.05, 0.85, 1]} castShadow>
        <sphereGeometry args={[0.11, 16, 16]} />
        <meshStandardMaterial color={colors.clothes} roughness={0.72} />
      </mesh>
      <mesh position={[0.19, 0.84, 0]} scale={[1.05, 0.85, 1]} castShadow>
        <sphereGeometry args={[0.11, 16, 16]} />
        <meshStandardMaterial color={colors.clothes} roughness={0.72} />
      </mesh>

      {/* arms — relaxed cool pose */}
      <group ref={leftArm} position={[-0.21, 0.82, 0]} rotation={[0.18, 0.15, -0.55]}>
        <mesh position={[0, -0.14, 0]} castShadow>
          <capsuleGeometry args={[0.055, 0.2, 6, 12]} />
          <meshStandardMaterial color={colors.clothes} roughness={0.72} />
        </mesh>
        <mesh position={[0, -0.02, 0]} castShadow>
          <torusGeometry args={[0.05, 0.01, 6, 14]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.7} />
        </mesh>
        <Hand side="left" skin={colors.skin} />
      </group>
      <group ref={rightArm} position={[0.21, 0.82, 0]} rotation={[0.18, -0.15, 0.55]}>
        <mesh position={[0, -0.14, 0]} castShadow>
          <capsuleGeometry args={[0.055, 0.2, 6, 12]} />
          <meshStandardMaterial color={colors.clothes} roughness={0.72} />
        </mesh>
        <mesh position={[0, -0.02, 0]} castShadow>
          <torusGeometry args={[0.05, 0.01, 6, 14]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.7} />
        </mesh>
        <Hand side="right" skin={colors.skin} />
      </group>

      <HeadMesh shape={look.faceShape} skin={colors.skin} />
      <HairMesh look={look} color={colors.hair} />
      <Face look={look} skin={colors.skin} />
    </group>
  );
}

/**
 * 参考写真どおりのなめらかな顔型。
 * 継ぎ目を出さないよう、大きく重ねた楕円球だけでシルエットを作る。
 */
function HeadMesh({ shape, skin }: { shape: string; skin: string }) {
  const matProps = { color: skin, roughness: 0.58, metalness: 0 };
  const blushProps = { color: "#f2a8b0", transparent: true, opacity: 0.3 };
  const points = useMemo(() => buildFaceLathePoints(shape), [shape]);
  const height = FACE_PROFILE_HEIGHT[shape] ?? FACE_PROFILE_HEIGHT.round;
  const cheekY = 1.28 - height * 0.06;
  const surfaceR = faceRadiusAtWorldY(shape, cheekY);
  const cheekX = surfaceR * 0.55;
  const cheekZ = surfaceR * 0.85;
  const cheekR = shape === "plump" ? 0.05 : 0.034;

  return (
    <group>
      {/* 1メッシュの回転体 — チャートのシルエットをそのまま再現 */}
      <mesh position={[0, 1.28, 0]} castShadow>
        <latheGeometry args={[points, 96]} />
        <meshStandardMaterial {...matProps} flatShading={false} />
      </mesh>

      <mesh position={[-cheekX, cheekY, cheekZ]}>
        <sphereGeometry args={[cheekR, 10, 10]} />
        <meshStandardMaterial {...blushProps} />
      </mesh>
      <mesh position={[cheekX, cheekY, cheekZ]}>
        <sphereGeometry args={[cheekR, 10, 10]} />
        <meshStandardMaterial {...blushProps} />
      </mesh>
    </group>
  );
}

function Shoe() {
  return (
    <group position={[0, -0.28, 0.03]}>
      <mesh castShadow>
        <boxGeometry args={[0.12, 0.07, 0.18]} />
        <meshStandardMaterial color="#15120f" roughness={0.55} metalness={0.08} />
      </mesh>
      <mesh position={[0, -0.02, 0.02]} castShadow>
        <boxGeometry args={[0.125, 0.025, 0.2]} />
        <meshStandardMaterial color="#3a3530" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.02, -0.04]} castShadow>
        <boxGeometry args={[0.1, 0.05, 0.08]} />
        <meshStandardMaterial color="#0f0d0b" roughness={0.5} />
      </mesh>
    </group>
  );
}

function HairMesh({ look, color }: { look: AvatarLook; color: string }) {
  const mat = { color, roughness: 0.72, metalness: 0.05 };

  if (look.hair === "spiky") {
    return (
      <group position={[0, 1.3, -0.02]}>
        <mesh position={[0, -0.04, -0.05]} castShadow>
          <sphereGeometry args={[0.27, 18, 18]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        {[
          [-0.12, 0.12, 0.06, -0.4],
          [-0.04, 0.22, 0.08, -0.12],
          [0.05, 0.24, 0.08, 0.12],
          [0.13, 0.14, 0.05, 0.4],
          [0, 0.2, -0.06, 0],
          [-0.08, 0.16, -0.08, -0.2],
          [0.08, 0.16, -0.08, 0.2],
        ].map(([x, y, z, rz], i) => (
          <mesh key={i} position={[x, y, z]} rotation={[0.35, 0, rz]} castShadow>
            <coneGeometry args={[0.048, 0.28, 7]} />
            <meshStandardMaterial {...mat} />
          </mesh>
        ))}
      </group>
    );
  }

  if (look.hair === "bun") {
    return (
      <group>
        <mesh position={[0, 1.3, -0.06]} castShadow>
          <sphereGeometry args={[0.28, 18, 18]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        <mesh position={[0, 1.2, 0.08]} scale={[1.05, 0.4, 0.65]} castShadow>
          <sphereGeometry args={[0.16, 14, 14]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        <mesh position={[0, 1.54, -0.04]} castShadow>
          <sphereGeometry args={[0.11, 16, 16]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        <mesh position={[0, 1.46, -0.04]} castShadow>
          <torusGeometry args={[0.085, 0.022, 8, 16]} />
          <meshStandardMaterial {...mat} />
        </mesh>
      </group>
    );
  }

  if (look.hair === "long") {
    return (
      <group>
        <mesh position={[0, 1.32, -0.05]} castShadow>
          <sphereGeometry args={[0.29, 18, 18]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        <mesh position={[0, 1.2, 0.1]} scale={[1.05, 0.4, 0.55]} castShadow>
          <sphereGeometry args={[0.18, 14, 14]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        <mesh position={[-0.16, 0.9, -0.06]} castShadow>
          <capsuleGeometry args={[0.095, 0.38, 6, 12]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        <mesh position={[0.16, 0.9, -0.06]} castShadow>
          <capsuleGeometry args={[0.095, 0.38, 6, 12]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        <mesh position={[0, 0.84, -0.14]} castShadow>
          <capsuleGeometry args={[0.13, 0.3, 6, 12]} />
          <meshStandardMaterial {...mat} />
        </mesh>
      </group>
    );
  }

  if (look.hair === "curly") {
    return (
      <group>
        <mesh position={[0, 1.28, -0.04]} castShadow>
          <sphereGeometry args={[0.26, 16, 16]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        {[
          [-0.18, 1.36, 0.05],
          [0, 1.44, 0.02],
          [0.18, 1.36, 0.05],
          [-0.22, 1.2, 0.08],
          [0.22, 1.2, 0.08],
          [-0.12, 1.42, -0.12],
          [0.12, 1.42, -0.12],
        ].map(([x, y, z], i) => (
          <mesh key={i} position={[x, y, z]} castShadow>
            <sphereGeometry args={[0.09 + (i % 3) * 0.012, 12, 12]} />
            <meshStandardMaterial {...mat} />
          </mesh>
        ))}
      </group>
    );
  }

  if (look.hair === "bob") {
    return (
      <group>
        <mesh position={[0, 1.32, -0.06]} castShadow>
          <sphereGeometry args={[0.28, 18, 18]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        <mesh position={[0, 1.18, 0.1]} scale={[1.05, 0.4, 0.5]} castShadow>
          <sphereGeometry args={[0.16, 14, 14]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        <mesh position={[-0.22, 1.12, -0.02]} castShadow>
          <sphereGeometry args={[0.11, 14, 14]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        <mesh position={[0.22, 1.12, -0.02]} castShadow>
          <sphereGeometry args={[0.11, 14, 14]} />
          <meshStandardMaterial {...mat} />
        </mesh>
        <mesh position={[0, 1.05, -0.16]} castShadow>
          <sphereGeometry args={[0.16, 14, 14]} />
          <meshStandardMaterial {...mat} />
        </mesh>
      </group>
    );
  }

  // short — チャート同様の共通髪型（前髪の硬い段差を避け、頭頂を覆う）
  const faceH = FACE_PROFILE_HEIGHT[look.faceShape] ?? FACE_PROFILE_HEIGHT.round;
  const crownY = 1.28 + faceH * 0.3;
  const sideY = 1.28 + faceH * 0.08;
  const backY = 1.28 - faceH * 0.1;
  const hairR =
    look.faceShape === "plump" ? 0.3 : look.faceShape === "long" ? 0.235 : 0.265;
  return (
    <group>
      <mesh position={[0, crownY, -0.06]} castShadow>
        <sphereGeometry args={[hairR, 22, 22]} />
        <meshStandardMaterial {...mat} />
      </mesh>
      {/* 前髪は額の上だけ — 顔中央に水平エッジを作らない */}
      <mesh position={[0, sideY + 0.06, 0.04]} scale={[1.02, 0.28, 0.4]} castShadow>
        <sphereGeometry args={[0.14, 14, 14]} />
        <meshStandardMaterial {...mat} />
      </mesh>
      <mesh position={[-0.18, sideY, -0.04]} castShadow>
        <sphereGeometry args={[0.09, 12, 12]} />
        <meshStandardMaterial {...mat} />
      </mesh>
      <mesh position={[0.18, sideY, -0.04]} castShadow>
        <sphereGeometry args={[0.09, 12, 12]} />
        <meshStandardMaterial {...mat} />
      </mesh>
      <mesh position={[0, backY, -0.16]} scale={[1, 0.75, 0.85]} castShadow>
        <sphereGeometry args={[0.135, 14, 14]} />
        <meshStandardMaterial {...mat} />
      </mesh>
    </group>
  );
}

/** 回転体表面の Z（x オフセット込み）。顔からパーツが浮かないようにする。 */
function faceSurfaceZ(shape: string, worldY: number, x = 0): number {
  const r = faceRadiusAtWorldY(shape, worldY);
  return Math.sqrt(Math.max(0.0004, r * r - x * x));
}

function Face({ look, skin }: { look: AvatarLook; skin: string }) {
  // 面長は目・口をやや下げ、尖り顎は口を下げる（写真チャート準拠）
  const faceH = FACE_PROFILE_HEIGHT[look.faceShape] ?? FACE_PROFILE_HEIGHT.round;
  const longish = look.faceShape === "long";
  const pointed =
    look.faceShape === "heart" ||
    look.faceShape === "triangle" ||
    look.faceShape === "diamond";
  // ひし形はこめかみが細い＋前髪と重なりやすいので目を少し下げる
  const eyeY =
    1.28 +
    faceH *
      (look.faceShape === "diamond"
        ? -0.02
        : longish
          ? 0.0
          : 0.04);
  const mouthY =
    1.28 -
    faceH *
      (look.faceShape === "square"
        ? 0.18
        : pointed
          ? 0.22
          : longish
            ? 0.28
            : look.faceShape === "plump"
              ? 0.2
              : 0.24);
  const noseY = 1.28 - faceH * (longish ? 0.1 : pointed ? 0.06 : 0.05);

  const eyeR = 0.068;
  // 目は扁平＋半分埋めて顔に貼る（側面で浮かない）
  const eyeDepth = 0.014;
  const eyeZScale = eyeDepth / eyeR;
  const eyeSurfaceR = faceRadiusAtWorldY(look.faceShape, eyeY);
  const eyeX = Math.min(0.1, eyeSurfaceR * 0.34);
  const eyeSurfZ = faceSurfaceZ(look.faceShape, eyeY, eyeX);
  // 中心を表面より内側に：前面キャップだけ見える
  const eyeZ = eyeSurfZ - eyeDepth * 0.15;
  const pupilZ = eyeSurfZ + 0.004;
  const glintZ = eyeSurfZ + 0.007;

  const mouthSurfZ = faceSurfaceZ(look.faceShape, mouthY, 0);
  const noseSurfZ = faceSurfaceZ(look.faceShape, noseY, 0);
  // 口は表面すぐ外側（埋めすぎると弧の中央が消える）
  const mouthZ = mouthSurfZ + 0.003;
  const noseZ = noseSurfZ + 0.002;

  const sleepy = look.eyes === "sleepy";
  const whiteScale: [number, number, number] =
    look.eyes === "almond"
      ? [1.28, 0.7, eyeZScale]
      : look.eyes === "sharp"
        ? [1.38, 0.64, eyeZScale]
        : [1, 1, eyeZScale];
  const pupilR =
    look.eyes === "almond" ? 0.034 : look.eyes === "sharp" ? 0.03 : 0.04;
  const pupilY = eyeY + (look.eyes === "sharp" ? 0.01 : 0);
  const noseTint = shadeHex(skin, -0.08);

  return (
    <group>
      {sleepy ? (
        <>
          <mesh position={[-eyeX, eyeY, eyeSurfZ + 0.008]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.01, 0.06, 6, 12]} />
            <meshStandardMaterial color="#1a1410" roughness={0.4} />
          </mesh>
          <mesh position={[eyeX, eyeY, eyeSurfZ + 0.008]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.01, 0.06, 6, 12]} />
            <meshStandardMaterial color="#1a1410" roughness={0.4} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[-eyeX, eyeY, eyeZ]} scale={whiteScale}>
            <sphereGeometry args={[eyeR, 16, 16]} />
            <meshStandardMaterial color="#ffffff" roughness={0.28} />
          </mesh>
          <mesh position={[eyeX, eyeY, eyeZ]} scale={whiteScale}>
            <sphereGeometry args={[eyeR, 16, 16]} />
            <meshStandardMaterial color="#ffffff" roughness={0.28} />
          </mesh>
          <mesh position={[-eyeX, pupilY, pupilZ]} scale={[1, 1, 0.45]}>
            <sphereGeometry args={[pupilR, 14, 14]} />
            <meshStandardMaterial color="#14110f" roughness={0.25} metalness={0.1} />
          </mesh>
          <mesh position={[eyeX, pupilY, pupilZ]} scale={[1, 1, 0.45]}>
            <sphereGeometry args={[pupilR, 14, 14]} />
            <meshStandardMaterial color="#14110f" roughness={0.25} metalness={0.1} />
          </mesh>
          <mesh position={[-eyeX + 0.012, pupilY + 0.012, glintZ]}>
            <sphereGeometry args={[0.011, 8, 8]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <mesh position={[eyeX + 0.012, pupilY + 0.012, glintZ]}>
            <sphereGeometry args={[0.011, 8, 8]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          {/* brow shadow for sharp / almond */}
          {look.eyes === "sharp" || look.eyes === "almond" ? (
            <>
              <mesh
                position={[-eyeX, eyeY + 0.05, eyeSurfZ + 0.006]}
                rotation={[0, 0, look.eyes === "sharp" ? 0.25 : 0.08]}
              >
                <capsuleGeometry args={[0.007, 0.065, 4, 8]} />
                <meshStandardMaterial color="#1a1410" roughness={0.6} />
              </mesh>
              <mesh
                position={[eyeX, eyeY + 0.05, eyeSurfZ + 0.006]}
                rotation={[0, 0, look.eyes === "sharp" ? -0.25 : -0.08]}
              >
                <capsuleGeometry args={[0.007, 0.065, 4, 8]} />
                <meshStandardMaterial color="#1a1410" roughness={0.6} />
              </mesh>
            </>
          ) : null}
        </>
      )}

      {/* nose — 表面に浅く乗せる */}
      <mesh
        position={[0, noseY, noseZ]}
        scale={
          look.nose === "straight"
            ? [0.7, 1.35, 0.7]
            : look.nose === "button"
              ? [1.2, 1.05, 0.85]
              : [1, 1, 0.75]
        }
      >
        <sphereGeometry args={[look.nose === "button" ? 0.032 : 0.022, 12, 12]} />
        <meshStandardMaterial color={noseTint} roughness={0.55} />
      </mesh>

      {/* mouth — 薄い線として表面すぐ外側に置く */}
      {look.mouth === "open" ? (
        <mesh position={[0, mouthY, mouthZ]} scale={[1, 0.85, 0.45]}>
          <sphereGeometry args={[0.026, 12, 12]} />
          <meshStandardMaterial color="#5a2418" roughness={0.5} />
        </mesh>
      ) : look.mouth === "grin" ? (
        <mesh
          position={[0, mouthY - 0.005, mouthZ]}
          rotation={[0.12, 0, 0]}
          scale={[1, 1, 0.4]}
        >
          <capsuleGeometry args={[0.018, 0.065, 4, 10]} />
          <meshStandardMaterial color="#e8899a" roughness={0.55} />
        </mesh>
      ) : look.mouth === "neutral" ? (
        <mesh position={[0, mouthY, mouthZ]} scale={[1, 1, 0.45]}>
          <capsuleGeometry args={[0.005, 0.05, 4, 8]} />
          <meshStandardMaterial color="#5a2418" />
        </mesh>
      ) : (
        <mesh
          position={[0, mouthY - 0.006, mouthZ]}
          rotation={[Math.PI + 0.12, 0, 0]}
        >
          <torusGeometry args={[0.042, 0.007, 8, 22, Math.PI]} />
          <meshStandardMaterial color="#5a2418" />
        </mesh>
      )}
    </group>
  );
}

function Hand({ side, skin }: { side: "left" | "right"; skin: string }) {
  const mirror = side === "left" ? -1 : 1;
  return (
    <group position={[0, -0.28, 0.02]} rotation={[0.4, 0, mirror * 0.08]}>
      <mesh position={[0, 0.035, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.036, 0.035, 10]} />
        <meshStandardMaterial color={skin} roughness={0.55} />
      </mesh>
      <mesh position={[0, -0.02, 0.01]} castShadow>
        <boxGeometry args={[0.09, 0.085, 0.035]} />
        <meshStandardMaterial color={skin} roughness={0.55} />
      </mesh>
      <mesh
        position={[mirror * 0.055, -0.005, 0.02]}
        rotation={[0.45, 0, mirror * 0.9]}
        castShadow
      >
        <capsuleGeometry args={[0.015, 0.04, 3, 8]} />
        <meshStandardMaterial color={skin} roughness={0.55} />
      </mesh>
      {[
        { x: -0.03, len: 0.04 },
        { x: -0.01, len: 0.05 },
        { x: 0.01, len: 0.05 },
        { x: 0.028, len: 0.038 },
      ].map((f, i) => (
        <mesh key={i} position={[f.x, -0.08, 0.01]} rotation={[0.4, 0, 0]} castShadow>
          <capsuleGeometry args={[0.012, f.len, 3, 8]} />
          <meshStandardMaterial color={skin} roughness={0.55} />
        </mesh>
      ))}
    </group>
  );
}

/** simple hex shade (−1..1) */
function shadeHex(hex: string, amount: number): string {
  const raw = hex.replace("#", "");
  if (raw.length !== 6) return hex;
  const n = parseInt(raw, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const adj = (c: number) =>
    Math.max(0, Math.min(255, Math.round(c + (amount >= 0 ? (255 - c) : c) * amount)));
  const rr = adj(r).toString(16).padStart(2, "0");
  const gg = adj(g).toString(16).padStart(2, "0");
  const bb = adj(b).toString(16).padStart(2, "0");
  return `#${rr}${gg}${bb}`;
}
