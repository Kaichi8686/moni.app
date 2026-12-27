import type { ExpansionStage } from "@/lib/project-office/types";

/**
 * オフィスのプレビューのカット割り。
 * 外観を2つ続けることで、外に出た人が次の室内のカットまでに戻ってくる
 * （ひとりしかいなくても、部屋がからっぽで映らない）。
 */
export type OfficeShot = "room" | "street" | "entrance" | "room-door";

export const OFFICE_SHOTS: readonly OfficeShot[] = ["room", "street", "entrance", "room-door"];
/** 1カットの長さ（ミリ秒） */
export const SHOT_MS = 10_000;
/** 切り替えの暗転の片道（ミリ秒） */
export const SHOT_FADE_MS = 260;
/** 室内のカットが始まってから、外出する人がドアへ向かうまでの秒数 */
export const LEAVE_AFTER_S = 3;

export function isIndoorShot(shot: OfficeShot) {
  return shot === "room" || shot === "room-door";
}

/** 建物の玄関。座標は建物の底の中心が原点、+z が通り側 */
export type BuildingEntrance = {
  x: number;
  /** 玄関の床の高さ */
  sill: number;
  /** 扉の面 */
  doorZ: number;
  /** 階段や土台を下りて歩道に立つ所 */
  footZ: number;
  /** 歩道を歩くときの奥行き */
  laneZ: number;
  /** 建物の中での道のり（奥から玄関へ） */
  inside: readonly (readonly [x: number, z: number])[];
  /** 玄関からどれだけ中へ入ったら見えなくするか。倉庫は開いたドアから中が見えるので深い */
  hideDepth: number;
  /** 人が通るときだけ開く扉の大きさ（いつも明るい入口と、建物のほうに動くドアがある倉庫では null） */
  panel: { w: number; h: number } | null;
};

export function buildingEntrance(stage: ExpansionStage): BuildingEntrance {
  switch (Math.min(4, stage.level)) {
    case 0:
      return { x: -0.294, sill: 0.115, doorZ: 0.76, footZ: 0.98, laneZ: 1.15, inside: [[-0.62, 0.2], [-0.294, 0.42]], hideDepth: 0.62, panel: null };
    case 1:
      return { x: -0.42, sill: 0.32, doorZ: 0.72, footZ: 1.14, laneZ: 1.3, inside: [[-0.42, 0.35]], hideDepth: 0.12, panel: { w: 0.3, h: 0.5 } };
    case 2:
      return { x: 0.55, sill: 0.02, doorZ: 0.8, footZ: 1.0, laneZ: 1.15, inside: [[0.55, 0.4]], hideDepth: 0.12, panel: { w: 0.32, h: 0.54 } };
    case 3:
      return { x: 0, sill: 0.01, doorZ: 0.85, footZ: 1.1, laneZ: 1.25, inside: [[0, 0.5]], hideDepth: 0.12, panel: null };
    default:
      return { x: 0.235, sill: 0.01, doorZ: 0.87, footZ: 1.3, laneZ: 1.42, inside: [[0.235, 0.5]], hideDepth: 0.12, panel: null };
  }
}

type PathPoint = { x: number; y: number; z: number };

/** 建物の中から、玄関を出て、歩道の端（side の方向へ range）までの道のり */
export function entrancePath(e: BuildingEntrance, side: -1 | 1, range: number): PathPoint[] {
  return [
    ...e.inside.map(([x, z]) => ({ x, y: e.sill, z })),
    { x: e.x, y: e.sill, z: e.doorZ },
    { x: e.x, y: 0, z: e.footZ },
    { x: e.x + side * 0.2, y: 0, z: e.laneZ },
    { x: side * range, y: 0, z: e.laneZ },
  ];
}

export function pathLength(path: readonly PathPoint[]) {
  let sum = 0;
  for (let i = 1; i < path.length; i += 1) {
    sum += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z);
  }
  return sum;
}

/** 道のりの始点から distance 進んだ所 */
export function pointOnPath(path: readonly PathPoint[], distance: number): PathPoint {
  let rest = Math.max(0, distance);
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (rest <= len && len > 0) {
      const k = rest / len;
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
    }
    rest -= len;
  }
  return path[path.length - 1]!;
}
