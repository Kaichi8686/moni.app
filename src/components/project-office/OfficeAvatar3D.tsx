"use client";

/**
 * オフィスのアバター（どうぶつの森風）。
 * 大きめの頭に、つやのある黒目・眉・耳。体は丸みのある胴に、服ごとの形（半袖T・シャツ・
 * パーカー・セーター）、ミトン型の手、丸いスニーカー。髪は HairMesh（頭の楕円体に沿った面）。
 * 頭の中心は y=1.28、足元は y=0。
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Vector2, type Group } from "three";
import { clothesHex, hairHex, pantsHex, skinHex } from "@/lib/project-office/avatarLooks";
import type { AvatarLook } from "@/lib/project-office/types";
import { HairMesh, type HeadShape } from "@/components/project-office/HairMesh";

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

/** 顔の形から、髪をかぶせる楕円体を求める */
function headShapeFor(shape: string): HeadShape {
  const height = FACE_PROFILE_HEIGHT[shape] ?? FACE_PROFILE_HEIGHT.round!;
  let rx = 0;
  for (let i = 0; i <= 40; i += 1) rx = Math.max(rx, faceRadiusAt(shape, i / 40));
  return { cy: 1.28, rx, ry: height / 2, profile: (y) => faceRadiusAtWorldY(shape, y) };
}

/** 回転体表面の Z（x オフセット込み）。顔からパーツが浮かないようにする。 */
function faceSurfaceZ(shape: string, worldY: number, x = 0): number {
  const r = faceRadiusAtWorldY(shape, worldY);
  return Math.sqrt(Math.max(0.0004, r * r - x * x));
}

type Props = {
  look: AvatarLook;
  position?: [number, number, number];
  facing?: "down" | "up" | "left" | "right";
  walking?: boolean;
  scale?: number;
};

const FACING_YAW: Record<NonNullable<Props["facing"]>, number> = {
  down: 0,
  up: Math.PI,
  left: Math.PI / 2,
  right: -Math.PI / 2,
};

/** 丸みのある胴（下が少しふくらむ「豆」形） */
const TORSO_PROFILE: [number, number][] = [
  [0.001, 0.44],
  [0.15, 0.445],
  [0.174, 0.5],
  [0.182, 0.62],
  [0.178, 0.74],
  [0.166, 0.85],
  [0.14, 0.92],
  [0.095, 0.965],
  [0.05, 0.985],
  [0.001, 0.99],
];

export function OfficeAvatar3D({ look, position = [0, 0, 0], facing = "down", walking = false, scale = 1 }: Props) {
  const group = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);

  const colors = useMemo(() => {
    const clothes = clothesHex(look);
    const pants = pantsHex(look);
    return {
      skin: skinHex(look),
      hair: hairHex(look),
      clothes,
      pants,
      clothesDark: shadeHex(clothes, -0.2),
      clothesLite: shadeHex(clothes, 0.18),
      pantsDark: shadeHex(pants, -0.22),
    };
  }, [look]);

  const head = useMemo(() => headShapeFor(look.faceShape), [look.faceShape]);
  const torso = useMemo(() => TORSO_PROFILE.map(([r, y]) => new Vector2(r, y)), []);

  const kind = look.clothes.includes("hoodie")
    ? "hoodie"
    : look.clothes.includes("sweater")
      ? "sweater"
      : look.clothes.includes("shirt")
        ? "shirt"
        : "tee";

  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    if (walking) {
      const swing = Math.sin(t * 10) * 0.6;
      if (leftLeg.current) leftLeg.current.rotation.x = swing;
      if (rightLeg.current) rightLeg.current.rotation.x = -swing;
      if (leftArm.current) leftArm.current.rotation.x = -swing * 0.75;
      if (rightArm.current) rightArm.current.rotation.x = swing * 0.75;
      group.current.position.y = position[1] + Math.abs(Math.sin(t * 10)) * 0.04;
    } else {
      if (leftLeg.current) leftLeg.current.rotation.x = 0;
      if (rightLeg.current) rightLeg.current.rotation.x = 0;
      const breathe = Math.sin(t * 1.6) * 0.03;
      if (leftArm.current) leftArm.current.rotation.x = 0.04 + breathe;
      if (rightArm.current) rightArm.current.rotation.x = 0.04 - breathe;
      group.current.position.y = position[1] + Math.sin(t * 1.8) * 0.008;
    }
  });

  const longSleeve = kind !== "tee";

  return (
    <group ref={group} position={position} rotation={[0, FACING_YAW[facing], 0]} scale={scale}>
      {/* 足 */}
      {([
        [leftLeg, -0.078],
        [rightLeg, 0.078],
      ] as const).map(([ref, x]) => (
        <group key={x} ref={ref} position={[x, 0.37, 0]}>
          <mesh position={[0, -0.13, 0]} castShadow>
            <capsuleGeometry args={[0.064, 0.16, 8, 16]} />
            <meshStandardMaterial color={colors.pants} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.235, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.062, 0.014, 8, 20]} />
            <meshStandardMaterial color={colors.pantsDark} roughness={0.8} />
          </mesh>
          <Sneaker accent={colors.clothes} />
        </group>
      ))}

      {/* 腰 */}
      <mesh position={[0, 0.41, 0]} castShadow>
        <cylinderGeometry args={[0.162, 0.15, 0.1, 24]} />
        <meshStandardMaterial color={colors.pants} roughness={0.8} />
      </mesh>

      {/* 胴 */}
      <mesh castShadow>
        <latheGeometry args={[torso, 40]} />
        <meshStandardMaterial color={colors.clothes} roughness={kind === "sweater" ? 0.95 : 0.75} />
      </mesh>
      <Outfit kind={kind} colors={colors} />

      {/* 首 */}
      <mesh position={[0, 1.0, 0]} castShadow>
        <cylinderGeometry args={[0.058, 0.064, 0.08, 16]} />
        <meshStandardMaterial color={colors.skin} roughness={0.6} />
      </mesh>

      {/* 腕 */}
      {([
        [leftArm, -1],
        [rightArm, 1],
      ] as const).map(([ref, side]) => (
        <group key={side} ref={ref} position={[side * 0.16, 0.89, 0]} rotation={[0.04, 0, side * 0.16]}>
          {/* 肩口の袖 */}
          <mesh position={[0, -0.05, 0]} castShadow>
            <sphereGeometry args={[0.054, 18, 14]} />
            <meshStandardMaterial color={colors.clothes} roughness={0.75} />
          </mesh>
          <mesh position={[0, longSleeve ? -0.13 : -0.085, 0]} castShadow>
            <capsuleGeometry args={[0.052, longSleeve ? 0.16 : 0.06, 6, 14]} />
            <meshStandardMaterial color={colors.clothes} roughness={0.75} />
          </mesh>
          {longSleeve ? (
            <mesh position={[0, -0.235, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.045, 0.013, 8, 18]} />
              <meshStandardMaterial color={kind === "shirt" ? colors.clothesLite : colors.clothesDark} roughness={0.8} />
            </mesh>
          ) : (
            <mesh position={[0, -0.18, 0]} castShadow>
              <capsuleGeometry args={[0.04, 0.1, 6, 14]} />
              <meshStandardMaterial color={colors.skin} roughness={0.6} />
            </mesh>
          )}
          {/* ミトン型の手 */}
          <mesh position={[0, -0.285, 0.005]} scale={[1, 1.12, 0.85]} castShadow>
            <sphereGeometry args={[0.048, 18, 14]} />
            <meshStandardMaterial color={colors.skin} roughness={0.6} />
          </mesh>
          <mesh position={[-side * 0.03, -0.265, 0.03]} castShadow>
            <sphereGeometry args={[0.019, 10, 10]} />
            <meshStandardMaterial color={colors.skin} roughness={0.6} />
          </mesh>
        </group>
      ))}

      <HeadMesh shape={look.faceShape} skin={colors.skin} head={head} />
      <HairMesh look={look} color={colors.hair} head={head} />
      <Face look={look} skin={colors.skin} hair={colors.hair} />
    </group>
  );
}

type Colors = {
  skin: string;
  clothes: string;
  clothesDark: string;
  clothesLite: string;
};

/** 服ごとの形（えり・ボタン・フード・ポケット・すそ） */
function Outfit({ kind, colors }: { kind: "tee" | "shirt" | "hoodie" | "sweater"; colors: Colors }) {
  if (kind === "shirt") {
    return (
      <group>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.045, 0.965, 0.06]} rotation={[0.5, s * 0.35, s * 0.55]} castShadow>
            <boxGeometry args={[0.075, 0.05, 0.016]} />
            <meshStandardMaterial color={colors.clothesLite} roughness={0.7} />
          </mesh>
        ))}
        <mesh position={[0, 0.7, 0.176]} castShadow>
          <boxGeometry args={[0.03, 0.34, 0.01]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.7} />
        </mesh>
        {[0.82, 0.72, 0.62, 0.52].map((y) => (
          <mesh key={y} position={[0, y, 0.184]}>
            <sphereGeometry args={[0.011, 10, 8]} />
            <meshStandardMaterial color="#f3efe6" roughness={0.4} />
          </mesh>
        ))}
        <mesh position={[0.085, 0.76, 0.162]} rotation={[-0.15, 0.4, 0]} castShadow>
          <boxGeometry args={[0.07, 0.06, 0.01]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.7} />
        </mesh>
      </group>
    );
  }
  if (kind === "hoodie") {
    return (
      <group>
        {/* フード */}
        <mesh position={[0, 0.975, -0.07]} rotation={[1.15, 0, 0]} castShadow>
          <torusGeometry args={[0.1, 0.05, 12, 24]} />
          <meshStandardMaterial color={colors.clothes} roughness={0.85} />
        </mesh>
        {/* ひも */}
        {[-0.035, 0.035].map((x) => (
          <group key={x}>
            <mesh position={[x, 0.84, 0.15]} rotation={[0.25, 0, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.12, 6]} />
              <meshStandardMaterial color="#f3efe6" />
            </mesh>
            <mesh position={[x, 0.78, 0.165]}>
              <sphereGeometry args={[0.011, 8, 8]} />
              <meshStandardMaterial color="#f3efe6" />
            </mesh>
          </group>
        ))}
        {/* 前ポケット */}
        <mesh position={[0, 0.56, 0.17]} rotation={[0.08, 0, 0]} castShadow>
          <boxGeometry args={[0.2, 0.09, 0.02]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.465, 0]}>
          <cylinderGeometry args={[0.17, 0.168, 0.04, 28]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.9} />
        </mesh>
      </group>
    );
  }
  if (kind === "sweater") {
    return (
      <group>
        <mesh position={[0, 0.975, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.068, 0.024, 10, 24]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.95} />
        </mesh>
        {[0.47, 0.5].map((y) => (
          <mesh key={y} position={[0, y, 0]}>
            <cylinderGeometry args={[0.176, 0.174, 0.022, 28]} />
            <meshStandardMaterial color={colors.clothesDark} roughness={0.95} />
          </mesh>
        ))}
        {/* 胸のライン */}
        <mesh position={[0, 0.74, 0]}>
          <cylinderGeometry args={[0.177, 0.18, 0.035, 28]} />
          <meshStandardMaterial color="#c24a22" roughness={0.9} />
        </mesh>
      </group>
    );
  }
  // 半袖T
  return (
    <mesh position={[0, 0.975, 0.005]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <torusGeometry args={[0.066, 0.013, 8, 24]} />
      <meshStandardMaterial color={colors.clothesDark} roughness={0.8} />
    </mesh>
  );
}

/** 丸いスニーカー（白いアッパーに服の色のライン、グレーの靴底） */
function Sneaker({ accent }: { accent: string }) {
  return (
    <group position={[0, -0.33, 0.025]}>
      <mesh position={[0, 0.015, 0]} scale={[1, 0.62, 1.45]} castShadow>
        <sphereGeometry args={[0.07, 20, 14]} />
        <meshStandardMaterial color="#f6f3ec" roughness={0.6} />
      </mesh>
      <mesh position={[0, -0.022, 0.005]} scale={[1, 1, 1.42]} castShadow>
        <cylinderGeometry args={[0.072, 0.072, 0.022, 22]} />
        <meshStandardMaterial color="#9a958c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.025, 0.03]} rotation={[0.35, 0, 0]} scale={[1, 0.25, 1.4]}>
        <torusGeometry args={[0.055, 0.008, 6, 18, Math.PI]} />
        <meshStandardMaterial color={accent} roughness={0.6} />
      </mesh>
    </group>
  );
}

/** 顔の回転体と耳 */
function HeadMesh({ shape, skin, head }: { shape: string; skin: string; head: HeadShape }) {
  const points = useMemo(() => buildFaceLathePoints(shape), [shape]);
  return (
    <group>
      <mesh position={[0, 1.28, 0]} castShadow>
        <latheGeometry args={[points, 96]} />
        <meshStandardMaterial color={skin} roughness={0.62} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * head.rx * 0.97, 1.255, -0.01]}>
          <mesh scale={[0.55, 1, 0.8]} castShadow>
            <sphereGeometry args={[0.05, 16, 12]} />
            <meshStandardMaterial color={skin} roughness={0.62} />
          </mesh>
          <mesh position={[s * 0.012, 0, 0.012]} scale={[0.3, 0.6, 0.5]}>
            <sphereGeometry args={[0.05, 12, 10]} />
            <meshStandardMaterial color={shadeHex(skin, -0.12)} roughness={0.7} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** 顔の表面に貼りつく向き（表面の法線へ回す） */
function surfaceRotation(x: number, z: number): [number, number, number] {
  return [0, Math.atan2(x, z), 0];
}

function Face({ look, skin, hair }: { look: AvatarLook; skin: string; hair: string }) {
  const shape = look.faceShape;
  const faceH = FACE_PROFILE_HEIGHT[shape] ?? FACE_PROFILE_HEIGHT.round!;
  const longish = shape === "long";
  const pointed = shape === "heart" || shape === "triangle" || shape === "diamond";
  const eyeY = 1.28 + faceH * (shape === "diamond" ? 0.015 : longish ? 0.01 : 0.03);
  const mouthY =
    1.28 - faceH * (shape === "square" ? 0.18 : pointed ? 0.21 : longish ? 0.27 : shape === "plump" ? 0.2 : 0.22);
  const noseY = 1.28 - faceH * (longish ? 0.09 : 0.06);
  const browY = eyeY + 0.072;
  const cheekY = eyeY - 0.07;

  const eyeX = Math.min(0.1, faceRadiusAtWorldY(shape, eyeY) * 0.36);
  const eyeZ = faceSurfaceZ(shape, eyeY, eyeX);
  const browZ = faceSurfaceZ(shape, browY, eyeX);
  const noseZ = faceSurfaceZ(shape, noseY, 0);
  const mouthZ = faceSurfaceZ(shape, mouthY, 0);
  const cheekX = Math.min(0.15, faceRadiusAtWorldY(shape, cheekY) * 0.58);
  const cheekZ = faceSurfaceZ(shape, cheekY, cheekX);

  const ink = "#2a1e18";
  const browColor = shadeHex(hair, -0.25);
  const eyes = look.eyes;
  // 目の形：まるい・アーモンド・シャープは黒目の縦横比、眠そうは閉じた弧
  const eyeScale: [number, number, number] =
    eyes === "almond" ? [1.18, 1.0, 0.32] : eyes === "sharp" ? [1.05, 0.88, 0.32] : [1, 1.28, 0.32];
  const browTilt = eyes === "sharp" ? 0.32 : eyes === "sleepy" ? -0.08 : 0.06;

  return (
    <group>
      {[-1, 1].map((s) => {
        const x = s * eyeX;
        const rot = surfaceRotation(x, eyeZ);
        return (
          <group key={s}>
            {eyes === "sleepy" ? (
              <mesh position={[x, eyeY - 0.005, eyeZ + 0.004]} rotation={[0, rot[1], 0]}>
                <torusGeometry args={[0.03, 0.008, 8, 18, Math.PI]} />
                <meshStandardMaterial color={ink} roughness={0.5} />
              </mesh>
            ) : (
              <group position={[x, eyeY, eyeZ - 0.004]} rotation={rot}>
                <mesh scale={eyeScale}>
                  <sphereGeometry args={[0.04, 20, 16]} />
                  <meshStandardMaterial color={ink} roughness={0.25} />
                </mesh>
                <mesh position={[0.012, 0.018, 0.012]}>
                  <sphereGeometry args={[0.012, 10, 10]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                <mesh position={[-0.01, -0.016, 0.012]}>
                  <sphereGeometry args={[0.006, 8, 8]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                {eyes === "almond" || eyes === "sharp" ? (
                  <mesh position={[0, 0.036, 0.006]} rotation={[0, 0, s * (eyes === "sharp" ? -0.25 : -0.08)]}>
                    <capsuleGeometry args={[0.007, 0.07, 4, 10]} />
                    <meshStandardMaterial color={ink} roughness={0.5} />
                  </mesh>
                ) : null}
              </group>
            )}
            {/* 眉 */}
            <mesh position={[x, browY, browZ + 0.004]} rotation={[0, rot[1], s * -browTilt + Math.PI / 2]}>
              <capsuleGeometry args={[0.009, 0.045, 4, 10]} />
              <meshStandardMaterial color={browColor} roughness={0.7} />
            </mesh>
            {/* ほお */}
            <mesh position={[s * cheekX, cheekY, cheekZ + 0.001]} rotation={surfaceRotation(s * cheekX, cheekZ)} scale={[1.3, 0.8, 0.2]}>
              <sphereGeometry args={[0.032, 14, 10]} />
              <meshStandardMaterial color="#f29aa8" transparent opacity={0.45} roughness={0.8} />
            </mesh>
          </group>
        );
      })}

      {/* 鼻 */}
      {look.nose === "straight" ? (
        <mesh position={[0, noseY + 0.005, noseZ + 0.004]}>
          <capsuleGeometry args={[0.011, 0.028, 4, 10]} />
          <meshStandardMaterial color={shadeHex(skin, -0.1)} roughness={0.6} />
        </mesh>
      ) : (
        <mesh position={[0, noseY, noseZ + 0.002]} scale={[1.1, 0.85, 0.7]}>
          <sphereGeometry args={[look.nose === "button" ? 0.022 : 0.015, 14, 12]} />
          <meshStandardMaterial color={shadeHex(skin, -0.1)} roughness={0.6} />
        </mesh>
      )}

      {/* 口 */}
      {look.mouth === "grin" ? (
        <group position={[0, mouthY + 0.008, mouthZ + 0.002]}>
          <mesh rotation={[0, 0, Math.PI]} scale={[1, 0.8, 1]}>
            <circleGeometry args={[0.038, 20, 0, Math.PI]} />
            <meshStandardMaterial color="#6b2a1e" roughness={0.6} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, -0.018, 0.001]} scale={[1, 0.5, 1]}>
            <circleGeometry args={[0.018, 14]} />
            <meshStandardMaterial color="#ef8f9c" roughness={0.6} />
          </mesh>
        </group>
      ) : look.mouth === "open" ? (
        <mesh position={[0, mouthY, mouthZ + 0.001]} scale={[0.8, 1, 0.35]}>
          <sphereGeometry args={[0.022, 14, 12]} />
          <meshStandardMaterial color="#6b2a1e" roughness={0.6} />
        </mesh>
      ) : look.mouth === "neutral" ? (
        <mesh position={[0, mouthY, mouthZ + 0.003]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.006, 0.04, 4, 8]} />
          <meshStandardMaterial color="#6b2a1e" />
        </mesh>
      ) : (
        <mesh position={[0, mouthY + 0.012, mouthZ + 0.002]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.032, 0.0065, 8, 22, Math.PI]} />
          <meshStandardMaterial color="#6b2a1e" />
        </mesh>
      )}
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
