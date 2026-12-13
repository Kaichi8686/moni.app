"use client";

import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";

/** 部屋の壁の高さ（WarehouseRoom3D / OfficeInteriorScene と同じ値） */
const WALL_H = 2.2;
/** 壁の厚みの半分。この分だけ内側の面で判定する */
const WALL_HALF_T = 0.07;
/** 壁の上端ぎりぎりを避けるための余白 */
const TOP_MARGIN = 0.12;

type Fit = {
  position: [number, number, number];
  lookAt: [number, number, number];
};

/**
 * カメラからの光線が、部屋の中（床・奥の壁・左右の壁）に当たるか。
 * 壁の上を越える光線や、床の手前の外に出る光線は「外が見える」ので false。
 */
function rayHitsInterior(
  o: THREE.Vector3,
  d: THREE.Vector3,
  hw: number,
  hd: number,
): boolean {
  const top = WALL_H - TOP_MARGIN;
  const ix = hw - WALL_HALF_T;
  const iz = -hd + WALL_HALF_T;
  let best = Infinity;
  let ok = false;
  const consider = (t: number, valid: boolean) => {
    if (t > 1e-4 && t < best) {
      best = t;
      ok = valid;
    }
  };
  // 床
  if (d.y < 0) {
    const t = -o.y / d.y;
    const x = o.x + d.x * t;
    const z = o.z + d.z * t;
    if (Math.abs(x) <= ix && z >= iz && z <= hd) consider(t, true);
  }
  // 奥の壁
  if (d.z < 0) {
    const t = (iz - o.z) / d.z;
    const x = o.x + d.x * t;
    const y = o.y + d.y * t;
    if (Math.abs(x) <= ix && y >= 0) consider(t, y <= top);
  }
  // 左右の壁
  for (const sx of [-1, 1]) {
    const wx = sx * ix;
    if (d.x * sx > 0) {
      const t = (wx - o.x) / d.x;
      const y = o.y + d.y * t;
      const z = o.z + d.z * t;
      if (z >= iz && z <= hd && y >= 0) consider(t, y <= top);
    }
  }
  return ok;
}

/**
 * 画面の縦横比に合わせて、画角の四辺がすべて部屋の内側に収まる
 * いちばん引いたカメラ位置を探す（外の背景が映らないようにする）。
 */
export function fitInteriorCamera({
  width,
  depth,
  aspect,
  fovDeg,
  pitchDeg,
}: {
  width: number;
  depth: number;
  aspect: number;
  fovDeg: number;
  pitchDeg: number;
}): Fit {
  const hw = width / 2;
  const hd = depth / 2;
  const pitch = THREE.MathUtils.degToRad(pitchDeg);
  const tanV = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2);
  const tanH = tanV * Math.max(0.2, aspect);
  const back = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
  const fwd = back.clone().negate();
  const up = new THREE.Vector3(0, Math.cos(pitch), -Math.sin(pitch));
  const right = new THREE.Vector3(1, 0, 0);

  // 画角の縁をなぞるサンプル点（NDC）
  const samples: [number, number][] = [];
  const N = 8;
  for (let i = 0; i <= N; i += 1) {
    const s = -1 + (2 * i) / N;
    samples.push([s, 1], [s, -1], [1, s], [-1, s]);
  }
  const dirs = samples.map(([u, v]) =>
    fwd
      .clone()
      .addScaledVector(right, u * tanH)
      .addScaledVector(up, v * tanV)
      .normalize(),
  );

  const o = new THREE.Vector3();
  const fits = (target: THREE.Vector3, dist: number) => {
    o.copy(target).addScaledVector(back, dist);
    return dirs.every((d) => rayHitsInterior(o, d, hw, hd));
  };

  let bestDist = -1;
  let bestTarget = new THREE.Vector3(0, 0, 0);
  for (let tz = -hd + 0.5; tz <= hd; tz += 0.25) {
    for (const ty of [0, 0.4, 0.8]) {
      const target = new THREE.Vector3(0, ty, tz);
      let lo = 0.3;
      let hi = Math.max(width, depth) * 3;
      if (!fits(target, lo)) continue;
      for (let k = 0; k < 24; k += 1) {
        const mid = (lo + hi) / 2;
        if (fits(target, mid)) lo = mid;
        else hi = mid;
      }
      if (lo > bestDist) {
        bestDist = lo;
        bestTarget = target;
      }
    }
  }

  if (bestDist < 0) {
    // 念のためのフォールバック：部屋の真ん中を上から見る
    return { position: [0, WALL_H - 0.3, hd - 0.3], lookAt: [0, 0, -hd * 0.2] };
  }
  const pos = bestTarget.clone().addScaledVector(back, bestDist);
  return {
    position: [pos.x, pos.y, pos.z],
    lookAt: [bestTarget.x, bestTarget.y, bestTarget.z],
  };
}

/** 部屋の中だけが映るようにカメラを合わせる */
export function RoomInteriorCamera({
  width,
  depth,
  fov,
  pitchDeg,
}: {
  width: number;
  depth: number;
  fov: number;
  pitchDeg: number;
}) {
  const getState = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const aspect = size.height > 0 ? size.width / size.height : 1;
  const fit = useMemo(
    () => fitInteriorCamera({ width, depth, aspect, fovDeg: fov, pitchDeg }),
    [width, depth, aspect, fov, pitchDeg],
  );
  useLayoutEffect(() => {
    const camera = getState().camera as THREE.PerspectiveCamera;
    camera.fov = fov;
    camera.position.set(...fit.position);
    camera.lookAt(new THREE.Vector3(...fit.lookAt));
    camera.updateProjectionMatrix();
  }, [getState, fit, fov]);
  return null;
}
