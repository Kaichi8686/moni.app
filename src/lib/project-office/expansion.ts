import { EXPANSION_STAGES } from "@/lib/project-office/constants";
import type { ExpansionStage } from "@/lib/project-office/types";

export function stageForPoints(points: number): ExpansionStage {
  let current = EXPANSION_STAGES[0]!;
  for (const stage of EXPANSION_STAGES) {
    if (points >= stage.pointsRequired) current = stage;
  }
  return current;
}

export function expansionLevelForPoints(points: number): number {
  return stageForPoints(points).level;
}

export function nextStage(points: number): ExpansionStage | null {
  const current = stageForPoints(points);
  return EXPANSION_STAGES.find((s) => s.level === current.level + 1) ?? null;
}

export function progressToNextStage(points: number): {
  current: ExpansionStage;
  next: ExpansionStage | null;
  ratio: number;
  remaining: number;
} {
  const current = stageForPoints(points);
  const next = nextStage(points);
  if (!next) {
    return { current, next: null, ratio: 1, remaining: 0 };
  }
  const span = next.pointsRequired - current.pointsRequired;
  const gained = points - current.pointsRequired;
  const ratio = span <= 0 ? 1 : Math.min(1, Math.max(0, gained / span));
  return {
    current,
    next,
    ratio,
    remaining: Math.max(0, next.pointsRequired - points),
  };
}
