"use client";

import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import * as THREE from "three";

/** 部屋の壁の高さ（WarehouseRoom3D / OfficeInteriorScene と同じ値） */
const WALL_H = 2.2;

type Props = {
  width: number;
  depth: number;
  /** 台座の厚み（床の下にはみ出す分） */
  plinth: number;
  /** 正面から右へ回り込む角度 */
  azimuthDeg?: number;
  /** 見下ろす角度 */
  elevationDeg?: number;
  /** 四辺の余白（px） */
  padding?: { top: number; right: number; bottom: number; left: number };
};

/**
 * 部屋を外から斜め上に見下ろす等角（正投影）カメラ。
 * 画面の縦横比にかかわらず、台座ごと部屋全体がちょうど収まるようにズームと位置を合わせる。
 */
export function DollhouseCamera({
  width,
  depth,
  plinth,
  azimuthDeg = 34,
  elevationDeg = 33,
  padding = { top: 14, right: 14, bottom: 14, left: 14 },
}: Props) {
  const getState = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const { top, right, bottom, left } = padding;

  useLayoutEffect(() => {
    const camera = getState().camera;
    if (!(camera instanceof THREE.OrthographicCamera)) return;
    if (size.width <= 0 || size.height <= 0) return;

    const az = THREE.MathUtils.degToRad(azimuthDeg);
    const el = THREE.MathUtils.degToRad(elevationDeg);
    const dir = new THREE.Vector3(
      Math.sin(az) * Math.cos(el),
      Math.sin(el),
      Math.cos(az) * Math.cos(el),
    );
    const hw = width / 2 + 0.25;
    const hd = depth / 2 + 0.25;
    const center = new THREE.Vector3(0, (WALL_H - plinth) / 2, 0);

    const dist = Math.max(width, depth) * 4 + 20;
    camera.position.copy(center).addScaledVector(dir, dist);
    camera.up.set(0, 1, 0);
    camera.lookAt(center);
    camera.near = 0.1;
    camera.far = dist * 2 + 40;
    camera.updateMatrixWorld();

    // 箱の8隅をカメラ座標に写して、画面上の広がりを測る
    const inv = camera.matrixWorldInverse;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const x of [-hw, hw]) {
      for (const y of [-plinth, WALL_H + 0.25]) {
        for (const z of [-hd, hd]) {
          const p = new THREE.Vector3(x, y, z).applyMatrix4(inv);
          minX = Math.min(minX, p.x);
          maxX = Math.max(maxX, p.x);
          minY = Math.min(minY, p.y);
          maxY = Math.max(maxY, p.y);
        }
      }
    }
    const boxW = maxX - minX;
    const boxH = maxY - minY;
    const availW = Math.max(1, size.width - left - right);
    const availH = Math.max(1, size.height - top - bottom);
    const zoom = Math.min(availW / boxW, availH / boxH);

    // 余白の左右・上下差のぶん、箱の中心を画面の空き領域の中心へずらす
    const boxCx = (minX + maxX) / 2;
    const boxCy = (minY + maxY) / 2;
    const shiftX = boxCx - (left - right) / 2 / zoom;
    const shiftY = boxCy - (bottom - top) / 2 / zoom;
    const rightV = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const upV = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    camera.position.addScaledVector(rightV, shiftX).addScaledVector(upV, shiftY);

    camera.left = -size.width / 2;
    camera.right = size.width / 2;
    camera.top = size.height / 2;
    camera.bottom = -size.height / 2;
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }, [getState, size.width, size.height, width, depth, plinth, azimuthDeg, elevationDeg, top, right, bottom, left]);

  return null;
}
