"use client";

import { useMemo, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { AvatarNameTag } from "@/components/project-office/AvatarNameTag";
import { OfficeAvatar3D } from "@/components/project-office/OfficeAvatar3D";
import { OfficeInteriorScene } from "@/components/project-office/OfficeInteriorScene";
import { AVATAR_SCALE, OfficeWorkers, officePeople } from "@/components/project-office/OfficeWorkers";
import type { OfficePlayer } from "@/lib/project-office/officePlayer";
import type { AvatarLook, ExpansionStage, OfficePresenceMeta, ProjectOfficeState } from "@/lib/project-office/types";
import { OfficeWorkerSim, type OutingOrder, type WorkerMotion } from "@/lib/project-office/workerSim";

const FOV = 52;
const MAX_FOV = 74;
/** 縦長の画面でも、横にこれだけは映るように縦の画角を広げる */
const MIN_HORIZONTAL_FOV = 42;

const nobodyOut = (): { id: string | null; order: OutingOrder } => ({ id: null, order: "inside" });

function fovFor(aspect: number) {
  const tanH = Math.tan(THREE.MathUtils.degToRad(MIN_HORIZONTAL_FOV) / 2);
  const needed = THREE.MathUtils.radToDeg(2 * Math.atan(tanH / aspect));
  return THREE.MathUtils.clamp(needed, FOV, MAX_FOV);
}

/** 自分のアバターを、後ろからついていくカメラで見ながら歩く */
export function OfficeWalkView({
  player,
  still,
  office,
  stage,
  self,
  peers,
  labelLayer,
}: {
  player: OfficePlayer;
  /** 視差効果を減らす設定のとき：ほかの人を勝手に歩き回らせない */
  still: boolean;
  office: ProjectOfficeState;
  stage: ExpansionStage;
  self?: { look: AvatarLook; displayName?: string } | null;
  peers: OfficePresenceMeta[];
  labelLayer?: RefObject<HTMLDivElement | null>;
}) {
  const [sim] = useState(() => new OfficeWorkerSim());
  const people = useMemo(() => officePeople(stage, null, peers), [stage, peers]);

  return (
    <>
      <color attach="background" args={["#3f4a45"]} />
      <PlayerDriver
        player={player}
        getOthers={() => people.flatMap((p) => sim.motionOf(p.id) ?? [])}
      />
      <OfficeInteriorScene
        office={office}
        isDoorOpen={() => sim.isDoorInUse()}
        onFloorTap={(x, z) => player.walkTo(x, z)}
      >
        <OfficeWorkers
          sim={sim}
          stage={stage}
          placedItems={office.placedItems}
          people={people}
          getOuting={nobodyOut}
          onCamera
          stayPut={still}
          labelLayer={labelLayer}
        />
        {self ? (
          <>
            <OfficeAvatar3D look={self.look} scale={AVATAR_SCALE} getMotion={() => player.motion} />
            {self.displayName ? (
              <PlayerNameTag player={player} labelLayer={labelLayer}>
                {self.displayName}
              </PlayerNameTag>
            ) : null}
          </>
        ) : null}
      </OfficeInteriorScene>
      <ContactShadows
        position={[0, 0.01, 0]}
        opacity={0.25}
        scale={[stage.width, stage.height]}
        blur={2.2}
        far={1.8}
        resolution={256}
        color="#6b5344"
      />
    </>
  );
}

/** アバターを動かし、カメラを合わせる。ほかの描画より先に済ませて、ずれて震えないようにする */
function PlayerDriver({ player, getOthers }: { player: OfficePlayer; getOthers: () => WorkerMotion[] }) {
  const getState = useThree((s) => s.get);
  useFrame((_, delta) => {
    player.step(Math.min(delta, 0.1), getOthers());
    const { camera, size } = getState();
    if (!(camera instanceof THREE.PerspectiveCamera) || size.height <= 0) return;
    const view = player.cameraView();
    camera.position.set(view.position.x, view.position.y, view.position.z);
    camera.lookAt(view.target.x, view.target.y, view.target.z);
    const fov = fovFor(size.width / size.height);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }, -1);
  return null;
}

function PlayerNameTag({
  player,
  labelLayer,
  children,
}: {
  player: OfficePlayer;
  labelLayer?: RefObject<HTMLDivElement | null>;
  children: string;
}) {
  const [group, setGroup] = useState<THREE.Group | null>(null);
  useFrame(() => {
    group?.position.set(player.motion.x, 1.72, player.motion.z);
  }, -1);
  return (
    <group ref={setGroup}>
      <AvatarNameTag labelLayer={labelLayer} className="bg-orange-500/90 font-bold">
        {children}
      </AvatarNameTag>
    </group>
  );
}
