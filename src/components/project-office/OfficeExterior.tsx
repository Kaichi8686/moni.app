"use client";

import { useMemo, useRef, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { AvatarNameTag } from "@/components/project-office/AvatarNameTag";
import { OfficeAvatar3D } from "@/components/project-office/OfficeAvatar3D";
import { OfficeBuilding3D } from "@/components/project-office/OfficeBuilding3D";
import type { OfficePerson } from "@/components/project-office/OfficeWorkers";
import {
  Clouds,
  GROUND_Y,
  Taxi,
  Town,
  WALKER_LOOKS,
  Walker,
  WalkerFigure,
} from "@/components/project-office/StreetTown";
import {
  buildingEntrance,
  entrancePath,
  pathLength,
  pointOnPath,
  type BuildingEntrance,
} from "@/lib/project-office/officeShots";
import type { ExpansionStage } from "@/lib/project-office/types";
import type { WorkerMotion } from "@/lib/project-office/workerSim";

/** となりの区画までの間隔 */
const LOT_SPACING = 4.6;
/** 通行人やタクシーが行き来する範囲（原点から左右） */
const STREET_RANGE = 7.5;
/** 建物に対するアバターの大きさ（部屋の中の縮尺から、街の縮尺へ） */
const AVATAR_SCALE = 0.33;
const WALK_SPEED = 0.6;
/** 出る人が歩き出すまでの秒数 */
const LEAVE_DELAY_S = 0.8;
/** 入る人が玄関に着く時刻（秒） */
const ARRIVE_AT_S = 6;

/** 1人ぶんの出入り。t はカットが始まってからの秒数 */
type Crossing = { direction: "in" | "out"; side: -1 | 1; delay: number };

type Step = { x: number; y: number; z: number; yaw: number; walking: boolean; inside: boolean };

function crossingAt(entrance: BuildingEntrance, { direction, side, delay }: Crossing, t: number): Step {
  const path = entrancePath(entrance, side, STREET_RANGE);
  const total = pathLength(path);
  const toDoor = pathLength(path.slice(0, entrance.inside.length + 1));
  // 建物の中からの距離。入る人は、玄関に着く時刻から逆算した所から歩き始める
  const raw =
    direction === "out"
      ? (t - LEAVE_DELAY_S - delay) * WALK_SPEED
      : toDoor + (ARRIVE_AT_S + delay - t) * WALK_SPEED;
  const s = THREE.MathUtils.clamp(raw, 0, total);
  const p = pointOnPath(path, s);
  // 少し先を見て向きを決めると、角をなめらかに曲がる
  const ahead = pointOnPath(path, direction === "out" ? Math.max(s, 0) + 0.12 : s - 0.12);
  const dx = ahead.x - p.x;
  const dz = ahead.z - p.z;
  const still = Math.hypot(dx, dz) < 1e-3;
  return {
    ...p,
    yaw: still ? (direction === "out" ? 0 : Math.PI) : Math.atan2(dx, dz),
    walking: raw > 0 && raw < total,
    inside: s < toDoor - entrance.hideDepth,
  };
}

/** 誰かが玄関を通っているか（ドアの開け閉めに使う） */
function isEntranceInUse(entrance: BuildingEntrance, crossings: Crossing[], t: number) {
  return crossings.some((c) => {
    const s = crossingAt(entrance, c, t);
    return s.walking && Math.hypot(s.x - entrance.x, s.z - entrance.doorZ) < 0.45;
  });
}

/**
 * 建物の外観と、まわりの通り。
 * 部屋から出てきた人（commuter）が玄関を出入りし、入れ違いに来客も出入りする。
 */
export function OfficeExterior({
  stage,
  projectId,
  direction,
  cycle,
  commuter,
  getShotTime,
  onCamera,
  labelLayer,
}: {
  stage: ExpansionStage;
  projectId: string;
  /** このカットで commuter が出るのか、戻るのか */
  direction: "in" | "out";
  cycle: number;
  commuter: OfficePerson | null;
  getShotTime: () => number;
  onCamera: boolean;
  labelLayer?: RefObject<HTMLDivElement | null>;
}) {
  const entrance = useMemo(() => buildingEntrance(stage), [stage]);
  const side = cycle % 2 === 0 ? 1 : -1;
  const commute = useMemo<Crossing>(() => ({ direction, side, delay: 0 }), [direction, side]);
  // 来客は、出る人と入れ違いに反対側から来て、戻る人より先に帰っていく
  const visit = useMemo<Crossing>(
    () => ({ direction: direction === "out" ? "in" : "out", side: side === 1 ? -1 : 1, delay: 0 }),
    [direction, side],
  );

  return (
    <group position={[0, -GROUND_Y, 0]}>
      <ambientLight intensity={0.85} />
      <hemisphereLight args={["#fff6dc", "#b8b0a2", 0.55]} />
      <directionalLight position={[5, 8, 6]} intensity={1.15} color="#fff1d6" />
      <directionalLight position={[-4, 3, -2]} intensity={0.35} color="#a8d4ff" />

      <Clouds />
      <Town centerIndex={0} spacing={LOT_SPACING} />
      {WALKER_LOOKS.slice(0, 3).map((look, i) => (
        <Walker key={i} look={look} seed={i} range={STREET_RANGE} />
      ))}
      <Taxi range={STREET_RANGE} />

      <group position={[0, GROUND_Y, 0]}>
        <OfficeBuilding3D
          expansionLevel={stage.level}
          projectId={projectId}
          isDoorOpen={() => isEntranceInUse(entrance, [commute, visit], getShotTime())}
        />
        {/* おとなりのビル */}
        {[-2, -1, 1, 2].map((lot) => (
          <group key={lot} position={[lot * LOT_SPACING, 0, 0]}>
            <OfficeBuilding3D expansionLevel={Math.abs(lot) === 1 ? 1 : 2} projectId={`${projectId}:${lot}`} />
          </group>
        ))}
        {entrance.panel ? (
          <EntranceDoor entrance={entrance} panel={entrance.panel} crossings={[commute, visit]} getShotTime={getShotTime} />
        ) : null}
        <Visitor entrance={entrance} crossing={visit} look={cycle} getShotTime={getShotTime} />
        {commuter ? (
          <Commuter
            key={commuter.id}
            person={commuter}
            entrance={entrance}
            crossing={commute}
            getShotTime={getShotTime}
            onCamera={onCamera}
            labelLayer={labelLayer}
          />
        ) : null}
      </group>
    </group>
  );
}

function Commuter({
  person,
  entrance,
  crossing,
  getShotTime,
  onCamera,
  labelLayer,
}: {
  person: OfficePerson;
  entrance: BuildingEntrance;
  crossing: Crossing;
  getShotTime: () => number;
  onCamera: boolean;
  labelLayer?: RefObject<HTMLDivElement | null>;
}) {
  const root = useRef<THREE.Group>(null);
  const tag = useRef<HTMLDivElement>(null);
  const motion = useRef<WorkerMotion>({ x: 0, z: 0, yaw: 0, pose: "stand" });

  useFrame(() => {
    const step = crossingAt(entrance, crossing, getShotTime());
    const hidden = step.inside;
    root.current?.position.set(step.x, step.y, step.z);
    motion.current.yaw = step.yaw;
    motion.current.pose = step.walking ? "walk" : "stand";
    motion.current.hidden = hidden;
    if (tag.current) tag.current.style.visibility = onCamera && !hidden ? "visible" : "hidden";
  });

  return (
    <group ref={root}>
      <group scale={AVATAR_SCALE}>
        <OfficeAvatar3D look={person.look} getMotion={() => motion.current} />
      </group>
      {person.displayName ? (
        <AvatarNameTag
          position={[0, 0.62, 0]}
          labelLayer={labelLayer}
          tagRef={tag}
          className={person.isSelf ? "bg-orange-500/90 font-bold" : "bg-black/50 font-medium"}
        >
          {person.displayName}
        </AvatarNameTag>
      ) : null}
    </group>
  );
}

/** 建物を訪ねてくる人（名前なし） */
function Visitor({
  entrance,
  crossing,
  look,
  getShotTime,
}: {
  entrance: BuildingEntrance;
  crossing: Crossing;
  look: number;
  getShotTime: () => number;
}) {
  const root = useRef<THREE.Group>(null);
  const walking = useRef(false);
  useFrame(() => {
    const g = root.current;
    if (!g) return;
    const step = crossingAt(entrance, crossing, getShotTime());
    walking.current = step.walking;
    g.position.set(step.x, step.y, step.z);
    g.rotation.y = step.yaw;
    g.visible = !step.inside;
  });
  return (
    <group ref={root} scale={0.9}>
      <WalkerFigure
        look={WALKER_LOOKS[3 + (look % 2)]!}
        getSwing={() => (walking.current ? Math.sin(getShotTime() * 9) : 0)}
      />
    </group>
  );
}

/** 人が通るときだけ、扉が横に開いて中の明かりが見える */
function EntranceDoor({
  entrance,
  panel,
  crossings,
  getShotTime,
}: {
  entrance: BuildingEntrance;
  panel: { w: number; h: number };
  crossings: Crossing[];
  getShotTime: () => number;
}) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    const mesh = ref.current;
    if (!mesh) return;
    const near = isEntranceInUse(entrance, crossings, getShotTime());
    const k = THREE.MathUtils.damp(mesh.scale.x, near ? 1 : 0, 9, delta);
    mesh.visible = k > 0.02;
    mesh.scale.x = Math.max(0.001, k);
    mesh.position.x = entrance.x - (panel.w / 2) * (1 - k);
  });
  return (
    <mesh ref={ref} position={[entrance.x, entrance.sill + panel.h / 2, entrance.doorZ - 0.01]}>
      <planeGeometry args={[panel.w, panel.h]} />
      <meshStandardMaterial color="#ffe2a0" emissive="#ffd48a" emissiveIntensity={0.6} />
    </mesh>
  );
}
