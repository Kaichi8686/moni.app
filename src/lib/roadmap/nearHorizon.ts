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
  /** いま動かす近視野ステップ（未完了優先・最大2） */
  nearSteps: T[];
  /** 中間地点（ゴール手前の到達状態） */
  waypoints: T[];
  /** 近視野にも中間地点にも入れなかった本線（編集で整理する用） */
  overflowSteps: T[];
};

function isMainPhase<T extends NearHorizonPhase>(phase: T): boolean {
  return !phase.sideOf;
}

export function isPhaseCompleted(status: string): boolean {
  return status === "completed" || status === "done";
}

function buildNearWindow<T extends NearHorizonPhase>(nearPool: T[]): {
  nearSteps: T[];
  overflowSteps: T[];
} {
  const openNear = nearPool.filter((p) => !isPhaseCompleted(p.status));
  const doneNear = nearPool.filter((p) => isPhaseCompleted(p.status));

  /** 未完了を最大2。足りなければ直近の完了で埋めて文脈を残す */
  const nearSteps: T[] = [...openNear.slice(0, NEAR_HORIZON_STEP_LIMIT)];
  if (nearSteps.length < NEAR_HORIZON_STEP_LIMIT && doneNear.length > 0) {
    const need = NEAR_HORIZON_STEP_LIMIT - nearSteps.length;
    nearSteps.unshift(...doneNear.slice(-need));
  }

  const nearIdSet = new Set(nearSteps.map((p) => p.id));
  const overflowSteps = openNear.filter((p) => !nearIdSet.has(p.id));
  return { nearSteps, overflowSteps };
}

/**
 * 本線フェーズを「近視野2つ」と「中間地点」に分ける。
 * roadmapWaypointIds が空のときは、未完了を近視野に優先し、余りを中間地点扱い。
 */
export function partitionNearHorizon<T extends NearHorizonPhase>(
  phases: T[],
  roadmapWaypointIds: readonly string[] | undefined,
): NearHorizonPartition<T> {
  const { main } = splitRoadmapPathLayout(phases.filter(isMainPhase));
  const waypointIdList = (roadmapWaypointIds ?? []).filter((id) => main.some((p) => p.id === id));
  const waypointSet = new Set(waypointIdList);

  if (waypointSet.size > 0) {
    const nearPool = main.filter((p) => !waypointSet.has(p.id));
    const { nearSteps, overflowSteps } = buildNearWindow(nearPool);
    const waypoints = [
      ...waypointIdList
        .map((id) => main.find((p) => p.id === id))
        .filter((p): p is T => Boolean(p)),
      ...main.filter((p) => waypointSet.has(p.id) && !waypointIdList.includes(p.id)),
    ];
    return { nearSteps, waypoints, overflowSteps };
  }

  /** 未設定: 未完了の先頭2を近視野、それ以降の未完了を中間地点候補に */
  const { nearSteps, overflowSteps } = buildNearWindow(main);
  return { nearSteps, waypoints: overflowSteps, overflowSteps };
}

/** 未完了の近視野が何枠空いているか */
export function nearHorizonSlotsLeft<T extends NearHorizonPhase>(
  phases: T[],
  roadmapWaypointIds: readonly string[] | undefined,
): number {
  const { nearSteps } = partitionNearHorizon(phases, roadmapWaypointIds);
  const open = nearSteps.filter((p) => !isPhaseCompleted(p.status)).length;
  return Math.max(0, NEAR_HORIZON_STEP_LIMIT - open);
}

/** 編集保存用: 現在の中間地点 id 順（ヒューリスティック適用後） */
export function resolveWaypointIdsForPersist<T extends NearHorizonPhase>(
  phases: T[],
  roadmapWaypointIds: readonly string[] | undefined,
): string[] {
  return partitionNearHorizon(phases, roadmapWaypointIds).waypoints.map((p) => p.id);
}

/** 次に達成すべき中間地点（未完了の先頭） */
export function firstOpenWaypoint<T extends NearHorizonPhase>(waypoints: T[]): T | null {
  return waypoints.find((p) => !isPhaseCompleted(p.status)) ?? null;
}
