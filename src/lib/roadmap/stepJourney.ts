import { isPhaseCompleted, partitionNearHorizon, type NearHorizonPhase, type WaypointReachedSteps } from "@/lib/roadmap/nearHorizon";

export type JourneyNode<T> =
  /** 本線のステップ。number は中間地点を数えない通し番号 */
  | { kind: "step"; phase: T; number: number; segment: number }
  /** 横置きのステップ（親のすぐ後ろに並べる。番号は振らない） */
  | { kind: "side"; phase: T; segment: number }
  /** 中間地点（旗） */
  | { kind: "waypoint"; phase: T; index: number; segment: number };

export type StepJourney<T> = {
  /** スタートからゴールまで、道に並ぶ順 */
  nodes: JourneyNode<T>[];
  waypoints: T[];
  /** いま歩いている区間のステップ */
  nearSteps: T[];
  activeSegment: number;
  /** いま取り組むステップ。未完了のステップがなければ null */
  currentStepId: string | null;
};

/**
 * ロードマップを1本の道に並べる。概要とミッションタブで、並び・番号・「いまのステップ」をそろえるために使う。
 */
export function buildStepJourney<T extends NearHorizonPhase>(
  phases: T[],
  waypointIds: readonly string[] | undefined,
  reached: WaypointReachedSteps | undefined,
): StepJourney<T> {
  const { segments, waypoints, nearSteps, activeSegment } = partitionNearHorizon(phases, waypointIds, reached);
  const sides = phases.filter((phase) => phase.sideOf).sort((a, b) => a.order - b.order);
  const placed = new Set<string>();
  const nodes: JourneyNode<T>[] = [];
  const pushSides = (parentId: string, segment: number) => {
    for (const side of sides) {
      if (side.sideOf !== parentId) continue;
      placed.add(side.id);
      nodes.push({ kind: "side", phase: side, segment });
    }
  };
  let number = 0;
  segments.forEach((steps, segment) => {
    for (const phase of steps) {
      nodes.push({ kind: "step", phase, number: ++number, segment });
      pushSides(phase.id, segment);
    }
    const waypoint = waypoints[segment];
    if (!waypoint) return;
    nodes.push({ kind: "waypoint", phase: waypoint, index: segment, segment });
    pushSides(waypoint.id, segment);
  });
  // 親が消えた横置きも、ミッションごと見えなくならないように残す
  for (const side of sides) {
    if (!placed.has(side.id)) nodes.push({ kind: "side", phase: side, segment: segments.length - 1 });
  }

  const steps = segments.flat();
  const current =
    steps.find((phase) => phase.status === "in_progress") ??
    steps.find((phase) => !isPhaseCompleted(phase.status));
  return { nodes, waypoints, nearSteps, activeSegment, currentStepId: current?.id ?? null };
}

/**
 * 矢印で行き来できる順。中間地点と横置きは、中にミッションがあるときだけ止まる。
 * null = ステップ未設定のミッション
 */
export function journeyStops<T extends NearHorizonPhase>(
  journey: StepJourney<T>,
  options: { hasMissions: (phaseId: string) => boolean; activeId: string | null; hasUnassigned: boolean },
): (string | null)[] {
  const stops: (string | null)[] = journey.nodes
    .filter((node) => node.kind === "step" || node.phase.id === options.activeId || options.hasMissions(node.phase.id))
    .map((node) => node.phase.id);
  if (options.hasUnassigned || options.activeId === null) stops.push(null);
  return stops;
}

/** ミッションタブで最初に開くステップ：いまのステップ → なければ最後のステップ → 道の先頭 */
export function defaultJourneyPhaseId<T extends NearHorizonPhase>(journey: StepJourney<T>): string | null {
  if (journey.currentStepId) return journey.currentStepId;
  const steps = journey.nodes.filter((node) => node.kind === "step");
  return (steps[steps.length - 1] ?? journey.nodes[0])?.phase.id ?? null;
}

/** プロジェクト全体の進み（％）。概要もお祝いも、この数え方を使う */
export function roadmapProgressPct(phases: { status: string }[], issues: { status: string }[]): number {
  if (phases.length > 0) {
    return Math.round((phases.filter((phase) => isPhaseCompleted(phase.status)).length / phases.length) * 100);
  }
  const counted = issues.filter((issue) => issue.status !== "paused" && issue.status !== "cancelled");
  if (counted.length > 0) {
    return Math.round((counted.filter((issue) => issue.status === "done").length / counted.length) * 100);
  }
  return 0;
}
