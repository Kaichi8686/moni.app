"use client";

import { useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { useReducedMotion } from "framer-motion";
import * as THREE from "three";
import { AvatarNameTag } from "@/components/project-office/AvatarNameTag";
import { OfficeAvatar3D } from "@/components/project-office/OfficeAvatar3D";
import { Block } from "@/components/project-office/ToyPrimitives";
import { deskForStage } from "@/lib/project-office/furnitureSlots";
import type {
  AvatarLook,
  ExpansionStage,
  OfficePresenceMeta,
  PlacedOfficeItem,
} from "@/lib/project-office/types";
import {
  OfficeWorkerSim,
  type WorkerInput,
  type WorkerMotion,
  type WorkerPose,
} from "@/lib/project-office/workerSim";

const AVATAR_SCALE = 1.05;

type Person = WorkerInput & {
  look: AvatarLook;
  displayName?: string;
  isSelf: boolean;
};

/** 部屋の中を自分で動き回って作業する人たち */
export function OfficeWorkers({
  stage,
  placedItems,
  self,
  peers,
  labelLayer,
}: {
  stage: ExpansionStage;
  placedItems: PlacedOfficeItem[];
  self?: { look: AvatarLook; displayName?: string; userId?: string } | null;
  peers: OfficePresenceMeta[];
  labelLayer?: RefObject<HTMLDivElement | null>;
}) {
  const [sim] = useState(() => new OfficeWorkerSim());
  const reducedMotion = useReducedMotion() ?? false;

  const people = useMemo<Person[]>(() => {
    const list: Person[] = [];
    if (self) {
      list.push({ id: self.userId ?? "self", look: self.look, displayName: self.displayName, isSelf: true });
    }
    for (const p of peers) {
      if (self?.userId && p.userId === self.userId) continue;
      list.push({
        id: p.userId,
        look: p.avatarLook,
        displayName: p.displayName,
        isSelf: false,
        // オフィスに入って操作している人は、実際の位置に合わせる
        remote: p.controlling
          ? { x: p.x - stage.width / 2 + 0.5, z: p.y - stage.height / 2 + 0.5, facing: p.facing }
          : null,
      });
    }
    return list;
  }, [self, peers, stage]);

  useFrame((_, delta) => {
    sim.sync(stage, placedItems, people);
    // 画面外から戻ったときに一気に進まないようにする
    sim.step(Math.min(delta, 0.1), reducedMotion);
  });

  const deskTop = deskForStage(stage);

  return (
    <>
      {people.map((person) => (
        <Worker
          key={person.id}
          person={person}
          getMotion={() => sim.motionOf(person.id)}
          deskTopY={deskTop.topY}
          labelLayer={labelLayer}
        />
      ))}
    </>
  );
}

/** 姿勢ごとの、ノートPCの高さと体からの距離 */
function laptopPlace(pose: WorkerPose, deskTopY: number): { y: number; ahead: number } | null {
  if (pose === "type") return { y: deskTopY + 0.005, ahead: 0.46 };
  if (pose === "floor") return { y: 0.15, ahead: 0.34 };
  if (pose === "sofa") return { y: 0.6, ahead: 0.32 };
  return null;
}

function Worker({
  person,
  getMotion,
  deskTopY,
  labelLayer,
}: {
  person: Person;
  getMotion: () => WorkerMotion | undefined;
  deskTopY: number;
  labelLayer?: RefObject<HTMLDivElement | null>;
}) {
  const label = useRef<THREE.Group>(null);
  const laptop = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const m = getMotion();
    if (!m) return;
    if (label.current) {
      const y = m.pose === "floor" ? 1.05 : 1.72;
      label.current.position.set(m.x, THREE.MathUtils.damp(label.current.position.y, y, 8, delta), m.z);
    }
    const pc = laptop.current;
    if (pc) {
      // 座って落ち着いたら開き、立つときにしまう
      const place = laptopPlace(m.pose, deskTopY);
      const scale = THREE.MathUtils.damp(pc.scale.x, place ? 1 : 0, place ? 6 : 18, delta);
      pc.visible = scale > 0.03;
      pc.scale.setScalar(Math.max(0.001, scale));
      if (place) {
        pc.position.set(m.x + Math.sin(m.yaw) * place.ahead, place.y, m.z + Math.cos(m.yaw) * place.ahead);
        pc.rotation.y = m.yaw;
      }
    }
  });

  return (
    <>
      <OfficeAvatar3D look={person.look} scale={AVATAR_SCALE} getMotion={getMotion} />
      <group ref={laptop} scale={0.001}>
        <Laptop />
      </group>
      {person.displayName ? (
        <group ref={label} position={[0, 1.72, 0]}>
          <AvatarNameTag
            labelLayer={labelLayer}
            className={person.isSelf ? "bg-orange-500/90 font-bold" : "bg-black/50 font-medium"}
          >
            {person.displayName}
          </AvatarNameTag>
        </group>
      ) : null}
    </>
  );
}

/** ノートPC（使う人は -z 側に座る） */
function Laptop() {
  return (
    <group>
      <Block p={[0, 0.01, 0]} s={[0.36, 0.02, 0.25]} c="#c9ced4" r={0.008} />
      <Block p={[0, 0.021, 0.02]} s={[0.3, 0.004, 0.13]} c="#3c4148" />
      <group position={[0, 0.02, 0.125]} rotation={[0.3, 0, 0]}>
        <Block p={[0, 0.12, 0]} s={[0.36, 0.24, 0.014]} c="#c9ced4" r={0.006} />
        <mesh position={[0, 0.12, -0.009]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.325, 0.205]} />
          <meshStandardMaterial color="#dcecff" emissive="#9cc8ff" emissiveIntensity={0.7} />
        </mesh>
      </group>
    </group>
  );
}
