/** 中間地点は、このステップ数を終えるたびに聞く（まだ決めていなければ「決める」、あれば「見直す？」） */
export const WAYPOINT_PROMPT_EVERY = 2;

export type StepPrompt = "why" | "waypoint" | "waypointCheck";

/**
 * ステップを達成したあとに聞くこと（順番どおり）。
 * 最初に決めるのはゴールだけ。Why は1つ終えて材料ができてから、中間地点は2つ終えてから聞く。
 */
export function promptsAfterStep(input: {
  hasWhy: boolean;
  /** 中間地点を1つでも決めているか */
  hasWaypoint: boolean;
  /** まだ着いていない中間地点があるか */
  hasOpenWaypoint: boolean;
  completedSteps: number;
  /** 前に中間地点のことを聞いたときの、達成済みステップ数 */
  askedAtCompleted: number;
}): StepPrompt[] {
  const prompts: StepPrompt[] = [];
  if (!input.hasWhy && input.completedSteps > 0) prompts.push("why");
  if (input.completedSteps - input.askedAtCompleted >= WAYPOINT_PROMPT_EVERY) {
    if (!input.hasWaypoint) prompts.push("waypoint");
    else if (input.hasOpenWaypoint) prompts.push("waypointCheck");
  }
  return prompts;
}
