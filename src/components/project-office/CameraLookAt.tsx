"use client";

import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import * as THREE from "three";

/** R3F カメラの注視点を固定する（全身／顔が画角に入るように） */
export function CameraLookAt({
  target = [0, 0.55, 0],
}: {
  target?: [number, number, number];
}) {
  const camera = useThree((s) => s.camera);
  const [x, y, z] = target;
  useLayoutEffect(() => {
    camera.lookAt(new THREE.Vector3(x, y, z));
    camera.updateProjectionMatrix();
  }, [camera, x, y, z]);
  return null;
}
