"use client";

/**
 * オフィスのアバター（スタイリッシュ）。
 * 4〜5頭身の細身の体に、小さめの頭。目は小さな楕円、つやを抑えたマットな質感。
 * 服ごとの形（半袖T・シャツ・パーカー・セーター）とスニーカー。髪は HairMesh（頭の輪郭に沿った面）。
 * 頭のパーツは y=1.28 を中心に作り、HEAD_SCALE で縮めて首の上にのせる。足元は y=0。
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Vector2, type Group } from "three";
import { clothesHex, hairHex, pantsHex, skinHex } from "@/lib/project-office/avatarLooks";
import type { AvatarLook } from "@/lib/project-office/types";
import type { WorkerMotion, WorkerPose } from "@/lib/project-office/workerSim";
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
  /**
   * 毎フレームの位置・向き・姿勢を返す関数。渡すと position / facing / walking より優先し、
   * 座る・打つ・書くなどの姿勢をなめらかにつなぐ。
   */
  getMotion?: () => WorkerMotion | undefined;
};

type PoseTarget = {
  /** 腰を落とす量 */
  drop: number;
  /** もも・ひざ・腕の前後の曲げ（ラジアン。もも・腕は負で前へ） */
  hip: number;
  knee: number;
  armL: number;
  armR: number;
  /** 腕の開き（正で外、負で内） */
  spreadL: number;
  spreadR: number;
  /** うつむき */
  nod: number;
};

const STAND: PoseTarget = { drop: 0, hip: 0, knee: 0, armL: 0.04, armR: 0.04, spreadL: 0.09, spreadR: 0.09, nod: 0 };
const POSES: Record<WorkerPose, PoseTarget> = {
  stand: STAND,
  walk: STAND,
  type: { ...STAND, drop: 0.13, hip: -1.25, knee: 1.15, armL: -1.2, armR: -1.2, spreadL: -0.14, spreadR: -0.14, nod: 0.2 },
  floor: { ...STAND, drop: 0.62, hip: -1.62, knee: 0.1, armL: -0.85, armR: -0.85, spreadL: -0.16, spreadR: -0.16, nod: 0.34 },
  sofa: { ...STAND, drop: 0.13, hip: -1.4, knee: 1.25, armL: -0.85, armR: -0.85, spreadL: -0.16, spreadR: -0.16, nod: 0.32 },
  notes: { ...STAND, armL: -1.1, armR: -1.2, spreadL: -0.3, spreadR: -0.34, nod: 0.32 },
  reach: { ...STAND, armR: -1.75, nod: 0 },
  operate: { ...STAND, armR: -1.3, spreadR: -0.1, nod: 0.18 },
};

/** 正面（+z）を0とした体の回転。left は -x（画面の左）、right は +x */
const FACING_YAW: Record<NonNullable<Props["facing"]>, number> = {
  down: 0,
  up: Math.PI,
  left: -Math.PI / 2,
  right: Math.PI / 2,
};

/** 頭の大きさ（体に対して） */
const HEAD_SCALE = 0.74;
/** 首の上端（あごがのる高さ） */
const NECK_TOP = 1.2;

/** 細身の胴（腰からえりまで） */
const TORSO_PROFILE: [number, number][] = [
  [0.001, 0.66],
  [0.128, 0.665],
  [0.14, 0.72],
  [0.138, 0.8],
  [0.15, 0.92],
  [0.158, 1.0],
  [0.148, 1.065],
  [0.108, 1.115],
  [0.058, 1.142],
  [0.001, 1.15],
];

export function OfficeAvatar3D({ look, position = [0, 0, 0], facing = "down", walking = false, scale = 1, getMotion }: Props) {
  const group = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftKnee = useRef<Group>(null);
  const rightKnee = useRef<Group>(null);
  const headPivot = useRef<Group>(null);
  const tablet = useRef<Group>(null);
  const drop = useRef<number | null>(null);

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
  const headLift = NECK_TOP - (head.cy - head.ry) * HEAD_SCALE;
  const torso = useMemo(() => TORSO_PROFILE.map(([r, y]) => new Vector2(r, y)), []);

  const kind = look.clothes.includes("hoodie")
    ? "hoodie"
    : look.clothes.includes("sweater")
      ? "sweater"
      : look.clothes.includes("shirt")
        ? "shirt"
        : "tee";

  useFrame((state, delta) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    const motion = getMotion?.();
    if (motion) {
      const { pose } = motion;
      const to = POSES[pose];
      let { hip, armL, armR, spreadR, nod } = to;
      let hipR = hip;
      let kneeL = to.knee;
      let kneeR = to.knee;
      let bob = Math.sin(t * 1.8) * 0.006;
      let headTurn = Math.sin(t * 0.7) * 0.12;
      if (pose === "walk") {
        const s = Math.sin(t * 8);
        hip = s * 0.5;
        hipR = -s * 0.5;
        kneeL = Math.max(0, -Math.cos(t * 8)) * 0.6;
        kneeR = Math.max(0, Math.cos(t * 8)) * 0.6;
        armL = -s * 0.4;
        armR = s * 0.4;
        bob = Math.abs(s) * 0.03;
        headTurn = 0;
      } else if (pose === "type" || pose === "floor" || pose === "sofa") {
        // 打っては少し止まり、ときどき顔を上げる
        const typing = Math.sin(t * 0.9) > -0.55 ? 1 : 0;
        armL += Math.sin(t * 17) * 0.05 * typing;
        armR += Math.sin(t * 17 + 2.1) * 0.05 * typing;
        if (!typing) nod -= 0.2;
      } else if (pose === "notes") {
        const writing = Math.sin(t * 0.8) > -0.4 ? 1 : 0;
        armR += Math.sin(t * 9) * 0.05 * writing;
        spreadR += Math.sin(t * 6) * 0.05 * writing;
        if (!writing) nod -= 0.3;
      } else if (pose === "reach") {
        armR += Math.sin(t * 1.3) * 0.22;
        spreadR += Math.sin(t * 4.2) * 0.16;
      } else if (pose === "operate") {
        armR += Math.sin(t * 2.4) * 0.1;
      }
      const speed = pose === "walk" ? 16 : 8;
      const damp = (from: number, target: number) => THREE.MathUtils.damp(from, target, speed, delta);
      const bend = (g: Group | null, x: number) => {
        if (g) g.rotation.x = damp(g.rotation.x, x);
      };
      bend(leftLeg.current, hip);
      bend(rightLeg.current, hipR);
      bend(leftKnee.current, kneeL);
      bend(rightKnee.current, kneeR);
      bend(leftArm.current, armL);
      bend(rightArm.current, armR);
      bend(headPivot.current, nod);
      if (headPivot.current) headPivot.current.rotation.y = damp(headPivot.current.rotation.y, headTurn);
      if (leftArm.current) leftArm.current.rotation.z = damp(leftArm.current.rotation.z, -to.spreadL);
      if (rightArm.current) rightArm.current.rotation.z = damp(rightArm.current.rotation.z, spreadR);
      if (tablet.current) {
        const s = damp(tablet.current.scale.x, pose === "notes" ? 1 : 0);
        tablet.current.visible = s > 0.02;
        tablet.current.scale.setScalar(Math.max(0.001, s));
      }
      drop.current = drop.current === null ? to.drop : damp(drop.current, to.drop);
      group.current.position.set(motion.x, bob - drop.current, motion.z);
      group.current.rotation.y = motion.yaw;
      group.current.visible = !motion.hidden;
      return;
    }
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
        [leftLeg, leftKnee, -0.07],
        [rightLeg, rightKnee, 0.07],
      ] as const).map(([hipRef, kneeRef, x]) => (
        <group key={x} ref={hipRef} position={[x, 0.66, 0]}>
          {/* もも */}
          <mesh position={[0, -0.16, 0]} castShadow>
            <capsuleGeometry args={[0.05, 0.22, 8, 16]} />
            <meshStandardMaterial color={colors.pants} roughness={0.88} />
          </mesh>
          {/* ひざから下 */}
          <group ref={kneeRef} position={[0, -0.3, 0]}>
            <mesh position={[0, -0.135, 0]} castShadow>
              <capsuleGeometry args={[0.05, 0.17, 8, 16]} />
              <meshStandardMaterial color={colors.pants} roughness={0.88} />
            </mesh>
            <mesh position={[0, -0.255, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.049, 0.011, 8, 20]} />
              <meshStandardMaterial color={colors.pantsDark} roughness={0.88} />
            </mesh>
            <group position={[0, -0.32, 0]}>
              <Sneaker accent={colors.clothes} />
            </group>
          </group>
        </group>
      ))}

      {/* 腰 */}
      <mesh position={[0, 0.67, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.128, 0.08, 24]} />
        <meshStandardMaterial color={colors.pants} roughness={0.88} />
      </mesh>

      {/* 胴 */}
      <mesh castShadow>
        <latheGeometry args={[torso, 40]} />
        <meshStandardMaterial color={colors.clothes} roughness={kind === "sweater" ? 0.97 : 0.86} />
      </mesh>
      <Outfit kind={kind} colors={colors} />

      {/* 首 */}
      <mesh position={[0, 1.165, 0]} castShadow>
        <cylinderGeometry args={[0.043, 0.05, 0.09, 16]} />
        <meshStandardMaterial color={colors.skin} roughness={0.78} />
      </mesh>

      {/* 腕 */}
      {([
        [leftArm, -1],
        [rightArm, 1],
      ] as const).map(([ref, side]) => (
        <group key={side} ref={ref} position={[side * 0.152, 1.075, 0]} rotation={[0.04, 0, side * 0.09]}>
          <mesh position={[0, -0.025, 0]} castShadow>
            <sphereGeometry args={[0.048, 18, 14]} />
            <meshStandardMaterial color={colors.clothes} roughness={0.86} />
          </mesh>
          <mesh position={[0, longSleeve ? -0.19 : -0.07, 0]} castShadow>
            <capsuleGeometry args={[0.042, longSleeve ? 0.3 : 0.07, 6, 14]} />
            <meshStandardMaterial color={colors.clothes} roughness={0.86} />
          </mesh>
          {longSleeve ? (
            <mesh position={[0, -0.36, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.037, 0.01, 8, 18]} />
              <meshStandardMaterial color={kind === "shirt" ? colors.clothesLite : colors.clothesDark} roughness={0.88} />
            </mesh>
          ) : (
            <mesh position={[0, -0.24, 0]} castShadow>
              <capsuleGeometry args={[0.032, 0.2, 6, 14]} />
              <meshStandardMaterial color={colors.skin} roughness={0.78} />
            </mesh>
          )}
          {/* 手 */}
          <mesh position={[0, -0.415, 0.004]} scale={[0.85, 1.15, 0.7]} castShadow>
            <sphereGeometry args={[0.038, 18, 14]} />
            <meshStandardMaterial color={colors.skin} roughness={0.78} />
          </mesh>
          <mesh position={[-side * 0.024, -0.395, 0.018]} castShadow>
            <sphereGeometry args={[0.013, 10, 10]} />
            <meshStandardMaterial color={colors.skin} roughness={0.78} />
          </mesh>
          {/* メモを取るときのタブレット（左手に持つ） */}
          {getMotion && side === -1 ? (
            <group ref={tablet} position={[0.07, -0.43, 0.03]} rotation={[0.35, 0, 0]} scale={0.001}>
              <mesh castShadow>
                <boxGeometry args={[0.2, 0.27, 0.014]} />
                <meshStandardMaterial color="#3c4148" roughness={0.6} />
              </mesh>
              <mesh position={[0, 0, 0.009]}>
                <planeGeometry args={[0.17, 0.235]} />
                <meshStandardMaterial color="#f7fbff" emissive="#cfe6ff" emissiveIntensity={0.35} />
              </mesh>
            </group>
          ) : null}
        </group>
      ))}

      {/* 頭（髪・顔ごと縮めて、あごを首の上にのせる） */}
      <group ref={headPivot} position={[0, NECK_TOP, 0]}>
        <group position={[0, headLift - NECK_TOP, 0]} scale={HEAD_SCALE}>
          <HeadMesh shape={look.faceShape} skin={colors.skin} head={head} />
          <HairMesh look={look} color={colors.hair} head={head} />
          <Face look={look} skin={colors.skin} hair={colors.hair} />
        </group>
      </group>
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
          <mesh key={s} position={[s * 0.038, 1.132, 0.05]} rotation={[0.5, s * 0.35, s * 0.55]} castShadow>
            <boxGeometry args={[0.062, 0.042, 0.013]} />
            <meshStandardMaterial color={colors.clothesLite} roughness={0.8} />
          </mesh>
        ))}
        <mesh position={[0, 0.92, 0.152]} castShadow>
          <boxGeometry args={[0.024, 0.38, 0.008]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.8} />
        </mesh>
        {[1.05, 0.96, 0.87, 0.78].map((y) => (
          <mesh key={y} position={[0, y, 0.158]}>
            <sphereGeometry args={[0.009, 10, 8]} />
            <meshStandardMaterial color="#f3efe6" roughness={0.5} />
          </mesh>
        ))}
        <mesh position={[0.072, 0.99, 0.145]} rotation={[-0.1, 0.42, 0]} castShadow>
          <boxGeometry args={[0.055, 0.05, 0.008]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.8} />
        </mesh>
      </group>
    );
  }
  if (kind === "hoodie") {
    return (
      <group>
        <mesh position={[0, 1.13, -0.065]} rotation={[1.15, 0, 0]} castShadow>
          <torusGeometry args={[0.08, 0.042, 12, 24]} />
          <meshStandardMaterial color={colors.clothes} roughness={0.92} />
        </mesh>
        {[-0.028, 0.028].map((x) => (
          <group key={x}>
            <mesh position={[x, 1.055, 0.135]} rotation={[0.2, 0, 0]}>
              <cylinderGeometry args={[0.005, 0.005, 0.11, 6]} />
              <meshStandardMaterial color="#f3efe6" />
            </mesh>
            <mesh position={[x, 0.997, 0.146]}>
              <sphereGeometry args={[0.009, 8, 8]} />
              <meshStandardMaterial color="#f3efe6" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.8, 0.142]} rotation={[0.05, 0, 0]} castShadow>
          <boxGeometry args={[0.17, 0.08, 0.016]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.685, 0]}>
          <cylinderGeometry args={[0.146, 0.144, 0.035, 28]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.95} />
        </mesh>
      </group>
    );
  }
  if (kind === "sweater") {
    return (
      <group>
        <mesh position={[0, 1.14, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.056, 0.02, 10, 24]} />
          <meshStandardMaterial color={colors.clothesDark} roughness={0.97} />
        </mesh>
        {[0.68, 0.705].map((y) => (
          <mesh key={y} position={[0, y, 0]}>
            <cylinderGeometry args={[0.146, 0.144, 0.018, 28]} />
            <meshStandardMaterial color={colors.clothesDark} roughness={0.97} />
          </mesh>
        ))}
        <mesh position={[0, 0.95, 0]}>
          <cylinderGeometry args={[0.158, 0.157, 0.03, 28]} />
          <meshStandardMaterial color="#c24a22" roughness={0.95} />
        </mesh>
      </group>
    );
  }
  // 半袖T
  return (
    <mesh position={[0, 1.14, 0.004]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <torusGeometry args={[0.055, 0.011, 8, 24]} />
      <meshStandardMaterial color={colors.clothesDark} roughness={0.88} />
    </mesh>
  );
}

/** すっきりしたスニーカー（白いアッパーに服の色のライン、グレーの靴底） */
function Sneaker({ accent }: { accent: string }) {
  return (
    <group position={[0, 0, 0.03]}>
      <mesh position={[0, 0.012, 0]} scale={[0.82, 0.5, 1.6]} castShadow>
        <sphereGeometry args={[0.062, 20, 14]} />
        <meshStandardMaterial color="#f4f1ea" roughness={0.75} />
      </mesh>
      <mesh position={[0, -0.016, 0.004]} scale={[0.85, 1, 1.62]} castShadow>
        <cylinderGeometry args={[0.062, 0.062, 0.018, 22]} />
        <meshStandardMaterial color="#8f8a82" roughness={0.9} />
      </mesh>
      <mesh position={[0.05, 0.012, -0.01]} rotation={[0, Math.PI / 2, 0]} scale={[1.6, 0.35, 1]}>
        <torusGeometry args={[0.03, 0.006, 6, 16, Math.PI]} />
        <meshStandardMaterial color={accent} roughness={0.7} />
      </mesh>
      <mesh position={[-0.05, 0.012, -0.01]} rotation={[0, -Math.PI / 2, 0]} scale={[1.6, 0.35, 1]}>
        <torusGeometry args={[0.03, 0.006, 6, 16, Math.PI]} />
        <meshStandardMaterial color={accent} roughness={0.7} />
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
        <meshStandardMaterial color={skin} roughness={0.78} />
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
    eyes === "almond" ? [0.95, 0.72, 0.3] : eyes === "sharp" ? [0.9, 0.6, 0.3] : [0.72, 0.95, 0.3];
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
                <mesh position={[0.008, 0.012, 0.011]}>
                  <sphereGeometry args={[0.0075, 10, 10]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                {eyes === "almond" || eyes === "sharp" ? (
                  <mesh position={[0, 0.026, 0.006]} rotation={[0, 0, Math.PI / 2 + s * (eyes === "sharp" ? -0.25 : -0.08)]}>
                    <capsuleGeometry args={[0.006, 0.05, 4, 10]} />
                    <meshStandardMaterial color={ink} roughness={0.5} />
                  </mesh>
                ) : null}
              </group>
            )}
            {/* 眉 */}
            <mesh position={[x, browY, browZ + 0.004]} rotation={[0, rot[1], s * -browTilt + Math.PI / 2]}>
              <capsuleGeometry args={[0.0075, 0.05, 4, 10]} />
              <meshStandardMaterial color={browColor} roughness={0.7} />
            </mesh>
            {/* ほお */}
            <mesh position={[s * cheekX, cheekY, cheekZ + 0.001]} rotation={surfaceRotation(s * cheekX, cheekZ)} scale={[1.3, 0.8, 0.2]}>
              <sphereGeometry args={[0.032, 14, 10]} />
              <meshStandardMaterial color="#f29aa8" transparent opacity={0.18} roughness={0.9} />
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
          <torusGeometry args={[0.026, 0.0055, 8, 22, Math.PI]} />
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
