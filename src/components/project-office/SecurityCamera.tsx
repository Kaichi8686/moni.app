"use client";

import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import * as THREE from "three";

/** 部屋のいちばん奥の床の隅より、どれだけ下に画面の中心を置くか */
const LOOK_BELOW_FAR_CORNER_DEG = 6.5;
/** 壁からの距離 */
const MOUNT_GAP = 0.32;

/**
 * 部屋の右手前の上の隅に取り付けた、動かない広角カメラ。
 * 画面の縦横比が変わっても、横に映る範囲は同じにする。
 */
export function SecurityCamera({
  width,
  depth,
  height,
  hFovDeg,
}: {
  width: number;
  depth: number;
  /** カメラの高さ。天井の高さとは別に決める（天井を上げても見え方は変えない） */
  height: number;
  /** 横の画角。90度未満なら、カメラの付いた右と手前の壁が画面をふさがない */
  hFovDeg: number;
}) {
  const getState = useThree((s) => s.get);
  const size = useThree((s) => s.size);

  useLayoutEffect(() => {
    const camera = getState().camera;
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    if (size.width <= 0 || size.height <= 0) return;
    const aspect = size.width / size.height;
    const tanH = Math.tan(THREE.MathUtils.degToRad(hFovDeg) / 2);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tanH / aspect));
    camera.near = 0.05;
    camera.far = 60;
    camera.position.set(width / 2 - MOUNT_GAP, height, depth / 2 - MOUNT_GAP);
    // 隅から45度の向きで見下ろす。広さが違っても、奥の隅が画面の上のほうに来るようにする
    const farCorner = Math.hypot(width - MOUNT_GAP, depth - MOUNT_GAP);
    const pitch =
      Math.atan(camera.position.y / farCorner) + THREE.MathUtils.degToRad(LOOK_BELOW_FAR_CORNER_DEG);
    camera.lookAt(
      camera.position.x - Math.SQRT1_2,
      camera.position.y - Math.tan(pitch),
      camera.position.z - Math.SQRT1_2,
    );
    camera.updateProjectionMatrix();
  }, [getState, size.width, size.height, width, depth, height, hFovDeg]);

  return null;
}
