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
 * GeoGuessr 風:
 * - 頭が大きく顔が正面ではっきり見える
 * - 胴体は短いカプセル、手足はまるい
 * - 遠くからでもシルエットが読める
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
    }),
    [look],
  );

  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    if (walking) {
      const swing = Math.sin(t * 10) * 0.65;
      if (leftLeg.current) leftLeg.current.rotation.x = swing;
      if (rightLeg.current) rightLeg.current.rotation.x = -swing;
      if (leftArm.current) leftArm.current.rotation.x = -swing * 0.75;
      if (rightArm.current) rightArm.current.rotation.x = swing * 0.75;
      group.current.position.y = position[1] + Math.abs(Math.sin(t * 10)) * 0.05;
    } else {
      if (leftLeg.current) leftLeg.current.rotation.x = 0;
      if (rightLeg.current) rightLeg.current.rotation.x = 0;
      // keep outward Z from JSX; only nudge X slightly at rest
      if (leftArm.current) leftArm.current.rotation.x = 0.08;
      if (rightArm.current) rightArm.current.rotation.x = 0.08;
      group.current.position.y = position[1] + Math.sin(t * 2) * 0.015;
    }
  });

  return (
    <group
      ref={group}
      position={position}
      rotation={[0, FACING_YAW[facing], 0]}
      scale={scale}
    >
      {/* legs — short rounded */}
      <group ref={leftLeg} position={[-0.13, 0.28, 0]}>
        <mesh position={[0, -0.1, 0]} castShadow>
          <capsuleGeometry args={[0.09, 0.08, 4, 10]} />
          <meshStandardMaterial color={colors.pants} roughness={0.88} />
        </mesh>
        <mesh position={[0, -0.22, 0.04]} castShadow>
          <sphereGeometry args={[0.1, 12, 12]} />
          <meshStandardMaterial color="#2a2420" roughness={0.9} />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.13, 0.28, 0]}>
        <mesh position={[0, -0.1, 0]} castShadow>
          <capsuleGeometry args={[0.09, 0.08, 4, 10]} />
          <meshStandardMaterial color={colors.pants} roughness={0.88} />
        </mesh>
        <mesh position={[0, -0.22, 0.04]} castShadow>
          <sphereGeometry args={[0.1, 12, 12]} />
          <meshStandardMaterial color="#2a2420" roughness={0.9} />
        </mesh>
      </group>

      {/* bean torso */}
      <mesh position={[0, 0.52, 0]} castShadow>
        <capsuleGeometry args={[0.26, 0.22, 6, 14]} />
        <meshStandardMaterial color={colors.clothes} roughness={0.82} />
      </mesh>
      {/* shoulder mass — overlaps torso + sleeve so no floating gap */}
      <mesh position={[-0.2, 0.7, 0]} castShadow>
        <sphereGeometry args={[0.14, 14, 14]} />
        <meshStandardMaterial color={colors.clothes} roughness={0.82} />
      </mesh>
      <mesh position={[0.2, 0.7, 0]} castShadow>
        <sphereGeometry args={[0.14, 14, 14]} />
        <meshStandardMaterial color={colors.clothes} roughness={0.82} />
      </mesh>
      {look.clothes.includes("hoodie") ? (
        <mesh position={[0, 0.72, -0.02]} castShadow>
          <torusGeometry args={[0.2, 0.07, 8, 18]} />
          <meshStandardMaterial color={colors.clothes} roughness={0.82} />
        </mesh>
      ) : null}

      {/* arms — sleeve starts inside shoulder ball; -Z left / +Z right opens outward */}
      <group ref={leftArm} position={[-0.22, 0.68, 0]} rotation={[0.12, 0, -0.5]}>
        <mesh position={[0, -0.12, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.18, 4, 10]} />
          <meshStandardMaterial color={colors.clothes} roughness={0.82} />
        </mesh>
        <Hand side="left" skin={colors.skin} />
      </group>
      <group ref={rightArm} position={[0.22, 0.68, 0]} rotation={[0.12, 0, 0.5]}>
        <mesh position={[0, -0.12, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.18, 4, 10]} />
          <meshStandardMaterial color={colors.clothes} roughness={0.82} />
        </mesh>
        <Hand side="right" skin={colors.skin} />
      </group>

      {/* oversized head — GeoGuessr readable face */}
      <mesh position={[0, 0.98, 0]} castShadow>
        <sphereGeometry args={[0.34, 22, 22]} />
        <meshStandardMaterial color={colors.skin} roughness={0.62} />
      </mesh>

      <HairMesh look={look} color={colors.hair} />
      <Face look={look} />

      {/* blush */}
      <mesh position={[-0.18, 0.9, 0.26]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color="#f4a0a8" transparent opacity={0.4} />
      </mesh>
      <mesh position={[0.18, 0.9, 0.26]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color="#f4a0a8" transparent opacity={0.4} />
      </mesh>
    </group>
  );
}

function HairMesh({ look, color }: { look: AvatarLook; color: string }) {
  if (look.hair === "spiky") {
    return (
      <group position={[0, 1.18, 0]}>
        {[-0.14, -0.05, 0.05, 0.14].map((x, i) => (
          <mesh key={i} position={[x, 0.06, -0.02]} rotation={[0.1, 0, x * 0.9]} castShadow>
            <coneGeometry args={[0.08, 0.26, 6]} />
            <meshStandardMaterial color={color} roughness={0.85} />
          </mesh>
        ))}
        <mesh position={[0, -0.08, -0.02]} castShadow>
          <sphereGeometry args={[0.33, 16, 16]} />
          <meshStandardMaterial color={color} roughness={0.85} />
        </mesh>
      </group>
    );
  }
  if (look.hair === "bun") {
    return (
      <group>
        <mesh position={[0, 1.16, -0.04]} castShadow>
          <sphereGeometry args={[0.34, 16, 16]} />
          <meshStandardMaterial color={color} roughness={0.85} />
        </mesh>
        <mesh position={[0, 1.4, -0.06]} castShadow>
          <sphereGeometry args={[0.14, 14, 14]} />
          <meshStandardMaterial color={color} roughness={0.85} />
        </mesh>
      </group>
    );
  }
  if (look.hair === "long" || look.hair === "curly") {
    return (
      <group>
        <mesh position={[0, 1.16, -0.03]} castShadow>
          <sphereGeometry args={[0.345, 16, 16]} />
          <meshStandardMaterial color={color} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.78, -0.12]} castShadow>
          <sphereGeometry args={[0.28, 14, 14]} />
          <meshStandardMaterial color={color} roughness={0.85} />
        </mesh>
        {look.hair === "curly"
          ? [-0.2, 0, 0.2].map((x) => (
              <mesh key={x} position={[x, 1.22, 0.1]} castShadow>
                <sphereGeometry args={[0.1, 12, 12]} />
                <meshStandardMaterial color={color} roughness={0.85} />
              </mesh>
            ))
          : null}
      </group>
    );
  }
  if (look.hair === "bob") {
    return (
      <group>
        <mesh position={[0, 1.12, 0]} castShadow>
          <sphereGeometry args={[0.35, 16, 16]} />
          <meshStandardMaterial color={color} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.92, 0]} castShadow>
          <cylinderGeometry args={[0.33, 0.36, 0.28, 16]} />
          <meshStandardMaterial color={color} roughness={0.85} />
        </mesh>
      </group>
    );
  }
  // short — cap over top/back, forehead clear for face
  return (
    <group>
      <mesh position={[0, 1.18, -0.04]} castShadow>
        <sphereGeometry args={[0.33, 16, 16]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.08, -0.12]} castShadow>
        <sphereGeometry args={[0.3, 14, 14]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
    </group>
  );
}

function Face({ look }: { look: AvatarLook }) {
  const eyeY = 1.0;
  const eyeZ = 0.3;
  const sleepy = look.eyes === "sleepy";
  const whiteScale: [number, number, number] = sleepy
    ? [1.35, 0.42, 1]
    : look.eyes === "almond"
      ? [1.25, 0.72, 1]
      : look.eyes === "sharp"
        ? [1.35, 0.68, 1]
        : [1, 1, 1];
  const pupilR = sleepy
    ? 0.028
    : look.eyes === "almond"
      ? 0.036
      : look.eyes === "sharp"
        ? 0.032
        : 0.042;
  const pupilY = sleepy
    ? eyeY - 0.012
    : eyeY + (look.eyes === "sharp" ? 0.012 : 0);

  return (
    <group>
      {/* eye whites — scale encodes round / almond / sharp / sleepy silhouette */}
      <mesh position={[-0.11, eyeY, eyeZ]} scale={whiteScale}>
        <sphereGeometry args={[0.075, 14, 14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.35} />
      </mesh>
      <mesh position={[0.11, eyeY, eyeZ]} scale={whiteScale}>
        <sphereGeometry args={[0.075, 14, 14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.35} />
      </mesh>

      {/* heavy upper lids for sleepy */}
      {sleepy ? (
        <>
          <mesh position={[-0.11, eyeY + 0.018, eyeZ + 0.04]} scale={[1.15, 0.55, 0.7]}>
            <sphereGeometry args={[0.07, 12, 12]} />
            <meshStandardMaterial color="#1a1410" roughness={0.55} />
          </mesh>
          <mesh position={[0.11, eyeY + 0.018, eyeZ + 0.04]} scale={[1.15, 0.55, 0.7]}>
            <sphereGeometry args={[0.07, 12, 12]} />
            <meshStandardMaterial color="#1a1410" roughness={0.55} />
          </mesh>
        </>
      ) : null}

      {/* pupils */}
      <mesh position={[-0.11, pupilY, eyeZ + 0.05]}>
        <sphereGeometry args={[pupilR, 12, 12]} />
        <meshStandardMaterial color="#1a1410" roughness={0.4} />
      </mesh>
      <mesh position={[0.11, pupilY, eyeZ + 0.05]}>
        <sphereGeometry args={[pupilR, 12, 12]} />
        <meshStandardMaterial color="#1a1410" roughness={0.4} />
      </mesh>
      {/* highlights */}
      <mesh position={[-0.095, pupilY + 0.01, eyeZ + 0.08]}>
        <sphereGeometry args={[sleepy ? 0.01 : 0.015, 8, 8]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0.125, pupilY + 0.01, eyeZ + 0.08]}>
        <sphereGeometry args={[sleepy ? 0.01 : 0.015, 8, 8]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>

      {/* nose */}
      <mesh position={[0, 0.92, 0.32]}>
        <sphereGeometry
          args={[look.nose === "button" ? 0.045 : look.nose === "straight" ? 0.032 : 0.028, 10, 10]}
        />
        <meshStandardMaterial color="#d4a07a" roughness={0.7} />
      </mesh>

      {/* mouth */}
      {look.mouth === "open" ? (
        <mesh position={[0, 0.82, 0.3]}>
          <sphereGeometry args={[0.04, 10, 10]} />
          <meshStandardMaterial color="#6b2b1a" />
        </mesh>
      ) : look.mouth === "grin" ? (
        <mesh position={[0, 0.82, 0.3]} rotation={[0.2, 0, 0]}>
          <boxGeometry args={[0.14, 0.045, 0.03]} />
          <meshStandardMaterial color="#f7a8b8" />
        </mesh>
      ) : look.mouth === "neutral" ? (
        <mesh position={[0, 0.82, 0.3]}>
          <boxGeometry args={[0.09, 0.018, 0.02]} />
          <meshStandardMaterial color="#6b2b1a" />
        </mesh>
      ) : (
        // torus half-arc defaults open downward; flip so it reads as a smile
        <mesh position={[0, 0.805, 0.3]} rotation={[Math.PI + 0.35, 0, 0]}>
          <torusGeometry args={[0.05, 0.012, 8, 16, Math.PI]} />
          <meshStandardMaterial color="#6b2b1a" />
        </mesh>
      )}
    </group>
  );
}

/** 手のひら + 親指 + 4指（球ではなく手の形） */
function Hand({ side, skin }: { side: "left" | "right"; skin: string }) {
  const mirror = side === "left" ? -1 : 1;
  return (
    <group position={[0, -0.26, 0.02]} rotation={[0.35, 0, mirror * 0.05]}>
      {/* wrist */}
      <mesh position={[0, 0.04, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.04, 0.04, 10]} />
        <meshStandardMaterial color={skin} roughness={0.68} />
      </mesh>
      {/* palm */}
      <mesh position={[0, -0.02, 0.01]} castShadow>
        <boxGeometry args={[0.1, 0.09, 0.04]} />
        <meshStandardMaterial color={skin} roughness={0.68} />
      </mesh>
      {/* thumb */}
      <mesh
        position={[mirror * 0.06, -0.01, 0.025]}
        rotation={[0.5, 0, mirror * 0.85]}
        castShadow
      >
        <capsuleGeometry args={[0.018, 0.045, 3, 8]} />
        <meshStandardMaterial color={skin} roughness={0.68} />
      </mesh>
      {/* fingers */}
      {[
        { x: -0.034, len: 0.045 },
        { x: -0.012, len: 0.055 },
        { x: 0.01, len: 0.055 },
        { x: 0.032, len: 0.042 },
      ].map((f, i) => (
        <mesh
          key={i}
          position={[f.x, -0.085, 0.01]}
          rotation={[0.35, 0, 0]}
          castShadow
        >
          <capsuleGeometry args={[0.014, f.len, 3, 8]} />
          <meshStandardMaterial color={skin} roughness={0.68} />
        </mesh>
      ))}
    </group>
  );
}
