"use client";

/**
 * オフィスショップの家具（どうぶつの森風）。
 * アバター（身長およそ1.2）に合わせた大きさで、正面は +z 向き。
 */
import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import {
  Ball,
  Block,
  Cyl,
  type V3,
} from "@/components/project-office/ToyPrimitives";
import type { OfficeItemId } from "@/lib/project-office/types";

type Props = {
  itemId: OfficeItemId;
  position?: V3;
  rotationY?: number;
  /** ショップのプレビューなど、部屋の外で使うときはライトを付けない */
  withLights?: boolean;
};

const CREAM = "#f3e6d4";
const BROWN = "#6b4633";
const BROWN_SOFT = "#7a5340";
const SILVER = "#c9ced4";
const SILVER_DARK = "#9aa1a9";
const WOOD = "#c8925a";
const WOOD_DARK = "#8f6138";
const TERRACOTTA = "#d9774f";
const LEAF = ["#5fa84a", "#6cb553", "#4f9a3f", "#7cc25e"] as const;

export function OfficeFurniture3D({
  itemId,
  position = [0, 0, 0],
  rotationY = 0,
  withLights = true,
}: Props) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {itemId === "plant_small" ? <PlantSmall /> : null}
      {itemId === "plant_large" ? <PlantLarge /> : null}
      {itemId === "coffee_machine" ? <CoffeeCorner /> : null}
      {itemId === "desk_lamp" ? <DeskLamp withLight={withLights} /> : null}
      {itemId === "sofa" ? <Sofa /> : null}
      {itemId === "whiteboard" ? <Whiteboard /> : null}
      {itemId === "water_cooler" ? <WaterCooler /> : null}
      {itemId === "bookshelf" ? <Bookshelf /> : null}
      {itemId === "rug" ? <Rug /> : null}
      {itemId === "aquarium" ? <Aquarium /> : null}
    </group>
  );
}

/** 葉っぱ1枚（平たい楕円） */
function Leaf({
  angle,
  tilt,
  len,
  y,
  color,
}: {
  angle: number;
  tilt: number;
  len: number;
  y: number;
  color: string;
}) {
  return (
    <group position={[0, y, 0]} rotation={[0, angle, 0]}>
      <group rotation={[tilt, 0, 0]}>
        <Ball
          p={[0, 0, len * 0.55]}
          r={1}
          s={[len * 0.42, len * 0.08, len * 0.6]}
          c={color}
        />
      </group>
    </group>
  );
}

function Pot({
  r,
  h,
  color = TERRACOTTA,
}: {
  r: number;
  h: number;
  color?: string;
}) {
  return (
    <group>
      <Cyl p={[0, h / 2, 0]} r={r * 0.78} rTop={r} h={h} c={color} />
      <Cyl p={[0, h + 0.03, 0]} r={r * 1.1} h={0.07} c={color} />
      <Cyl p={[0, h + 0.05, 0]} r={r * 0.95} h={0.04} c="#5b3d28" />
    </group>
  );
}

function PlantSmall() {
  const leaves = [0, 1.3, 2.5, 3.8, 5.0];
  return (
    <group>
      <Pot r={0.17} h={0.3} />
      {leaves.map((a, i) => (
        <Leaf
          key={a}
          angle={a}
          tilt={-0.55 - (i % 2) * 0.25}
          len={0.32 + (i % 3) * 0.05}
          y={0.36 + (i % 2) * 0.05}
          color={LEAF[i % 4]!}
        />
      ))}
      <Leaf angle={0.6} tilt={-1.15} len={0.34} y={0.38} color={LEAF[3]} />
      <Leaf angle={3.3} tilt={-1.2} len={0.3} y={0.38} color={LEAF[1]} />
    </group>
  );
}

function PlantLarge() {
  return (
    <group>
      <Pot r={0.26} h={0.42} color="#e9dcc6" />
      <Cyl p={[0, 0.75, 0]} r={0.035} h={0.65} c="#8a5a34" />
      <Cyl
        p={[0.08, 0.95, 0]}
        r={0.025}
        h={0.4}
        c="#8a5a34"
        rot={[0, 0, -0.5]}
      />
      <Ball p={[0, 1.25, 0]} r={0.34} c={LEAF[0]} />
      <Ball p={[-0.25, 1.05, 0.12]} r={0.24} c={LEAF[1]} />
      <Ball p={[0.27, 1.12, -0.05]} r={0.25} c={LEAF[2]} />
      <Ball p={[0.06, 1.48, 0.08]} r={0.2} c={LEAF[3]} />
      <Ball p={[-0.08, 1.12, 0.28]} r={0.18} c={LEAF[3]} />
    </group>
  );
}

/** 机の上に置くランプ（置き位置は机の天板の高さ） */
function DeskLamp({ withLight }: { withLight: boolean }) {
  return (
    <group>
      <Cyl p={[0, 0.02, 0]} r={0.1} h={0.04} c="#f2c14e" />
      <Cyl
        p={[0, 0.19, -0.03]}
        r={0.018}
        h={0.32}
        c="#e0a92e"
        rot={[0.2, 0, 0]}
      />
      <Ball p={[0, 0.35, -0.06]} r={0.03} c="#e0a92e" />
      <Cyl
        p={[0, 0.39, 0.04]}
        r={0.016}
        h={0.2}
        c="#e0a92e"
        rot={[1.1, 0, 0]}
      />
      <group position={[0, 0.4, 0.14]} rotation={[0.9, 0, 0]}>
        <Cyl p={[0, 0, 0]} r={0.11} rTop={0.04} h={0.12} c="#f2c14e" />
        <mesh position={[0, -0.05, 0]}>
          <sphereGeometry args={[0.045, 12, 12]} />
          <meshBasicMaterial color="#fff3b0" />
        </mesh>
      </group>
      {withLight ? (
        <pointLight
          position={[0, 0.25, 0.25]}
          color="#ffd58a"
          intensity={0.8}
          distance={1.6}
        />
      ) : null}
    </group>
  );
}

/** 木のカウンターにのせたエスプレッソマシンとマグ */
function CoffeeCorner() {
  return (
    <group>
      <Block p={[0, 0.36, 0]} s={[0.78, 0.72, 0.52]} c={WOOD} r={0.04} />
      <Block p={[0, 0.74, 0]} s={[0.84, 0.05, 0.56]} c={WOOD_DARK} r={0.02} />
      <Block p={[-0.19, 0.4, 0.262]} s={[0.3, 0.5, 0.02]} c="#d9a46b" />
      <Block p={[0.19, 0.4, 0.262]} s={[0.3, 0.5, 0.02]} c="#d9a46b" />
      <Ball p={[-0.07, 0.42, 0.28]} r={0.022} c="#f2c14e" />
      <Ball p={[0.07, 0.42, 0.28]} r={0.022} c="#f2c14e" />
      <group position={[-0.08, 0.765, -0.02]} scale={0.95}>
        <CoffeeMachine />
      </group>
      <Cyl p={[0.28, 0.82, 0.12]} r={0.05} h={0.11} c="#f6f1e7" />
      <Cyl p={[0.28, 0.87, 0.12]} r={0.042} h={0.01} c="#6b4633" />
    </group>
  );
}

function Sofa() {
  const body = "#e98a6b";
  const cushion = "#f4a588";
  return (
    <group>
      {[-0.58, 0.58].map((x) =>
        [-0.24, 0.24].map((z) => (
          <Cyl
            key={`${x}${z}`}
            p={[x, 0.05, z]}
            r={0.04}
            h={0.1}
            c={WOOD_DARK}
          />
        )),
      )}
      <Block p={[0, 0.24, 0]} s={[1.46, 0.28, 0.66]} c={body} r={0.1} />
      <Block p={[0, 0.56, -0.24]} s={[1.46, 0.5, 0.2]} c={body} r={0.1} />
      {[-0.7, 0.7].map((x) => (
        <Block
          key={x}
          p={[x, 0.42, 0.02]}
          s={[0.18, 0.34, 0.66]}
          c={body}
          r={0.09}
        />
      ))}
      {[-0.3, 0.3].map((x) => (
        <Block
          key={x}
          p={[x, 0.42, 0.06]}
          s={[0.58, 0.12, 0.5]}
          c={cushion}
          r={0.06}
        />
      ))}
      <Block
        p={[0.42, 0.58, -0.07]}
        s={[0.3, 0.28, 0.1]}
        c="#ffe27a"
        r={0.05}
        rot={[-0.2, 0, 0.15]}
      />
    </group>
  );
}

/** キャスター付きのホワイトボード。アイデアの付せんと図が描いてある */
function Whiteboard() {
  return (
    <group>
      {[-0.5, 0.5].map((x) => (
        <group key={x}>
          <Cyl p={[x, 0.62, 0]} r={0.03} h={1.2} c={SILVER_DARK} />
          <Block p={[x, 0.08, 0]} s={[0.08, 0.06, 0.5]} c={SILVER_DARK} />
          {[-0.2, 0.2].map((z) => (
            <Ball key={z} p={[x, 0.04, z]} r={0.04} c="#3c4148" />
          ))}
        </group>
      ))}
      <Block p={[0, 0.95, 0]} s={[1.22, 0.82, 0.07]} c={SILVER} r={0.03} />
      <Block p={[0, 0.95, 0.03]} s={[1.12, 0.72, 0.02]} c="#ffffff" />
      {/* 箱と矢印の図 */}
      {[
        [-0.36, 1.1, "#5f8fd0"],
        [0.0, 1.1, "#5f8fd0"],
        [0.36, 1.1, "#8A3FFC"],
      ].map(([x, y, c]) => (
        <Block
          key={String(x)}
          p={[x as number, y as number, 0.045]}
          s={[0.2, 0.12, 0.008]}
          c={c as string}
          glow={0.15}
        />
      ))}
      {[-0.18, 0.18].map((x) => (
        <Block
          key={x}
          p={[x, 1.1, 0.045]}
          s={[0.1, 0.018, 0.008]}
          c="#3c4148"
        />
      ))}
      {[
        [-0.36, 0.8, "#ffe27a"],
        [-0.16, 0.78, "#ff9fb4"],
        [0.06, 0.8, "#a8e28a"],
      ].map(([x, y, c]) => (
        <Block
          key={String(x)}
          p={[x as number, y as number, 0.045]}
          s={[0.15, 0.15, 0.01]}
          c={c as string}
          glow={0.15}
        />
      ))}
      <Block p={[0.33, 0.8, 0.045]} s={[0.26, 0.018, 0.008]} c="#C24A22" />
      <Block p={[0.3, 0.75, 0.045]} s={[0.2, 0.018, 0.008]} c="#C24A22" />
      <Block p={[0, 0.53, 0.07]} s={[0.9, 0.04, 0.1]} c={SILVER_DARK} />
      <Block p={[-0.2, 0.565, 0.08]} s={[0.12, 0.03, 0.03]} c="#C24A22" />
      <Block p={[-0.04, 0.565, 0.08]} s={[0.12, 0.03, 0.03]} c="#5f8fd0" />
    </group>
  );
}

function WaterCooler() {
  return (
    <group>
      <Block p={[0, 0.42, 0]} s={[0.44, 0.84, 0.42]} c="#f4f1ea" r={0.06} />
      <Block p={[0, 0.5, 0.212]} s={[0.3, 0.22, 0.02]} c="#dfe6ea" />
      <Block
        p={[-0.07, 0.56, 0.24]}
        s={[0.05, 0.06, 0.05]}
        c="#e5654f"
        r={0.015}
      />
      <Block
        p={[0.07, 0.56, 0.24]}
        s={[0.05, 0.06, 0.05]}
        c="#5f8fd0"
        r={0.015}
      />
      <Block p={[0, 0.41, 0.23]} s={[0.24, 0.03, 0.08]} c={SILVER_DARK} />
      <Cyl p={[0, 0.87, 0]} r={0.12} h={0.06} c="#dfe6ea" />
      {/* 水のボトル */}
      <mesh position={[0, 1.1, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.16, 0.36, 24]} />
        <meshStandardMaterial
          color="#8fd3ff"
          transparent
          opacity={0.75}
          roughness={0.15}
        />
      </mesh>
      <mesh position={[0, 1.3, 0]}>
        <sphereGeometry args={[0.16, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          color="#8fd3ff"
          transparent
          opacity={0.75}
          roughness={0.15}
        />
      </mesh>
      <Cyl p={[0, 0.9, 0]} r={0.05} h={0.08} c="#6fb6e6" />
    </group>
  );
}

function Bookshelf() {
  const bookColors = [
    "#e5654f",
    "#5f8fd0",
    "#f2c14e",
    "#7fbf55",
    "#8A3FFC",
    "#f4a588",
    "#5b7fc7",
    "#e9dcc6",
  ];
  const shelves = [0.12, 0.56, 1.0];
  return (
    <group>
      <Block p={[0, 0.73, -0.16]} s={[1.08, 1.46, 0.06]} c={WOOD_DARK} />
      {[-0.52, 0.52].map((x) => (
        <Block
          key={x}
          p={[x, 0.73, 0]}
          s={[0.06, 1.46, 0.38]}
          c={WOOD}
          r={0.02}
        />
      ))}
      {[0.05, 0.49, 0.93, 1.43].map((y) => (
        <Block key={y} p={[0, y, 0]} s={[1.1, 0.06, 0.38]} c={WOOD} r={0.02} />
      ))}
      {shelves.map((base, si) => {
        let x = -0.44;
        const books: ReactNode[] = [];
        for (let i = 0; i < 8 && x < 0.36; i += 1) {
          const w = 0.07 + ((i * 7 + si * 3) % 4) * 0.015;
          const h = 0.26 + ((i * 5 + si) % 3) * 0.04;
          const lean = si === 1 && i === 5;
          books.push(
            <Block
              key={i}
              p={[
                x + w / 2 + (lean ? 0.04 : 0),
                base + h / 2 - 0.04 + (lean ? -0.02 : 0),
                0.02,
              ]}
              s={[w, h, 0.26]}
              c={bookColors[(i + si * 3) % bookColors.length]!}
              r={0.015}
              rot={lean ? [0, 0, -0.35] : undefined}
            />,
          );
          x += w + (lean ? 0.1 : 0.008);
        }
        return <group key={base}>{books}</group>;
      })}
      {/* 上の小さな鉢 */}
      <group position={[0.3, 1.46, 0]} scale={0.6}>
        <PlantSmall />
      </group>
    </group>
  );
}

function Rug() {
  const rings: [number, string][] = [
    [1.05, "#e8875a"],
    [0.9, "#fff1d6"],
    [0.7, "#f2c14e"],
    [0.52, "#fff1d6"],
    [0.32, "#e8875a"],
  ];
  return (
    <group>
      {rings.map(([r, c], i) => (
        <mesh key={r} position={[0, 0.006 + i * 0.002, 0]} receiveShadow>
          <cylinderGeometry args={[r, r, 0.012, 40]} />
          <meshStandardMaterial color={c} roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

function Fish({
  color,
  radius,
  speed,
  y,
  phase,
}: {
  color: string;
  radius: number;
  speed: number;
  y: number;
  phase: number;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.elapsedTime * speed + phase;
    g.position.set(
      Math.sin(t) * radius,
      y + Math.sin(t * 2.3) * 0.02,
      Math.cos(t) * 0.08,
    );
    g.rotation.y = Math.cos(t) > 0 ? 0 : Math.PI;
  });
  return (
    <group ref={ref}>
      <Ball p={[0, 0, 0]} r={0.05} s={[1.4, 1, 0.6]} c={color} />
      <mesh position={[-0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.04, 0.06, 4]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <Ball p={[0.04, 0.012, 0.028]} r={0.008} c="#222222" />
    </group>
  );
}

function Aquarium() {
  return (
    <group>
      {/* 台 */}
      <Block p={[0, 0.3, 0]} s={[1.0, 0.6, 0.46]} c={WOOD} r={0.04} />
      {[-0.24, 0.24].map((x) => (
        <Block
          key={x}
          p={[x, 0.32, 0.232]}
          s={[0.44, 0.44, 0.02]}
          c="#d9a46b"
        />
      ))}
      {/* 水槽 */}
      <Block p={[0, 0.63, 0]} s={[0.96, 0.06, 0.42]} c="#3c4148" r={0.02} />
      <mesh position={[0, 0.93, 0]}>
        <boxGeometry args={[0.92, 0.54, 0.38]} />
        <meshStandardMaterial
          color="#7fcff0"
          transparent
          opacity={0.45}
          roughness={0.1}
          depthWrite={false}
        />
      </mesh>
      <Block p={[0, 0.7, 0]} s={[0.9, 0.08, 0.36]} c="#f1dcae" r={0.02} />
      {[-0.3, -0.22, 0.28].map((x, i) => (
        <Cyl
          key={x}
          p={[x, 0.86 + i * 0.02, -0.06]}
          r={0.025}
          h={0.26 + i * 0.05}
          c={LEAF[i % 4]!}
        />
      ))}
      <Ball p={[0.12, 0.76, 0.02]} r={0.06} c="#c9b8a0" />
      <Fish color="#ff8a3d" radius={0.3} speed={0.9} y={0.95} phase={0} />
      <Fish color="#ffd34d" radius={0.24} speed={1.2} y={1.05} phase={2} />
      <Block p={[0, 1.21, 0]} s={[0.96, 0.05, 0.42]} c="#3c4148" r={0.02} />
    </group>
  );
}

/** 倉庫に最初からある机（ドア板＋木箱の脚）。天板の高さは DESK_TOP_Y */
export const STARTER_DESK_TOP_Y = 0.66;
export function StarterDesk() {
  return (
    <group>
      <Block p={[0, 0.62, 0]} s={[2.0, 0.08, 0.8]} c={WOOD} r={0.03} />
      <Cyl p={[0.82, 0.67, 0.26]} r={0.04} h={0.03} c="#f2c14e" />
      <Block
        p={[-0.78, 0.29, 0]}
        s={[0.38, 0.58, 0.62]}
        c={WOOD_DARK}
        r={0.04}
      />
      <Block
        p={[0.78, 0.29, 0]}
        s={[0.38, 0.58, 0.62]}
        c={WOOD_DARK}
        r={0.04}
      />
    </group>
  );
}

/** 倉庫に最初からある古い木の椅子（正面 +z、背もたれは -z 側） */
export function StarterChair() {
  return (
    <group>
      {[-0.18, 0.18].map((x) =>
        [-0.16, 0.16].map((z) => (
          <Cyl
            key={`${x}${z}`}
            p={[x, 0.2, z]}
            r={0.03}
            h={0.4}
            c={WOOD_DARK}
          />
        )),
      )}
      <Block p={[0, 0.42, 0]} s={[0.46, 0.06, 0.42]} c={WOOD} r={0.025} />
      <Block
        p={[0, 0.475, 0.02]}
        s={[0.38, 0.05, 0.34]}
        c="#e5654f"
        r={0.025}
      />
      {[-0.18, 0.18].map((x) => (
        <Cyl key={x} p={[x, 0.68, -0.18]} r={0.025} h={0.46} c={WOOD_DARK} />
      ))}
      <Block p={[0, 0.82, -0.18]} s={[0.44, 0.14, 0.05]} c={WOOD} r={0.02} />
      <Block p={[0, 0.62, -0.18]} s={[0.36, 0.05, 0.04]} c={WOOD} r={0.015} />
    </group>
  );
}

/**
 * ユーザー提供の2Dアートを参考にしたエスプレッソマシン。
 * クリーム本体 + 茶の天板/底板、ポルタフィルター、スチームワンド、マグ。
 */
function CoffeeMachine() {
  return (
    <group scale={1.15}>
      {/* 脚 */}
      {[
        [-0.15, -0.15],
        [0.15, -0.15],
        [-0.15, 0.15],
        [0.15, 0.15],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.025, z]} castShadow>
          <cylinderGeometry args={[0.025, 0.028, 0.04, 10]} />
          <meshStandardMaterial color={BROWN} roughness={0.85} />
        </mesh>
      ))}

      {/* 底板 */}
      <RoundedBox
        args={[0.42, 0.08, 0.34]}
        radius={0.035}
        smoothness={4}
        position={[0, 0.085, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={BROWN} roughness={0.82} />
      </RoundedBox>

      {/* 下段クリーム（ドリップトレイ周り） */}
      <RoundedBox
        args={[0.38, 0.1, 0.3]}
        radius={0.03}
        smoothness={4}
        position={[0, 0.165, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={CREAM} roughness={0.72} />
      </RoundedBox>

      {/* ドリップトレイ（銀・スリット） */}
      <RoundedBox
        args={[0.26, 0.02, 0.2]}
        radius={0.012}
        smoothness={3}
        position={[0, 0.22, 0.02]}
        receiveShadow
      >
        <meshStandardMaterial
          color={SILVER}
          metalness={0.45}
          roughness={0.35}
        />
      </RoundedBox>
      {[-0.06, -0.03, 0, 0.03, 0.06].map((z, i) => (
        <mesh key={i} position={[0, 0.232, z + 0.02]}>
          <boxGeometry args={[0.22, 0.004, 0.012]} />
          <meshStandardMaterial
            color={SILVER_DARK}
            metalness={0.35}
            roughness={0.4}
          />
        </mesh>
      ))}

      {/* 背面ピラー */}
      <RoundedBox
        args={[0.38, 0.22, 0.12]}
        radius={0.03}
        smoothness={4}
        position={[0, 0.32, -0.09]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={CREAM} roughness={0.72} />
      </RoundedBox>

      {/* 上部本体（オーバーハング） */}
      <RoundedBox
        args={[0.38, 0.18, 0.3]}
        radius={0.035}
        smoothness={4}
        position={[0, 0.48, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial color={CREAM} roughness={0.72} />
      </RoundedBox>

      {/* 天板 */}
      <RoundedBox
        args={[0.4, 0.07, 0.32]}
        radius={0.032}
        smoothness={4}
        position={[0, 0.595, 0]}
        castShadow
      >
        <meshStandardMaterial color={BROWN} roughness={0.8} />
      </RoundedBox>

      {/* 前面カップアイコン */}
      <mesh position={[-0.1, 0.5, 0.152]}>
        <cylinderGeometry args={[0.028, 0.028, 0.035, 12]} />
        <meshStandardMaterial color={BROWN_SOFT} roughness={0.7} />
      </mesh>
      <mesh position={[-0.072, 0.5, 0.152]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.015, 0.005, 8, 12, Math.PI]} />
        <meshStandardMaterial color={BROWN_SOFT} />
      </mesh>

      {/* 操作ノブ */}
      <mesh position={[0.11, 0.5, 0.155]} castShadow>
        <cylinderGeometry args={[0.038, 0.038, 0.028, 16]} />
        <meshStandardMaterial color={CREAM} roughness={0.65} />
      </mesh>
      <mesh position={[0.11, 0.5, 0.172]}>
        <cylinderGeometry args={[0.028, 0.028, 0.012, 16]} />
        <meshStandardMaterial color={BROWN} roughness={0.75} />
      </mesh>

      {/* グループヘッド */}
      <mesh position={[0, 0.37, 0.04]} castShadow>
        <cylinderGeometry args={[0.035, 0.04, 0.05, 14]} />
        <meshStandardMaterial
          color={SILVER}
          metalness={0.55}
          roughness={0.28}
        />
      </mesh>

      {/* ポルタフィルター（ハンドル左前） */}
      <group position={[-0.02, 0.355, 0.06]} rotation={[0.15, 0.55, -0.05]}>
        <mesh position={[0, 0, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.032, 0.04, 12]} />
          <meshStandardMaterial
            color={SILVER}
            metalness={0.5}
            roughness={0.3}
          />
        </mesh>
        <mesh
          position={[-0.09, 0, 0]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.022, 0.026, 0.16, 12]} />
          <meshStandardMaterial color={BROWN} roughness={0.8} />
        </mesh>
        <mesh position={[-0.17, 0, 0]}>
          <sphereGeometry args={[0.028, 12, 12]} />
          <meshStandardMaterial color={BROWN} roughness={0.8} />
        </mesh>
      </group>

      {/* スチームワンド */}
      <group position={[0.08, 0.36, 0.08]}>
        <mesh
          position={[0.02, -0.02, 0.02]}
          rotation={[0.9, 0.2, -0.4]}
          castShadow
        >
          <cylinderGeometry args={[0.01, 0.01, 0.12, 8]} />
          <meshStandardMaterial
            color={SILVER}
            metalness={0.6}
            roughness={0.25}
          />
        </mesh>
        <mesh position={[0.05, -0.08, 0.05]} castShadow>
          <cylinderGeometry args={[0.014, 0.014, 0.035, 10]} />
          <meshStandardMaterial color={BROWN} roughness={0.75} />
        </mesh>
        <mesh position={[0.055, -0.11, 0.055]}>
          <sphereGeometry args={[0.012, 8, 8]} />
          <meshStandardMaterial
            color={SILVER}
            metalness={0.55}
            roughness={0.3}
          />
        </mesh>
      </group>

      {/* マグ */}
      <group position={[0.02, 0.245, 0.05]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.045, 0.05, 0.07, 16]} />
          <meshStandardMaterial color={CREAM} roughness={0.7} />
        </mesh>
        <mesh position={[0.055, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.025, 0.008, 8, 16, Math.PI * 1.3]} />
          <meshStandardMaterial color={CREAM} roughness={0.7} />
        </mesh>
      </group>
    </group>
  );
}
