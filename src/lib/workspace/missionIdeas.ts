import { isMissionSize, type MissionSize } from "@/lib/workspace/missionSize";

/** AI にミッション案を聞くときの文脈 */
export type MissionIdeaContext = {
  projectName: string;
  goal: string;
  waypoint: string;
  stepTitle: string;
  /** できたの目印 */
  stepMark: string;
  /** このステップにすでにあるミッション */
  existing: string[];
  userSituation?: string;
};

export type MissionIdea = { title: string; days: MissionSize };

/** offline: AI が使えず、よくある進め方を返したとき */
export async function fetchMissionIdeas(
  context: MissionIdeaContext,
  options: { avoid?: string[]; splitTitle?: string } = {},
): Promise<{ ideas: MissionIdea[]; offline: boolean }> {
  const res = await fetch("/api/projects/coach/missions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...context, ...options }),
  });
  if (!res.ok) throw new Error(`mission ideas: ${res.status}`);
  const data = (await res.json()) as { missions?: { title?: unknown; days?: unknown }[]; offline?: boolean };
  const ideas = (Array.isArray(data.missions) ? data.missions : []).flatMap((item) =>
    typeof item?.title === "string" && item.title.trim() && isMissionSize(item.days)
      ? [{ title: item.title.trim(), days: item.days }]
      : [],
  );
  return { ideas, offline: Boolean(data.offline) };
}
