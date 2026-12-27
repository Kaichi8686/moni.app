"use client";

/** どうぶつの森風の、角の丸いおもちゃっぽい形をつくる部品 */
import { RoundedBox } from "@react-three/drei";

export type V3 = [number, number, number];

export function Block({
  p,
  s,
  c,
  r,
  rot,
  glow,
  castShadow = true,
}: {
  p: V3;
  s: V3;
  c: string;
  r?: number;
  rot?: V3;
  glow?: number;
  castShadow?: boolean;
}) {
  const radius = Math.min(r ?? 0.03, Math.min(...s) * 0.45);
  return (
    <RoundedBox args={s} radius={radius} smoothness={3} position={p} rotation={rot} castShadow={castShadow} receiveShadow>
      <meshStandardMaterial color={c} roughness={0.85} emissive={glow ? c : "#000000"} emissiveIntensity={glow ?? 0} />
    </RoundedBox>
  );
}

export function Cyl({
  p,
  r,
  h,
  c,
  rot,
  rTop,
  seg = 18,
  castShadow = true,
}: {
  p: V3;
  r: number;
  h: number;
  c: string;
  rot?: V3;
  rTop?: number;
  seg?: number;
  castShadow?: boolean;
}) {
  return (
    <mesh position={p} rotation={rot} castShadow={castShadow} receiveShadow>
      <cylinderGeometry args={[rTop ?? r, r, h, seg]} />
      <meshStandardMaterial color={c} roughness={0.8} />
    </mesh>
  );
}

export function Ball({ p, r, c, s, rot }: { p: V3; r: number; c: string; s?: V3; rot?: V3 }) {
  return (
    <mesh position={p} scale={s} rotation={rot} castShadow receiveShadow>
      <sphereGeometry args={[r, 18, 14]} />
      <meshStandardMaterial color={c} roughness={0.9} />
    </mesh>
  );
}
