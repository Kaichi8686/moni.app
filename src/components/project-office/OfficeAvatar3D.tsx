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

/** どうぶつの森風: 大きな頭・短い手足・まるっこいシルエット */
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
      const swing = Math.sin(t * 9) * 0.55;
      if (leftLeg.current) leftLeg.current.rotation.x = swing;
      if (rightLeg.current) rightLeg.current.rotation.x = -swing;
      if (leftArm.current) leftArm.current.rotation.x = -swing * 0.65;
      if (rightArm.current) rightArm.current.rotation.x = swing * 0.65;
      group.current.position.y = position[1] + Math.abs(Math.sin(t * 9)) * 0.04;
    } else {
      if (leftLeg.current) leftLeg.current.rotation.x = 0;
      if (rightLeg.current) rightLeg.current.rotation.x = 0;
      if (leftArm.current) leftArm.current.rotation.x = 0.08;
      if (rightArm.current) rightArm.current.rotation.x = -0.08;
      group.current.position.y = position[1] + Math.sin(t * 2.2) * 0.012;
    }
  });

  return (
    <group
      ref={group}
      position={position}
      rotation={[0, FACING_YAW[facing], 0]}
      scale={scale}
    >
      {/* stubby legs */}
      <group ref={leftLeg} position={[-0.11, 0.22, 0]}>
        <mesh position={[0, -0.08, 0]} castShadow>
          <capsuleGeometry args={[0.08, 0.1, 4, 8]} />
          <meshStandardMaterial color={colors.pants} roughness={0.9} />
        </mesh>
        <mesh position={[0, -0.18, 0.05]} castShadow>
          <sphereGeometry args={[0.09, 10, 10]} />
          <meshStandardMaterial color="#3f3a36" roughness={0.85} />
        </mesh>
      </group>
      <group ref={rightLeg} position={[0.11, 0.22, 0]}>
        <mesh position={[0, -0.08, 0]} castShadow>
          <capsuleGeometry args={[0.08, 0.1, 4, 8]} />
          <meshStandardMaterial color={colors.pants} roughness={0.9} />
        </mesh>
        <mesh position={[0, -0.18, 0.05]} castShadow>
          <sphereGeometry args={[0.09, 10, 10]} />
          <meshStandardMaterial color="#3f3a36" roughness={0.85} />
        </mesh>
      </group>

      {/* round torso */}
      <mesh position={[0, 0.42, 0]} castShadow>
        <sphereGeometry args={[0.28, 16, 16]} />
        <meshStandardMaterial color={colors.clothes} roughness={0.88} />
      </mesh>
      {look.clothes.includes("hoodie") ? (
        <mesh position={[0, 0.58, -0.02]} castShadow>
          <torusGeometry args={[0.18, 0.06, 8, 16]} />
          <meshStandardMaterial color={colors.clothes} />
        </mesh>
      ) : null}

      {/* arms */}
      <group ref={leftArm} position={[-0.3, 0.48, 0]}>
        <mesh position={[0, -0.1, 0]} castShadow>
          <capsuleGeometry args={[0.07, 0.12, 4, 8]} />
          <meshStandardMaterial color={colors.clothes} />
        </mesh>
        <mesh position={[0, -0.22, 0]} castShadow>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshStandardMaterial color={colors.skin} />
        </mesh>
      </group>
      <group ref={rightArm} position={[0.3, 0.48, 0]}>
        <mesh position={[0, -0.1, 0]} castShadow>
          <capsuleGeometry args={[0.07, 0.12, 4, 8]} />
          <meshStandardMaterial color={colors.clothes} />
        </mesh>
        <mesh position={[0, -0.22, 0]} castShadow>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshStandardMaterial color={colors.skin} />
        </mesh>
      </group>

      {/* oversized head */}
      <mesh position={[0, 0.82, 0]} castShadow>
        <sphereGeometry args={[0.3, 18, 18]} />
        <meshStandardMaterial color={colors.skin} roughness={0.75} />
      </mesh>

      <HairMesh look={look} color={colors.hair} />
      <Eyes look={look} />
      <Nose look={look} skin={colors.skin} />
      <Mouth look={look} />

      {/* soft cheek blush */}
      <mesh position={[-0.16, 0.76, 0.22]} rotation={[0, 0, 0.2]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color="#f8a0a8" transparent opacity={0.35} />
      </mesh>
      <mesh position={[0.16, 0.76, 0.22]} rotation={[0, 0, -0.2]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial color="#f8a0a8" transparent opacity={0.35} />
      </mesh>
    </group>
  );
}

function HairMesh({ look, color }: { look: AvatarLook; color: string }) {
  if (look.hair === "spiky") {
    return (
      <group position={[0, 1.0, 0]}>
        {[-0.12, 0, 0.12].map((x, i) => (
          <mesh key={i} position={[x, 0.08, -0.02]} rotation={[0.15, 0, x * 1.1]} castShadow>
            <coneGeometry args={[0.07, 0.22, 6]} />
            <meshStandardMaterial color={color} />
          </mesh>
        ))}
        <mesh position={[0, -0.02, 0]} castShadow>
          <sphereGeometry args={[0.3, 14, 14]} />
          <meshStandardMaterial color={color} />
        </mesh>
      </group>
    );
  }
  if (look.hair === "bun") {
    return (
      <group>
        <mesh position={[0, 0.98, -0.02]} castShadow>
          <sphereGeometry args={[0.31, 14, 14]} />
          <meshStandardMaterial color={color} />
        </mesh>
        <mesh position={[0, 1.2, -0.05]} castShadow>
          <sphereGeometry args={[0.12, 12, 12]} />
          <meshStandardMaterial color={color} />
        </mesh>
      </group>
    );
  }
  if (look.hair === "long" || look.hair === "curly") {
    return (
      <group>
        <mesh position={[0, 0.98, -0.02]} castShadow>
          <sphereGeometry args={[0.31, 14, 14]} />
          <meshStandardMaterial color={color} />
        </mesh>
        <mesh position={[0, 0.62, -0.1]} castShadow>
          <sphereGeometry args={[0.26, 12, 12]} />
          <meshStandardMaterial color={color} />
        </mesh>
        {look.hair === "curly"
          ? [-0.18, 0, 0.18].map((x) => (
              <mesh key={x} position={[x, 1.05, 0.08]} castShadow>
                <sphereGeometry args={[0.09, 10, 10]} />
                <meshStandardMaterial color={color} />
              </mesh>
            ))
          : null}
      </group>
    );
  }
  if (look.hair === "bob") {
    return (
      <group>
        <mesh position={[0, 0.95, 0]} castShadow>
          <sphereGeometry args={[0.32, 14, 14]} />
          <meshStandardMaterial color={color} />
        </mesh>
        <mesh position={[0, 0.78, 0]} castShadow>
          <cylinderGeometry args={[0.3, 0.32, 0.22, 14]} />
          <meshStandardMaterial color={color} />
        </mesh>
      </group>
    );
  }
  return (
    <mesh position={[0, 0.98, -0.03]} castShadow>
      <sphereGeometry args={[0.305, 14, 14]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function Eyes({ look }: { look: AvatarLook }) {
  const y = 0.84;
  const z = 0.26;
  if (look.eyes === "sleepy") {
    return (
      <group>
        <mesh position={[-0.09, y, z]} rotation={[0, 0, 0.15]}>
          <boxGeometry args={[0.08, 0.015, 0.02]} />
          <meshStandardMaterial color="#2b211c" />
        </mesh>
        <mesh position={[0.09, y, z]} rotation={[0, 0, -0.15]}>
          <boxGeometry args={[0.08, 0.015, 0.02]} />
          <meshStandardMaterial color="#2b211c" />
        </mesh>
      </group>
    );
  }
  const r = look.eyes === "almond" ? 0.045 : look.eyes === "sharp" ? 0.04 : 0.05;
  return (
    <group>
      <mesh position={[-0.09, y, z]}>
        <sphereGeometry args={[r, 12, 12]} />
        <meshStandardMaterial color="#2b211c" />
      </mesh>
      <mesh position={[0.09, y, z]}>
        <sphereGeometry args={[r, 12, 12]} />
        <meshStandardMaterial color="#2b211c" />
      </mesh>
      <mesh position={[-0.075, y + 0.015, z + 0.03]}>
        <sphereGeometry args={[0.015, 8, 8]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0.105, y + 0.015, z + 0.03]}>
        <sphereGeometry args={[0.015, 8, 8]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

function Nose({ look, skin }: { look: AvatarLook; skin: string }) {
  const size = look.nose === "button" ? 0.045 : look.nose === "straight" ? 0.032 : 0.028;
  return (
    <mesh position={[0, 0.78, 0.28]}>
      <sphereGeometry args={[size, 10, 10]} />
      <meshStandardMaterial color={skin} />
    </mesh>
  );
}

function Mouth({ look }: { look: AvatarLook }) {
  if (look.mouth === "open") {
    return (
      <mesh position={[0, 0.7, 0.27]}>
        <sphereGeometry args={[0.035, 10, 10]} />
        <meshStandardMaterial color="#7c2d12" />
      </mesh>
    );
  }
  if (look.mouth === "grin") {
    return (
      <mesh position={[0, 0.7, 0.27]} rotation={[0.25, 0, 0]}>
        <boxGeometry args={[0.12, 0.04, 0.025]} />
        <meshStandardMaterial color="#fda4af" />
      </mesh>
    );
  }
  if (look.mouth === "neutral") {
    return (
      <mesh position={[0, 0.7, 0.27]}>
        <boxGeometry args={[0.08, 0.015, 0.015]} />
        <meshStandardMaterial color="#7c2d12" />
      </mesh>
    );
  }
  return (
    <mesh position={[0, 0.69, 0.27]} rotation={[0.4, 0, 0]}>
      <torusGeometry args={[0.045, 0.01, 8, 14, Math.PI]} />
      <meshStandardMaterial color="#7c2d12" />
    </mesh>
  );
}
