/** はじめの道：プロジェクトを作った直後に、順番に押していく4マス */
export const STARTER_SQUARES = ["idea", "goal", "who", "step"] as const;
export type StarterSquare = (typeof STARTER_SQUARES)[number];

export type StarterInput = {
  idea: string;
  goal: string;
  why: string;
  who: string;
  skipped: readonly string[];
  phaseCount: number;
  issueCount: number;
};

/**
 * まだ何も始めていないプロジェクトにだけ出す。
 * ステップやミッションがある、または影響とゴールを両方決めてあるプロジェクトは、いつもの概要のまま。
 */
export function shouldShowStarterRoad(input: StarterInput): boolean {
  if (input.phaseCount > 0 || input.issueCount > 0) return false;
  return !(input.goal.trim() && input.why.trim());
}

export type StarterSquareState = "done" | "skipped" | "current" | "todo";

/** 各マスの状態。いまのマスは、終えても飛ばしてもいない先頭（最後のマスは飛ばせない） */
export function starterStates(input: StarterInput): Record<StarterSquare, StarterSquareState> {
  const filled: Record<StarterSquare, boolean> = {
    idea: Boolean(input.idea.trim()),
    goal: Boolean(input.goal.trim()),
    who: Boolean(input.who.trim() || input.why.trim()),
    step: input.phaseCount > 0,
  };
  const out = {} as Record<StarterSquare, StarterSquareState>;
  let currentFound = false;
  for (const square of STARTER_SQUARES) {
    if (filled[square]) out[square] = "done";
    else if (square !== "step" && input.skipped.includes(square)) out[square] = "skipped";
    else if (!currentFound) {
      out[square] = "current";
      currentFound = true;
    } else out[square] = "todo";
  }
  return out;
}
