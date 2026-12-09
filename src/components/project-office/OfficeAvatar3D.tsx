"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import {
  clothesHex,
  hairHex,
  pantsHex,
  skinHex,
} from "@/lib/project-office/avatarLooks";
import type { AvatarLook } from "@/lib/project-office/types";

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
  const matProps = { color: skin, roughness: 0.52, metalness: 0.02 };
  const blushProps = { color: "#f2a8b0", transparent: true, opacity: 0.3 };

  // 主球体スケール（あつ森チャートの差を誇張して見分けやすく）
  const main: [number, number, number] =
    shape === "round"
      ? [1.02, 1.0, 1.0]
      : shape === "oval"
        ? [0.9, 1.18, 0.94]
        : shape === "square"
          ? [1.14, 0.94, 1.04]
          : shape === "heart"
            ? [1.1, 1.05, 1.0]
            : shape === "long"
              ? [0.84, 1.28, 0.9]
              : shape === "triangle"
                ? [1.0, 1.08, 0.98]
                : shape === "diamond"
                  ? [0.92, 1.12, 0.96]
                  : shape === "plump"
                    ? [1.22, 0.98, 1.14]
                    : [1, 1, 1];

  return (
    <group>
      <mesh position={[0, 1.28, 0]} scale={main} castShadow>
        <sphereGeometry args={[0.26, 36, 36]} />
        <meshStandardMaterial {...matProps} />
      </mesh>

      {/* 下半分のブレンド球（大きく重ねてシームを消す） */}
      {shape === "round" ? (
        <mesh position={[0, 1.16, 0.02]} scale={[0.98, 0.82, 0.95]} castShadow>
          <sphereGeometry args={[0.22, 28, 28]} />
          <meshStandardMaterial {...matProps} />
        </mesh>
      ) : null}

      {shape === "oval" ? (
        <mesh position={[0, 1.12, 0.02]} scale={[0.78, 1.0, 0.82]} castShadow>
          <sphereGeometry args={[0.21, 28, 28]} />
          <meshStandardMaterial {...matProps} />
        </mesh>
      ) : null}

      {shape === "square" ? (
        <>
          {/* 横に広い・底がやや平たいが角は丸い */}
          <mesh position={[0, 1.14, 0.01]} scale={[1.2, 0.7, 1.05]} castShadow>
            <sphereGeometry args={[0.22, 28, 28]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0, 1.06, 0.01]} scale={[1.15, 0.45, 1.0]} castShadow>
            <sphereGeometry args={[0.2, 24, 24]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
        </>
      ) : null}

      {shape === "heart" ? (
        <>
          {/* こめかみ広め → 顎は細く尖る */}
          <mesh position={[-0.12, 1.32, 0]} scale={[0.85, 0.75, 0.8]} castShadow>
            <sphereGeometry args={[0.12, 20, 20]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0.12, 1.32, 0]} scale={[0.85, 0.75, 0.8]} castShadow>
            <sphereGeometry args={[0.12, 20, 20]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0, 1.1, 0.03]} scale={[0.62, 0.95, 0.7]} castShadow>
            <sphereGeometry args={[0.18, 24, 24]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0, 1.0, 0.04]} scale={[0.35, 0.7, 0.45]} castShadow>
            <sphereGeometry args={[0.14, 20, 20]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
        </>
      ) : null}

      {shape === "long" ? (
        <mesh position={[0, 1.1, 0.02]} scale={[0.72, 1.2, 0.78]} castShadow>
          <sphereGeometry args={[0.2, 28, 28]} />
          <meshStandardMaterial {...matProps} />
        </mesh>
      ) : null}

      {shape === "triangle" ? (
        <>
          {/* 額は普通、顎幅はハートより広い逆三角 */}
          <mesh position={[0, 1.14, 0.02]} scale={[1.05, 0.75, 0.95]} castShadow>
            <sphereGeometry args={[0.2, 26, 26]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0, 1.04, 0.03]} scale={[0.7, 0.7, 0.72]} castShadow>
            <sphereGeometry args={[0.16, 22, 22]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
        </>
      ) : null}

      {shape === "diamond" ? (
        <>
          {/* 頬骨が一番広いひし形 */}
          <mesh position={[-0.14, 1.22, 0.02]} scale={[0.9, 0.8, 0.85]} castShadow>
            <sphereGeometry args={[0.11, 20, 20]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0.14, 1.22, 0.02]} scale={[0.9, 0.8, 0.85]} castShadow>
            <sphereGeometry args={[0.11, 20, 20]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0, 1.08, 0.03]} scale={[0.55, 0.95, 0.65]} castShadow>
            <sphereGeometry args={[0.16, 24, 24]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0, 0.99, 0.04]} scale={[0.32, 0.65, 0.42]} castShadow>
            <sphereGeometry args={[0.12, 18, 18]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
        </>
      ) : null}

      {shape === "plump" ? (
        <>
          {/* ふっくら：頬を内側に食い込ませて一体に見せる */}
          <mesh position={[-0.12, 1.18, 0.04]} scale={[1.05, 0.95, 1.0]} castShadow>
            <sphereGeometry args={[0.14, 24, 24]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0.12, 1.18, 0.04]} scale={[1.05, 0.95, 1.0]} castShadow>
            <sphereGeometry args={[0.14, 24, 24]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
          <mesh position={[0, 1.12, 0.03]} scale={[1.1, 0.8, 1.0]} castShadow>
            <sphereGeometry args={[0.22, 28, 28]} />
            <meshStandardMaterial {...matProps} />
          </mesh>
        </>
      ) : null}

      <mesh
        position={[
          shape === "plump" ? -0.16 : -0.12,
          shape === "long" ? 1.18 : 1.2,
          0.2,
        ]}
      >
        <sphereGeometry args={[shape === "plump" ? 0.048 : 0.034, 10, 10]} />
        <meshStandardMaterial {...blushProps} />
      </mesh>
      <mesh
        position={[
          shape === "plump" ? 0.16 : 0.12,
          shape === "long" ? 1.18 : 1.2,
          0.2,
        ]}
      >
        <sphereGeometry args={[shape === "plump" ? 0.048 : 0.034, 10, 10]} />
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

  // short — チャート同様の共通髪型（面長でも頭頂を覆う）
  const tall = look.faceShape === "long" || look.faceShape === "oval";
  return (
    <group>
      <mesh position={[0, tall ? 1.42 : 1.36, -0.05]} castShadow>
        <sphereGeometry args={[tall ? 0.29 : 0.275, 22, 22]} />
        <meshStandardMaterial {...mat} />
      </mesh>
      <mesh position={[0, tall ? 1.3 : 1.24, 0.1]} scale={[1.1, 0.36, 0.5]} castShadow>
        <sphereGeometry args={[0.16, 14, 14]} />
        <meshStandardMaterial {...mat} />
      </mesh>
      <mesh position={[-0.19, tall ? 1.28 : 1.24, -0.02]} castShadow>
        <sphereGeometry args={[0.095, 12, 12]} />
        <meshStandardMaterial {...mat} />
      </mesh>
      <mesh position={[0.19, tall ? 1.28 : 1.24, -0.02]} castShadow>
        <sphereGeometry args={[0.095, 12, 12]} />
        <meshStandardMaterial {...mat} />
      </mesh>
      <mesh position={[0, tall ? 1.24 : 1.18, -0.15]} scale={[1, 0.75, 0.85]} castShadow>
        <sphereGeometry args={[0.14, 14, 14]} />
        <meshStandardMaterial {...mat} />
      </mesh>
    </group>
  );
}

function Face({ look, skin }: { look: AvatarLook; skin: string }) {
  // 面長は目・口をやや下げ、尖り顎は口を下げる（写真チャート準拠）
  const longish = look.faceShape === "long";
  const pointed =
    look.faceShape === "heart" ||
    look.faceShape === "triangle" ||
    look.faceShape === "diamond";
  const eyeY = longish ? 1.3 : 1.32;
  const eyeZ = look.faceShape === "plump" ? 0.26 : 0.24;
  const mouthY = longish ? 1.08 : pointed ? 1.1 : look.faceShape === "plump" ? 1.16 : 1.125;
  const noseY = longish ? 1.2 : pointed ? 1.22 : 1.24;
  const sleepy = look.eyes === "sleepy";
  const whiteScale: [number, number, number] =
    look.eyes === "almond"
      ? [1.28, 0.7, 1]
      : look.eyes === "sharp"
        ? [1.38, 0.64, 1]
        : [1, 1, 1];
  const pupilR =
    look.eyes === "almond" ? 0.034 : look.eyes === "sharp" ? 0.03 : 0.04;
  const pupilY = eyeY + (look.eyes === "sharp" ? 0.01 : 0);
  const noseTint = shadeHex(skin, -0.08);

  return (
    <group>
      {sleepy ? (
        <>
          <mesh position={[-0.1, eyeY, eyeZ + 0.04]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.012, 0.065, 6, 12]} />
            <meshStandardMaterial color="#1a1410" roughness={0.4} />
          </mesh>
          <mesh position={[0.1, eyeY, eyeZ + 0.04]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.012, 0.065, 6, 12]} />
            <meshStandardMaterial color="#1a1410" roughness={0.4} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[-0.1, eyeY, eyeZ]} scale={whiteScale}>
            <sphereGeometry args={[0.07, 16, 16]} />
            <meshStandardMaterial color="#ffffff" roughness={0.28} />
          </mesh>
          <mesh position={[0.1, eyeY, eyeZ]} scale={whiteScale}>
            <sphereGeometry args={[0.07, 16, 16]} />
            <meshStandardMaterial color="#ffffff" roughness={0.28} />
          </mesh>
          <mesh position={[-0.1, pupilY, eyeZ + 0.045]}>
            <sphereGeometry args={[pupilR, 14, 14]} />
            <meshStandardMaterial color="#14110f" roughness={0.25} metalness={0.1} />
          </mesh>
          <mesh position={[0.1, pupilY, eyeZ + 0.045]}>
            <sphereGeometry args={[pupilR, 14, 14]} />
            <meshStandardMaterial color="#14110f" roughness={0.25} metalness={0.1} />
          </mesh>
          <mesh position={[-0.085, pupilY + 0.014, eyeZ + 0.075]}>
            <sphereGeometry args={[0.014, 8, 8]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0.115, pupilY + 0.014, eyeZ + 0.075]}>
            <sphereGeometry args={[0.014, 8, 8]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          {/* brow shadow for sharp / almond */}
          {look.eyes === "sharp" || look.eyes === "almond" ? (
            <>
              <mesh
                position={[-0.1, eyeY + 0.055, eyeZ + 0.02]}
                rotation={[0, 0, look.eyes === "sharp" ? 0.25 : 0.08]}
              >
                <capsuleGeometry args={[0.008, 0.07, 4, 8]} />
                <meshStandardMaterial color="#1a1410" roughness={0.6} />
              </mesh>
              <mesh
                position={[0.1, eyeY + 0.055, eyeZ + 0.02]}
                rotation={[0, 0, look.eyes === "sharp" ? -0.25 : -0.08]}
              >
                <capsuleGeometry args={[0.008, 0.07, 4, 8]} />
                <meshStandardMaterial color="#1a1410" roughness={0.6} />
              </mesh>
            </>
          ) : null}
        </>
      )}

      {/* nose */}
      <mesh
        position={[0, noseY, eyeZ + 0.01]}
        scale={
          look.nose === "straight"
            ? [0.7, 1.35, 0.9]
            : look.nose === "button"
              ? [1.25, 1.1, 1.15]
              : [1, 1, 1]
        }
      >
        <sphereGeometry args={[look.nose === "button" ? 0.038 : 0.026, 12, 12]} />
        <meshStandardMaterial color={noseTint} roughness={0.55} />
      </mesh>

      {/* mouth */}
      {look.mouth === "open" ? (
        <mesh position={[0, mouthY, eyeZ]}>
          <sphereGeometry args={[0.035, 12, 12]} />
          <meshStandardMaterial color="#5a2418" roughness={0.5} />
        </mesh>
      ) : look.mouth === "grin" ? (
        <mesh position={[0, mouthY - 0.005, eyeZ]} rotation={[0.15, 0, 0]}>
          <capsuleGeometry args={[0.028, 0.08, 4, 10]} />
          <meshStandardMaterial color="#e8899a" roughness={0.55} />
        </mesh>
      ) : look.mouth === "neutral" ? (
        <mesh position={[0, mouthY, eyeZ]}>
          <capsuleGeometry args={[0.008, 0.06, 4, 8]} />
          <meshStandardMaterial color="#5a2418" />
        </mesh>
      ) : (
        <mesh position={[0, mouthY - 0.015, eyeZ]} rotation={[Math.PI + 0.32, 0, 0]}>
          <torusGeometry args={[0.045, 0.01, 8, 18, Math.PI]} />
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
