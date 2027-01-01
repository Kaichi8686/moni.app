"use client";

import { useMemo } from "react";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { groupChallenges, type ChallengeWhen } from "@/lib/projects/laterChallenges";
import { buildStepJourney } from "@/lib/roadmap/stepJourney";

/** 道の並びと、あとで向き合う課題。概要・ミッション・見通しの3か所で同じものを見せる */
export function useOutlook() {
  const { tx } = useI18n();
  const { phases, coachingContext } = useProjectWorkspace();
  const { roadmapWaypointIds, waypointReachedSteps, stepsAfterWaypoint, laterChallenges } = coachingContext;

  const journey = useMemo(
    () => buildStepJourney(phases, roadmapWaypointIds, waypointReachedSteps, stepsAfterWaypoint),
    [phases, roadmapWaypointIds, stepsAfterWaypoint, waypointReachedSteps],
  );
  const groups = useMemo(() => groupChallenges(laterChallenges, journey), [journey, laterChallenges]);

  /** 「ステップ3」「中間地点1」 */
  function phaseName(phaseId: string): string {
    const node = journey.nodes.find((item) => item.phase.id === phaseId);
    if (node?.kind === "step") return tx(`ステップ${node.number}`, `Step ${node.number}`);
    if (node?.kind === "waypoint") return tx(`中間地点${node.index + 1}`, `Waypoint ${node.index + 1}`);
    return tx("横のステップ", "Side step");
  }

  function whenLabel(when: ChallengeWhen): string {
    if (when.kind === "nextStep") return tx("次のステップに進んだら", "At the next step");
    if (when.kind === "date") {
      const [year, month, day] = when.date.split("-").map(Number);
      const md = year === new Date().getFullYear() ? `${month}/${day}` : `${year}/${month}/${day}`;
      return tx(`${md}になったら`, `On ${md}`);
    }
    if (when.kind === "phase") {
      const node = journey.nodes.find((item) => item.phase.id === when.phaseId);
      const name = phaseName(when.phaseId);
      return node?.kind === "waypoint"
        ? tx(`${name}に着いたら`, `After reaching ${name.toLowerCase()}`)
        : tx(`${name}になったら`, `At ${name.toLowerCase()}`);
    }
    return tx("いつかは、まだ決めていない", "Not decided yet");
  }

  return { journey, groups, phaseName, whenLabel };
}
