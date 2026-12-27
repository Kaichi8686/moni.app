"use client";

import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import * as THREE from "three";
import { NYC_BUILDING_HEIGHT } from "@/components/project-office/NycBuildings3D";
import { buildingEntrance, type OfficeShot } from "@/lib/project-office/officeShots";
import type { ExpansionStage } from "@/lib/project-office/types";

/** 部屋のいちばん奥の床の隅より、どれだけ下に画面の中心を置くか */
const LOOK_BELOW_FAR_CORNER_DEG = 6.5;
/** 壁からの距離 */
const MOUNT_GAP = 0.32;
/** 外観カメラの縦の画角 */
const STREET_FOV = 34;

type View = { position: THREE.Vector3; target: THREE.Vector3; fov: number };

/** 横の画角を決めて、画面の縦横比から縦の画角を出す（縦横比が変わっても横に映る範囲は同じ） */
function verticalFov(hFovDeg: number, aspect: number) {
  const tanH = Math.tan(THREE.MathUtils.degToRad(hFovDeg) / 2);
  return THREE.MathUtils.radToDeg(2 * Math.atan(tanH / aspect));
}

/** 部屋の右の壁ぎわ、上の隅に取り付けたカメラ。yawDeg は左の壁（-x）を 0、手前（+z）を正とする向き */
function roomView(stage: ExpansionStage, corner: "front" | "back", yawDeg: number, hFovDeg: number, aspect: number): View {
  const { width, height: depth } = stage;
  // カメラの高さは天井とは別に決める（天井を上げても見え方は変えない）
  const y = 2.58 + stage.level * 0.35;
  const z = depth / 2 - MOUNT_GAP;
  const position = new THREE.Vector3(width / 2 - MOUNT_GAP, y, corner === "front" ? z : -z);
  // 広さが違っても、奥の隅が画面の上のほうに来るように見下ろす
  const farCorner = Math.hypot(width - MOUNT_GAP, depth - MOUNT_GAP);
  const pitch = Math.atan(y / farCorner) + THREE.MathUtils.degToRad(LOOK_BELOW_FAR_CORNER_DEG);
  const yaw = THREE.MathUtils.degToRad(yawDeg);
  const target = position.clone().add(new THREE.Vector3(-Math.cos(yaw), -Math.tan(pitch), Math.sin(yaw)));
  return { position, target, fov: verticalFov(hFovDeg, aspect) };
}

/** 通りの向かいから建物を見るカメラ。azimuthDeg は正面を 0、右を正とする */
function streetView(target: THREE.Vector3, distance: number, azimuthDeg: number, elevationDeg: number): View {
  const az = THREE.MathUtils.degToRad(azimuthDeg);
  const el = THREE.MathUtils.degToRad(elevationDeg);
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  return { position: target.clone().addScaledVector(dir, distance), target, fov: STREET_FOV };
}

function viewForShot(shot: OfficeShot, stage: ExpansionStage, aspect: number): View {
  switch (shot) {
    case "room":
      // 狭い倉庫では人が小さくなりすぎないよう、少し寄る
      return roomView(stage, "front", -45, stage.level <= 0 ? 74 : 82, aspect);
    case "room-door":
      return roomView(stage, "back", 35, 82, aspect);
    case "street": {
      // 建物のてっぺんまで入る距離
      const h = NYC_BUILDING_HEIGHT[Math.min(4, stage.level)]!;
      const tanV = Math.tan(THREE.MathUtils.degToRad(STREET_FOV) / 2);
      const distance = Math.max(5.4, (h + 1.1) / (2 * tanV));
      return streetView(new THREE.Vector3(0, h * 0.44, 0.4), distance, -24, 11);
    }
    case "entrance": {
      const e = buildingEntrance(stage);
      return streetView(new THREE.Vector3(e.x, 0.48, e.doorZ), 3.9, 15, 11);
    }
  }
}

/** カットごとに決まった位置から映す、動かないカメラ */
export function OfficeFeedCamera({ shot, stage }: { shot: OfficeShot; stage: ExpansionStage }) {
  const getState = useThree((s) => s.get);
  const size = useThree((s) => s.size);

  useLayoutEffect(() => {
    const camera = getState().camera;
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    if (size.width <= 0 || size.height <= 0) return;
    const view = viewForShot(shot, stage, size.width / size.height);
    camera.fov = view.fov;
    camera.near = 0.05;
    camera.far = 60;
    camera.position.copy(view.position);
    camera.lookAt(view.target);
    camera.updateProjectionMatrix();
  }, [getState, size.width, size.height, stage, shot]);

  return null;
}
