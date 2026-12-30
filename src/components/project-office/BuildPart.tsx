"use client";

import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import type { V3 } from "@/components/project-office/ToyPrimitives";

/** 建築がはじまってからの秒数を返す */
export type BuildClock = () => number;

/** rise: 地面から立ち上がる / drop: 上から降りてくる / pop: その場でふくらむ */
type Motion = "rise" | "drop" | "pop";

type Props = {
  /** 省くと完成した姿のまま（動かさない） */
  clock?: BuildClock;
  /** 動き出す時刻（秒） */
  at: number;
  /** 動く長さ（秒） */
  take?: number;
  motion: Motion;
  /** pop のときにふくらむ中心 */
  pivot?: V3;
  children: ReactNode;
};

const DROP_HEIGHT = 2.2;
const ORIGIN: V3 = [0, 0, 0];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** 少し行きすぎてから止まる */
function easeOutBack(t: number) {
  const c = 1.9;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
}

/** 建築アニメーションで、時間差で組み上がる部品 */
export function BuildPart({ clock, children, ...rest }: Props) {
  if (!clock) return <>{children}</>;
  return (
    <MovingPart clock={clock} {...rest}>
      {children}
    </MovingPart>
  );
}

function MovingPart({
  clock,
  at,
  take = 0.42,
  motion,
  pivot = ORIGIN,
  children,
}: Props & { clock: BuildClock }) {
  const ref = useRef<Group>(null);

  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const t = clamp01((clock() - at) / take);
    g.visible = t > 0;
    if (motion === "drop") {
      g.position.y = pivot[1] + (1 - t) ** 2 * DROP_HEIGHT;
      return;
    }
    const size = Math.max(0.01, easeOutBack(t));
    if (motion === "rise") g.scale.y = size;
    else g.scale.setScalar(size);
  });

  return (
    <group ref={ref} position={pivot} visible={false}>
      <group position={[-pivot[0], -pivot[1], -pivot[2]]}>{children}</group>
    </group>
  );
}
