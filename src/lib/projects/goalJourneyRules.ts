/** 大きな目標 → 細かな目標 → グループ → 課題、の進め方ルール */

export type GoalJourneyStage = "gather" | "subgoals" | "groups" | "challenges" | "active";

export const GOAL_JOURNEY_STAGES: GoalJourneyStage[] = [
  "gather",
  "subgoals",
  "groups",
  "challenges",
  "active",
];

/** 細かな目標を決めるのに必要な、賛同した人数 */
export const MIN_ENDORSEMENTS_FOR_SUBGOALS = 2;

export function parseGoalJourneyStage(raw: unknown): GoalJourneyStage {
  if (typeof raw === "string" && (GOAL_JOURNEY_STAGES as string[]).includes(raw)) {
    return raw as GoalJourneyStage;
  }
  return "gather";
}

export function stageIndex(stage: GoalJourneyStage): number {
  return GOAL_JOURNEY_STAGES.indexOf(stage);
}

export function canOpenSubgoals(endorsementCount: number): boolean {
  return endorsementCount >= MIN_ENDORSEMENTS_FOR_SUBGOALS;
}

export function unassignedMemberIds(memberIds: string[], assignedIds: string[]): string[] {
  const assigned = new Set(assignedIds);
  return memberIds.filter((id) => !assigned.has(id));
}

export function groupsReady(input: {
  subgoalIds: string[];
  memberships: { subgoalId: string; userId: string }[];
  endorsedIds: string[];
}): { ready: boolean; emptySubgoalIds: string[]; unassignedIds: string[] } {
  const emptySubgoalIds = input.subgoalIds.filter(
    (id) => !input.memberships.some((row) => row.subgoalId === id),
  );
  const unassignedIds = unassignedMemberIds(
    input.endorsedIds,
    input.memberships.map((row) => row.userId),
  );
  return {
    ready: input.subgoalIds.length > 0 && emptySubgoalIds.length === 0 && unassignedIds.length === 0,
    emptySubgoalIds,
    unassignedIds,
  };
}

export function normalizeChallengeText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[\s　、。．，,.!！?？「」『』（）()]/g, "");
}

/** AIが使えないときの、近い課題の当たり。同じ扱いにするかは人が決める */
export function findSimilarChallenge(
  text: string,
  existing: { id: string; title: string }[],
): { id: string; title: string } | null {
  const needle = normalizeChallengeText(text);
  if (needle.length < 2) return null;
  for (const item of existing) {
    const hay = normalizeChallengeText(item.title);
    if (!hay) continue;
    if (hay === needle || hay.includes(needle) || needle.includes(hay)) {
      return item;
    }
  }
  return null;
}

export function offlineChallengeCandidates(bigGoal: string, subgoal: string): string[] {
  const goal = subgoal.trim() || bigGoal.trim() || "この目標";
  return [
    `「${goal}」の前で、何が止まっているかまだ言葉にできていない`,
    "続けようとしても、途中で手が止まってしまう",
    "誰に何を頼めばいいか、役割がまだ分かれていない",
  ];
}

export function offlineChallengeQuestion(turn: number): string {
  const questions = [
    "それは、いつ・どんなときに困りますか？",
    "それが解けたら、細かな目標にどう近づきますか？",
  ];
  return questions[Math.min(Math.max(turn, 0), questions.length - 1)] ?? questions[0];
}
