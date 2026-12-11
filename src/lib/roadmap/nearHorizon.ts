import { splitRoadmapPathLayout } from "@/lib/roadmap/pathLayout";

/** 一度に計画する近視野ステップ数 */
export const NEAR_HORIZON_STEP_LIMIT = 2;

export type NearHorizonPhase = {
  id: string;
  title: string;
  goal?: string;
  description?: string;
  /** workspace Phase と RoadmapPhase の両方を受ける */
  status: string;
  order: number;
  sideOf?: string | null;
  lane?: number | null;
  icon?: string;
};

export type NearHorizonPartition<T extends NearHorizonPhase = NearHorizonPhase> = {
  /** いま決める近視野ステップ（最大2） */
  nearSteps: T[];
  /** 中間地点（ゴール手前の到達状態） */
  waypoints: T[];
  /** 近視野にも中間地点にも入れなかった本線（編集で整理する用） */
  overflowSteps: T[];
};

function isMainPhase<T extends NearHorizonPhase>(phase: T): boolean {
  return !phase.sideOf;
}

/**
 * 本線フェーズを「近視野2つ」と「中間地点」に分ける。
 * roadmapWaypointIds が空のときは、3番目以降を中間地点として扱う（既存データの見え方）。
 */
export function partitionNearHorizon<T extends NearHorizonPhase>(
  phases: T[],
  roadmapWaypointIds: readonly string[] | undefined,
): NearHorizonPartition<T> {
  const { main } = splitRoadmapPathLayout(phases.filter(isMainPhase));
  const waypointIdList = (roadmapWaypointIds ?? []).filter((id) => main.some((p) => p.id === id));
  const waypointSet = new Set(waypointIdList);

  if (waypointSet.size > 0) {
    const nearAll = main.filter((p) => !waypointSet.has(p.id));
    const nearSteps = nearAll.slice(0, NEAR_HORIZON_STEP_LIMIT);
    const overflowSteps = nearAll.slice(NEAR_HORIZON_STEP_LIMIT);
    const waypoints = [
      ...waypointIdList
        .map((id) => main.find((p) => p.id === id))
        .filter((p): p is T => Boolean(p)),
      ...main.filter((p) => waypointSet.has(p.id) && !waypointIdList.includes(p.id)),
    ];
    return { nearSteps, waypoints, overflowSteps };
  }

  return {
    nearSteps: main.slice(0, NEAR_HORIZON_STEP_LIMIT),
    waypoints: main.slice(NEAR_HORIZON_STEP_LIMIT),
    overflowSteps: [],
  };
}

/** 編集保存用: 現在の中間地点 id 順（ヒューリスティック適用後） */
export function resolveWaypointIdsForPersist<T extends NearHorizonPhase>(
  phases: T[],
  roadmapWaypointIds: readonly string[] | undefined,
): string[] {
  return partitionNearHorizon(phases, roadmapWaypointIds).waypoints.map((p) => p.id);
}
