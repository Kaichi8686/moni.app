"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { addDays } from "date-fns";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { useSceneVeil } from "@/components/projects/workspace/SceneVeil";
import { StarterCelebration } from "@/components/projects/workspace/StarterCelebration";
import { MissionPlanSheet } from "@/components/projects/workspace/missions/MissionPlanSheet";
import { StepAchievedSheet } from "@/components/projects/workspace/missions/StepAchievedSheet";
import { ProjectWhySheet } from "@/components/projects/workspace/missions/ProjectWhySheet";
import { StepGateSheet } from "@/components/projects/workspace/missions/StepGateSheet";
import { resolveRoadmapMarkId } from "@/components/projects/workspace/roadmap/roadmapPathMarks";
import { RoadmapNextStepSheet } from "@/components/projects/workspace/roadmap/RoadmapNextStepSheet";
import { RoadmapWaypointCheckDialog } from "@/components/projects/workspace/roadmap/RoadmapWaypointCheckDialog";
import { RoadmapWaypointCreateSheet } from "@/components/projects/workspace/roadmap/RoadmapWaypointCreateSheet";
import { RoadmapWaypointReviewSheet } from "@/components/projects/workspace/roadmap/RoadmapWaypointReviewSheet";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { resolveUserSituation } from "@/lib/projects/coachingContext";
import { persistProjectMotivationAndGoal } from "@/lib/projects/persistProjectBrief";
import { resolveProjectBrief } from "@/lib/projects/projectBrief";
import { hydrateAxisState } from "@/lib/axis-onboarding/sync";
import { hydrateWhyState } from "@/lib/why/sync";
import { loadConfirmedProjectRoot } from "@/lib/projects/projectOverviewRoot";
import { diffCalendarDaysFromTodayJapan } from "@/lib/projects/teamActivityStreak";
import {
  firstOpenWaypoint,
  isPhaseCompleted,
  reachedStepsForWaypoint,
  resolveWaypointIdsForPersist,
} from "@/lib/roadmap/nearHorizon";
import { buildStepJourney, roadmapProgressPct } from "@/lib/roadmap/stepJourney";
import { promptsAfterStep, type StepPrompt } from "@/lib/roadmap/stepPrompts";
import { useRoadmapSummary } from "@/components/projects/workspace/roadmap/useRoadmapSummary";
import type { useRoadmapProject } from "@/lib/roadmap/useRoadmapProject";
import { isIssueSubmitted } from "@/lib/workspace/issueWork";
import {
  isMissionDoing,
  missionStreakDays,
  projectGoalDateKey,
  sortTodoMissions,
  suggestGenreFromTitle,
} from "@/lib/workspace/missionHelpers";
import type { MissionIdea, MissionIdeaContext } from "@/lib/workspace/missionIdeas";
import { listStepTaskGenres } from "@/lib/workspace/taskGenres";

type PhaseKind = "step" | "side" | "waypoint";

type Plan = {
  phaseId: string | null;
  context: MissionIdeaContext;
  justDecided: boolean;
  splitTitle?: string;
};

type NextStep = { id: string; title: string } | null;

/** 達成のあとに聞いている途中のこと。概要から直接開いたときは after が null */
type Asking = {
  prompt: "why" | "waypoint";
  after: { rest: StepPrompt[]; next: NextStep; completedCount: number; stepTitle: string } | null;
};

type Achieved = {
  kind: PhaseKind;
  title: string;
  pct: { before: number; after: number };
  next: { id: string; title: string } | null;
  waypoint: { id: string; title: string } | null;
};

/**
 * ロードマップとミッションをつなぐ1つの流れ。概要とミッションタブの両方で使う。
 * ステップを決める → ミッションを決める → こなす → ふり返って「できた！」 → 達成 → 次のステップ
 */
export function useStepFlow({
  roadmap,
  onShowStep,
}: {
  roadmap: ReturnType<typeof useRoadmapProject>;
  /** 次に取り組むステップへ画面を合わせる */
  onShowStep?: (phaseId: string) => void;
}) {
  const { tx } = useI18n();
  const router = useRouter();
  const {
    project,
    projectId,
    issues,
    phases: workspacePhases,
    uid,
    canEdit,
    coachingContext,
    saveCoachingContext,
    createIssue,
    reload,
  } = useProjectWorkspace();

  const summary = useRoadmapSummary();
  const [rootText, setRootText] = useState("");

  useEffect(() => {
    if (!uid) {
      setRootText("");
      return;
    }
    let cancelled = false;
    setRootText(loadConfirmedProjectRoot(uid).text);
    void Promise.all([hydrateAxisState(uid), hydrateWhyState(uid)]).then(() => {
      if (!cancelled) setRootText(loadConfirmedProjectRoot(uid).text);
    });
    return () => {
      cancelled = true;
    };
  }, [uid]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [gateId, setGateId] = useState<string | null>(null);
  const [gateBusy, setGateBusy] = useState(false);
  const [gateError, setGateError] = useState("");
  const [achieved, setAchieved] = useState<Achieved | null>(null);
  const [nextStepOpen, setNextStepOpen] = useState(false);
  /** はじめの道から開いたとき。全画面で決めて、できたら演出を出す */
  const [nextStepFull, setNextStepFull] = useState(false);
  const [firstStep, setFirstStep] = useState<{ id: string; title: string } | null>(null);
  const { veil, runVeil } = useSceneVeil();
  const [reviewId, setReviewId] = useState<string | null>(null);
  /** 「中間地点に、まだ向かってる？」。答えたあと、next（なければ次のステップ決め）へ進む */
  const [check, setCheck] = useState<{
    waypointId: string;
    title: string;
    completedCount: number;
    next: { id: string; title: string } | null;
  } | null>(null);

  /** Why・中間地点を聞くシート */
  const [asking, setAsking] = useState<Asking | null>(null);

  const phases = roadmap.phases.length > 0 ? roadmap.phases : workspacePhases;
  const waypointIds = coachingContext.roadmapWaypointIds;
  const reached = coachingContext.waypointReachedSteps;
  const planned = coachingContext.stepsAfterWaypoint;
  const journey = useMemo(
    () => buildStepJourney<(typeof phases)[number]>([...phases], waypointIds, reached, planned),
    [phases, planned, reached, waypointIds],
  );
  const activeWaypoint = firstOpenWaypoint(journey.waypoints);
  const brief = resolveProjectBrief({ coachingContext, description: project?.description });
  const projectGoal = brief.projectGoal.trim();
  const impact = brief.problemMotivation.trim();
  const canAdvance = canEdit && roadmap.canEdit;

  const missionsOf = (phaseId: string | null) =>
    issues.filter((issue) => (issue.phaseId ?? null) === phaseId && issue.status !== "cancelled");

  function ideaContext(phaseId: string | null, known?: { title: string; goal?: string }): MissionIdeaContext {
    const phase = known ?? phases.find((item) => item.id === phaseId);
    return {
      projectName: project?.name ?? "",
      goal: projectGoal,
      waypoint: activeWaypoint?.title ?? "",
      stepTitle: phase?.title ?? "",
      stepMark: phase?.goal?.trim() ?? "",
      existing: phaseId ? missionsOf(phaseId).map((issue) => issue.title) : [],
      userSituation: resolveUserSituation(coachingContext) ?? undefined,
    };
  }

  function openPlan(
    phaseId: string | null,
    options: { justDecided?: boolean; splitTitle?: string; known?: { title: string; goal?: string } } = {},
  ) {
    if (!canEdit) return;
    setPlan({
      phaseId,
      context: ideaContext(phaseId, options.known),
      justDecided: Boolean(options.justDecided),
      splitTitle: options.splitTitle,
    });
  }

  function openGate(phaseId: string) {
    setGateError("");
    setGateId(phaseId);
  }

  async function createMissions(
    phaseId: string | null,
    missions: MissionIdea[],
    onCreated: (index: number) => void,
  ) {
    const genres = listStepTaskGenres(phaseId, coachingContext.customTaskGenres ?? [], issues);
    try {
      for (const [index, mission] of missions.entries()) {
        const id = await createIssue({
          title: mission.title,
          status: "todo",
          priority: "medium",
          assigneeIds: uid ? [uid] : [],
          genre: suggestGenreFromTitle(mission.title, genres) ?? undefined,
          phaseId,
          size: mission.days,
          skipReload: true,
        });
        if (!id) throw new Error(tx("ミッションを追加できませんでした", "Couldn’t add the mission"));
        onCreated(index);
      }
    } finally {
      // 途中で失敗しても、できた分は画面に出す
      await reload();
    }
  }

  /** ステップを作り、その id を返す */
  async function createStep(values: { title: string; goal?: string; description?: string; icon?: string }) {
    const start = new Date();
    const hasOpen = journey.nearSteps.some((phase) => !isPhaseCompleted(phase.status));
    /** 最初の一歩は「今週できる大きさ」 */
    const isFirst = !journey.nodes.some((node) => node.kind === "step");
    const id = await roadmap.createPhase({
      ...values,
      icon: values.icon ?? resolveRoadmapMarkId(undefined, journey.nearSteps.length),
      startDate: start.toISOString(),
      endDate: addDays(start, isFirst ? 7 : 14).toISOString(),
      status: hasOpen ? "planned" : "in_progress",
    });
    if (id && isFirst) {
      // 「スタート」で見返すための記録。失敗しても、ステップ作りは止めない
      await saveCoachingContext({
        starterLog: { step: { text: values.title.trim(), at: start.toISOString() } },
      }).catch(() => undefined);
    }
    await reload();
    if (id) {
      onShowStep?.(id);
      // 全画面のときは、演出を見せてからミッション決めへ進む
      if (nextStepFull && nextStepOpen) setFirstStep({ id, title: values.title });
      else openPlan(id, { justDecided: true, known: values });
    }
  }

  const gatePhase = gateId ? phases.find((phase) => phase.id === gateId) ?? null : null;
  const kindOf = (phase: { id: string; sideOf?: string | null }): PhaseKind =>
    journey.waypoints.some((waypoint) => waypoint.id === phase.id) ? "waypoint" : phase.sideOf ? "side" : "step";

  async function achieve() {
    if (!gatePhase || gateBusy) return;
    if (!canAdvance) {
      setGateError(
        roadmap.loading
          ? tx("読み込み中です。少し待ってからもう一度押してね", "Still loading. Try again in a moment")
          : tx("編集権限がありません", "You don’t have permission to edit"),
      );
      return;
    }
    setGateBusy(true);
    setGateError("");
    const phase = gatePhase;
    const kind = kindOf(phase);
    try {
      // 中間地点に着いたら、ここまでに終えたステップを記録する。次のステップは次の区間に並ぶ
      let nearSteps: (typeof phases)[number][] = journey.nearSteps;
      if (kind === "waypoint") {
        const nextReached = reachedStepsForWaypoint([...phases], waypointIds, reached, phase.id, planned);
        await saveCoachingContext({ waypointReachedSteps: nextReached });
        // 先に決めておいた次の区間のステップへ、そのまま続ける
        nearSteps = buildStepJourney<(typeof phases)[number]>(
          phases.map((item) => (item.id === phase.id ? { ...item, status: "completed" as const } : item)),
          waypointIds,
          nextReached,
          planned,
        ).nearSteps;
      }
      await roadmap.updatePhase(phase.id, { status: "completed" });
      const openSteps = nearSteps.filter((step) => step.id !== phase.id && !isPhaseCompleted(step.status));
      const next =
        openSteps.find((step) => step.status === "in_progress") ??
        (kind === "step" ? openSteps.find((step) => step.order > phase.order) : undefined) ??
        openSteps[0] ??
        null;
      if (kind !== "side" && next && next.status !== "in_progress") {
        await roadmap.updatePhase(next.id, { status: "in_progress" });
      }
      await reload();
      setGateId(null);
      setAchieved({
        kind,
        title: phase.title,
        pct: {
          before: roadmapProgressPct(phases, issues),
          after: roadmapProgressPct(
            phases.map((item) => (item.id === phase.id ? { status: "completed" } : item)),
            issues,
          ),
        },
        next: next ? { id: next.id, title: next.title } : null,
        waypoint:
          kind === "step" && !next && activeWaypoint ? { id: activeWaypoint.id, title: activeWaypoint.title } : null,
      });
    } catch (e) {
      setGateError(e instanceof Error ? e.message : tx("達成の反映に失敗しました", "Could not mark this step achieved"));
    } finally {
      setGateBusy(false);
    }
  }

  function openNextStep() {
    setNextStepFull(false);
    setNextStepOpen(true);
  }

  function goNext(next: { id: string; title: string } | null) {
    if (!next) {
      if (canAdvance) openNextStep();
      return;
    }
    onShowStep?.(next.id);
    if (missionsOf(next.id).length === 0) openPlan(next.id);
  }

  function continueAfterAchieved() {
    if (!achieved) return;
    const { kind, next, title } = achieved;
    setAchieved(null);
    if (kind !== "step" || !canEdit) {
      goNext(next);
      return;
    }
    const completedCount = journey.nodes.filter(
      (node) => node.kind === "step" && isPhaseCompleted(node.phase.status),
    ).length;
    const prompts = promptsAfterStep({
      hasWhy: Boolean(impact),
      hasWaypoint: journey.waypoints.length > 0,
      hasOpenWaypoint: Boolean(activeWaypoint),
      completedSteps: completedCount,
      askedAtCompleted: coachingContext.waypointCheckAtCompleted ?? 0,
    });
    ask(prompts, { next, completedCount, stepTitle: title });
  }

  /** 残っている質問を1つずつ出し、終わったら次のステップへ進む */
  function ask(prompts: StepPrompt[], info: { next: NextStep; completedCount: number; stepTitle: string }) {
    const [prompt, ...rest] = prompts;
    if (prompt === "waypointCheck" && activeWaypoint) {
      setCheck({
        waypointId: activeWaypoint.id,
        title: activeWaypoint.title,
        completedCount: info.completedCount,
        next: info.next,
      });
      return;
    }
    if (prompt === "why" || (prompt === "waypoint" && canAdvance)) {
      setAsking({ prompt, after: { rest, ...info } });
      return;
    }
    goNext(info.next);
  }

  function finishAsking() {
    const after = asking?.after;
    setAsking(null);
    if (after) ask(after.rest, after);
  }

  async function saveWhy(why: string) {
    await persistProjectMotivationAndGoal({
      projectId,
      coachingContext,
      description: project?.description,
      problemMotivation: why,
      projectGoal,
    });
    await reload();
    finishAsking();
  }

  async function createWaypoint(title: string) {
    const currentIds = resolveWaypointIdsForPersist([...phases], waypointIds);
    const start = new Date();
    const newId = await roadmap.createPhase({
      title,
      startDate: start.toISOString(),
      endDate: addDays(start, 28).toISOString(),
      status: "planned",
    });
    if (!newId) throw new Error(tx("目印を追加できませんでした", "Could not add the waypoint"));
    await saveCoachingContext({ roadmapWaypointIds: [...currentIds, newId] });
    await reload();
  }

  function closeWaypointCreate() {
    // 決めても「あとで」でも、次に中間地点のことを聞くのは2ステップ先
    const completedCount = asking?.after?.completedCount;
    if (completedCount !== undefined) {
      void saveCoachingContext({ waypointCheckAtCompleted: completedCount }).catch(() => undefined);
    }
    finishAsking();
  }

  const reviewWaypoint = reviewId ? journey.waypoints.find((waypoint) => waypoint.id === reviewId) ?? null : null;
  const nextStepContext = useMemo(
    () => ({
      projectName: project?.name ?? "",
      goal: projectGoal,
      idea: brief.whatToDo.trim(),
      who: coachingContext.starterWho ?? "",
      impact,
      doneSteps: journey.nodes
        .filter((node) => node.kind === "step" && isPhaseCompleted(node.phase.status))
        .slice(-5)
        .map((node) => node.phase.title),
      openSteps: journey.nearSteps.filter((phase) => !isPhaseCompleted(phase.status)).map((phase) => phase.title),
      userSituation: resolveUserSituation(coachingContext),
    }),
    [brief.whatToDo, coachingContext, impact, journey, project?.name, projectGoal],
  );

  const goalKey = projectGoalDateKey(project);
  const daysToGoal = diffCalendarDaysFromTodayJapan(goalKey);
  const gateMissions = gatePhase ? missionsOf(gatePhase.id) : [];

  const element: ReactNode = (
    <>
      {asking?.prompt === "why" ? (
        <ProjectWhySheet
          stepTitle={asking.after?.stepTitle}
          goal={projectGoal}
          rootText={rootText}
          who={coachingContext.starterWho}
          onSave={saveWhy}
          onLater={finishAsking}
        />
      ) : null}

      <RoadmapWaypointCreateSheet
        open={asking?.prompt === "waypoint"}
        goal={projectGoal}
        onClose={closeWaypointCreate}
        onSubmit={createWaypoint}
      />

      <RoadmapNextStepSheet
        open={nextStepOpen}
        waypointTitle={activeWaypoint?.title}
        context={nextStepContext}
        fullScreen={nextStepFull}
        onClose={() => (nextStepFull ? runVeil(() => setNextStepOpen(false)) : setNextStepOpen(false))}
        onSubmitted={() => setNextStepOpen(false)}
        onReviewWaypoint={
          activeWaypoint && canAdvance
            ? () => {
                setNextStepOpen(false);
                setReviewId(activeWaypoint.id);
              }
            : undefined
        }
        onSubmit={(title) => createStep({ title })}
      />

      {firstStep ? (
        <StarterCelebration
          finale
          title={tx("最初の一歩が決まった！", "Your first step is set!")}
          answer={firstStep.title}
          onDone={() =>
            runVeil(() => {
              setFirstStep(null);
              openPlan(firstStep.id, { justDecided: true, known: { title: firstStep.title } });
            })
          }
        />
      ) : null}
      {veil}

      <RoadmapWaypointReviewSheet
        open={Boolean(reviewWaypoint)}
        waypointTitle={reviewWaypoint?.title ?? ""}
        goal={projectGoal}
        onClose={() => setReviewId(null)}
        onEditSteps={() => {
          setReviewId(null);
          router.push(`/projects/${projectId}/roadmap`);
        }}
        onRewrite={async (title) => {
          if (!reviewWaypoint) return;
          const previous = reviewWaypoint.title.trim();
          await roadmap.updatePhase(reviewWaypoint.id, { title });
          if (previous) {
            await saveCoachingContext({
              waypointHistory: [
                { waypointId: reviewWaypoint.id, title: previous, replacedAt: new Date().toISOString() },
                ...(coachingContext.waypointHistory ?? []),
              ],
            });
          }
          await reload();
        }}
        onInsertBefore={async (title) => {
          if (!reviewWaypoint) return;
          const currentIds = resolveWaypointIdsForPersist([...phases], waypointIds);
          const start = new Date();
          const newId = await roadmap.createPhase({
            title,
            startDate: start.toISOString(),
            endDate: addDays(start, 28).toISOString(),
            status: "planned",
          });
          if (!newId) throw new Error(tx("目印を追加できませんでした", "Could not add the waypoint"));
          const at = currentIds.indexOf(reviewWaypoint.id);
          await saveCoachingContext({
            roadmapWaypointIds:
              at >= 0 ? [...currentIds.slice(0, at), newId, ...currentIds.slice(at)] : [newId, ...currentIds],
          });
          await reload();
        }}
      />

      <RoadmapWaypointCheckDialog
        open={Boolean(check)}
        waypointTitle={check?.title ?? ""}
        onKeep={() => {
          if (!check) return;
          setCheck(null);
          void saveCoachingContext({ waypointCheckAtCompleted: check.completedCount }).catch(() => undefined);
          goNext(check.next);
        }}
        onReview={() => {
          if (!check) return;
          setCheck(null);
          void saveCoachingContext({ waypointCheckAtCompleted: check.completedCount }).catch(() => undefined);
          if (check.next) onShowStep?.(check.next.id);
          setReviewId(check.waypointId);
        }}
      />

      {gatePhase ? (
        <StepGateSheet
          kind={kindOf(gatePhase)}
          title={gatePhase.title}
          mark={gatePhase.goal?.trim() ?? ""}
          key={gatePhase.id}
          cleared={gateMissions
            .filter((issue) => isIssueSubmitted(issue))
            .sort((a, b) => (b.submittedAt ?? b.updatedAt).localeCompare(a.submittedAt ?? a.updatedAt))}
          untouched={sortTodoMissions(gateMissions.filter((issue) => !isIssueSubmitted(issue) && !isMissionDoing(issue)))}
          busy={gateBusy}
          error={gateError}
          onClose={() => setGateId(null)}
          onAchieve={() => void achieve()}
          onAddMissions={
            kindOf(gatePhase) === "waypoint"
              ? undefined
              : () => {
                  setGateId(null);
                  openPlan(gatePhase.id);
                }
          }
        />
      ) : null}

      {achieved ? (
        <StepAchievedSheet
          kind={achieved.kind}
          title={achieved.title}
          projectPct={achieved.pct}
          streakDays={missionStreakDays(issues)}
          goal={
            goalKey && daysToGoal !== null && daysToGoal >= 0
              ? { daysLeft: daysToGoal, dateLabel: `${Number(goalKey.slice(5, 7))}/${Number(goalKey.slice(8, 10))}` }
              : null
          }
          nextTitle={achieved.next?.title ?? null}
          canDecideNext={canAdvance}
          waypointTitle={achieved.waypoint?.title ?? null}
          onNext={continueAfterAchieved}
          onReachWaypoint={() => {
            const waypoint = achieved.waypoint;
            setAchieved(null);
            if (waypoint) openGate(waypoint.id);
          }}
          onClose={() => {
            if (achieved.next) onShowStep?.(achieved.next.id);
            setAchieved(null);
          }}
          onSummarize={
            summary.visible
              ? () => {
                  void summary.openSummary().then((ok) => {
                    if (ok) setAchieved(null);
                  });
                }
              : undefined
          }
          summaryBusy={summary.busy}
          summaryError={summary.error}
        />
      ) : null}

      {plan ? (
        <MissionPlanSheet
          key={`${plan.phaseId ?? "none"}-${plan.splitTitle ?? ""}`}
          context={plan.context}
          justDecided={plan.justDecided}
          splitTitle={plan.splitTitle}
          onClose={() => setPlan(null)}
          onSubmit={async (missions, onCreated) => {
            await createMissions(plan.phaseId, missions, onCreated);
            setPlan(null);
          }}
        />
      ) : null}
    </>
  );

  return {
    element,
    canAdvance,
    ideaContext,
    openPlan,
    openGate,
    openNextStep,
    openFirstStep: () =>
      runVeil(() => {
        setNextStepFull(true);
        setNextStepOpen(true);
      }),
    openWhy: () => setAsking({ prompt: "why", after: null }),
    openWaypointCreate: () => setAsking({ prompt: "waypoint", after: null }),
    openReview: (waypointId: string) => setReviewId(waypointId),
    createStep,
  };
}
