import { splitRoadmapPathLayout } from "@/lib/roadmap/pathLayout";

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

/** 中間地点 id → その中間地点に着くまでに終えたステップ id（中間地点を達成した時点で記録） */
export type WaypointReachedSteps = Readonly<Record<string, readonly string[]>>;

/** 中間地点 id → その中間地点に着いたあとに歩く予定のステップ id */
export type StepsAfterWaypoint = Readonly<Record<string, readonly string[]>>;

export type NearHorizonPartition<T extends NearHorizonPhase = NearHorizonPhase> = {
  /** いま歩いている区間のステップ（その区間で終えたもの＋未完了すべて） */
  nearSteps: T[];
  /** 中間地点（ゴール手前の到達状態） */
  waypoints: T[];
  /**
   * 区間ごとのステップ。長さは waypoints.length + 1。
   * segments[k] は中間地点 k の手前、最後の要素は最後の中間地点からゴールまで。
   */
  segments: T[][];
  /** いま歩いている区間（＝未完了の先頭の中間地点の手前。全部達成ならゴールの手前） */
  activeSegment: number;
  /** 互換用（ステップ数の上限をなくしたので常に空） */
  overflowSteps: T[];
};

function isMainPhase<T extends NearHorizonPhase>(phase: T): boolean {
  return !phase.sideOf;
}

export function isPhaseCompleted(status: string): boolean {
  return status === "completed" || status === "done";
}

/**
 * 本線を「中間地点」と、その間の区間に並ぶステップに分ける。
 * - 未完了のステップは、いま歩いている区間に置く。先の区間に置いたもの（planned）は、そこに置く
 * - 終えたステップは、中間地点を達成したときの記録（reached）にある区間に置く
 * - 記録のない終えたステップは、記録のない達成済みの中間地点があればその手前（この仕組みより前に
 *   達成したプロジェクト向け）、なければいまの区間に置く
 */
export function partitionNearHorizon<T extends NearHorizonPhase>(
  phases: T[],
  roadmapWaypointIds: readonly string[] | undefined,
  reached?: WaypointReachedSteps,
  planned?: StepsAfterWaypoint,
): NearHorizonPartition<T> {
  const { main } = splitRoadmapPathLayout(phases.filter(isMainPhase));
  const waypoints = (roadmapWaypointIds ?? [])
    .map((id) => main.find((p) => p.id === id))
    .filter((p): p is T => Boolean(p));
  const waypointSet = new Set(waypoints.map((p) => p.id));
  const steps = main.filter((p) => !waypointSet.has(p.id));

  const firstOpen = waypoints.findIndex((wp) => !isPhaseCompleted(wp.status));
  const activeSegment = firstOpen >= 0 ? firstOpen : waypoints.length;

  const recordedAt = new Map<string, number>();
  waypoints.forEach((wp, k) => {
    for (const id of reached?.[wp.id] ?? []) {
      if (!recordedAt.has(id)) recordedAt.set(id, k);
    }
  });
  const plannedAt = new Map<string, number>();
  waypoints.forEach((wp, k) => {
    for (const id of planned?.[wp.id] ?? []) plannedAt.set(id, k + 1);
  });
  const legacySegment = waypoints.findIndex(
    (wp, k) => k < activeSegment && isPhaseCompleted(wp.status) && !reached?.[wp.id],
  );

  const segments: T[][] = Array.from({ length: waypoints.length + 1 }, () => []);
  for (const step of steps) {
    let k = activeSegment;
    const plan = plannedAt.get(step.id);
    const rec = isPhaseCompleted(step.status) ? recordedAt.get(step.id) : undefined;
    if (rec !== undefined && rec < activeSegment) k = rec;
    else if (plan !== undefined && plan >= activeSegment) k = plan;
    else if (isPhaseCompleted(step.status)) {
      if (rec === undefined && legacySegment >= 0) k = legacySegment;
    }
    segments[k]!.push(step);
  }

  return {
    nearSteps: segments[activeSegment]!,
    waypoints,
    segments,
    activeSegment,
    overflowSteps: [],
  };
}

/**
 * この仕組みより前に達成した中間地点の記録を作る（未記録の達成済み中間地点がなければ null）。
 * 記録のない終えたステップは、最初の未記録の中間地点の手前に置く。
 */
export function backfillWaypointReached<T extends NearHorizonPhase>(
  phases: T[],
  roadmapWaypointIds: readonly string[] | undefined,
  reached: WaypointReachedSteps | undefined,
  planned?: StepsAfterWaypoint,
): Record<string, string[]> | null {
  const { segments, waypoints, activeSegment } = partitionNearHorizon(phases, roadmapWaypointIds, reached, planned);
  const missing = waypoints.filter(
    (wp, k) => k < activeSegment && isPhaseCompleted(wp.status) && !reached?.[wp.id],
  );
  if (missing.length === 0) return null;
  const next: Record<string, string[]> = {};
  for (const [id, list] of Object.entries(reached ?? {})) next[id] = [...list];
  waypoints.forEach((wp, k) => {
    if (!missing.includes(wp)) return;
    next[wp.id] = segments[k]!.filter((s) => isPhaseCompleted(s.status)).map((s) => s.id);
  });
  return next;
}

/** 中間地点を達成したときに記録する：いまの区間で終えたステップ */
export function reachedStepsForWaypoint<T extends NearHorizonPhase>(
  phases: T[],
  roadmapWaypointIds: readonly string[] | undefined,
  reached: WaypointReachedSteps | undefined,
  waypointId: string,
  planned?: StepsAfterWaypoint,
): Record<string, string[]> {
  const { nearSteps } = partitionNearHorizon(phases, roadmapWaypointIds, reached, planned);
  const next: Record<string, string[]> = {};
  for (const [id, list] of Object.entries(reached ?? {})) next[id] = [...list];
  next[waypointId] = nearSteps.filter((s) => isPhaseCompleted(s.status)).map((s) => s.id);
  return next;
}

/** 編集保存用: 現在の中間地点 id 順 */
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
