"use client";

import type { ReactNode, RefObject } from "react";
import { Html } from "@react-three/drei";

/** アバターの頭の上に出す名札 */
export function AvatarNameTag({
  position = [0, 0, 0],
  distanceFactor,
  labelLayer,
  tagRef,
  className,
  children,
}: {
  /** 表示する位置。親のグループごと動かすときは省く */
  position?: [number, number, number];
  distanceFactor?: number;
  labelLayer?: RefObject<HTMLDivElement | null>;
  /** 3Dの表示・非表示は名札（DOM）に効かないので、隠すときに使う */
  tagRef?: RefObject<HTMLDivElement | null>;
  className: string;
  children: ReactNode;
}) {
  return (
    <Html
      position={position}
      center
      distanceFactor={distanceFactor}
      portal={labelLayer as RefObject<HTMLElement> | undefined}
    >
      <div
        ref={tagRef}
        className={`whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] text-white ${className}`}
      >
        {children}
      </div>
    </Html>
  );
}
