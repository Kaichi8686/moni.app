"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { OfficeExterior } from "@/components/project-office/OfficeExterior";
import { OfficeFeedCamera } from "@/components/project-office/OfficeFeedCamera";
import { OfficeInteriorScene } from "@/components/project-office/OfficeInteriorScene";
import { OfficeWorkers, officePeople } from "@/components/project-office/OfficeWorkers";
import {
  LEAVE_AFTER_S,
  OFFICE_SHOTS,
  SHOT_FADE_MS,
  SHOT_MS,
  isIndoorShot,
} from "@/lib/project-office/officeShots";
import type { AvatarLook, ExpansionStage, OfficePresenceMeta, ProjectOfficeState } from "@/lib/project-office/types";
import { OfficeWorkerSim, type OutingOrder } from "@/lib/project-office/workerSim";

/** 一定時間ごとに次のカットへ進む。切り替わる瞬間だけ covered（暗転）になる */
export function useShotCycle(running: boolean) {
  const [state, setState] = useState({ index: 0, covered: false });
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(
      () => setState((s) => (s.covered ? { index: s.index + 1, covered: false } : { ...s, covered: true })),
      state.covered ? SHOT_FADE_MS : SHOT_MS - SHOT_FADE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [running, state]);
  return state;
}

/** 室内と外観を、カットごとに切り替えて映す */
export function OfficeCameraFeed({
  shotIndex,
  still,
  office,
  stage,
  self,
  peers,
  labelLayer,
}: {
  shotIndex: number;
  /** 視差効果を減らす設定のとき：カットを切り替えず、人も歩き回らせない */
  still: boolean;
  office: ProjectOfficeState;
  stage: ExpansionStage;
  self?: { look: AvatarLook; displayName?: string; userId?: string } | null;
  peers: OfficePresenceMeta[];
  labelLayer?: RefObject<HTMLDivElement | null>;
}) {
  const [sim] = useState(() => new OfficeWorkerSim());
  const shot = OFFICE_SHOTS[shotIndex % OFFICE_SHOTS.length]!;
  const cycle = Math.floor(shotIndex / OFFICE_SHOTS.length);
  const indoor = isIndoorShot(shot);

  const people = useMemo(() => officePeople(stage, self, peers), [stage, self, peers]);
  // 外に出る人は、周回ごとに順番で交代する。部屋を操作している人は出さない
  const candidates = people.filter((p) => !p.remote);
  const commuter = candidates.length > 0 ? candidates[cycle % candidates.length]! : null;

  const clock = useRef({ index: -1, t: 0 });
  useFrame((_, delta) => {
    if (clock.current.index !== shotIndex) clock.current = { index: shotIndex, t: 0 };
    else clock.current.t += Math.min(delta, 0.1);
  });
  const getShotTime = () => (clock.current.index === shotIndex ? clock.current.t : 0);

  const getOuting = (): { id: string | null; order: OutingOrder } => {
    if (still || !commuter || shot === "room-door") return { id: null, order: "inside" };
    if (shot !== "room") return { id: commuter.id, order: "away" };
    return { id: commuter.id, order: getShotTime() > LEAVE_AFTER_S ? "leave" : "inside" };
  };

  return (
    <>
      <OfficeFeedCamera shot={shot} stage={stage} />

      {indoor ? <color attach="background" args={["#3f4a45"]} /> : <color attach="background" args={["#d3e8f6"]} />}
      {indoor ? null : <fog attach="fog" args={["#d9ebf7", 9, 30]} />}

      <group visible={indoor}>
        <OfficeInteriorScene office={office} securityCam isDoorOpen={() => sim.isDoorInUse()}>
          <OfficeWorkers
            sim={sim}
            stage={stage}
            placedItems={office.placedItems}
            people={people}
            getOuting={getOuting}
            onCamera={indoor}
            stayPut={still}
            labelLayer={labelLayer}
          />
        </OfficeInteriorScene>
      </group>

      {/* 外観は初めて映すときに作り、あとは隠しておくだけにする */}
      {shotIndex > 0 ? (
        <group visible={!indoor}>
          <OfficeExterior
            stage={stage}
            projectId={office.projectId}
            direction={shot === "entrance" ? "in" : "out"}
            cycle={cycle}
            commuter={commuter}
            getShotTime={getShotTime}
            onCamera={!indoor}
            labelLayer={labelLayer}
          />
        </group>
      ) : null}

      {indoor ? (
        <ContactShadows
          key="room"
          position={[0, 0.01, 0]}
          opacity={0.25}
          scale={[stage.width, stage.height]}
          blur={2.2}
          // 天井まで拾うと床全体が影になるので、人の背の高さまでにする
          far={1.8}
          resolution={256}
          color="#6b5344"
        />
      ) : (
        <ContactShadows
          key="street"
          position={[0, 0.02, 0]}
          opacity={0.32}
          scale={[14, 6]}
          blur={2.2}
          far={4}
          resolution={512}
          color="#4a4440"
        />
      )}
    </>
  );
}
