"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Flag, PenLine, Plus, Sparkles } from "lucide-react";
import { ProjectBriefSection } from "@/components/projects/workspace/ProjectBriefSection";
import { StarterRoad } from "@/components/projects/workspace/StarterRoad";
import { ProjectOverviewBar } from "@/components/projects/workspace/ProjectOverviewBar";
import { ProjectDeletionVoteBanner } from "@/components/projects/workspace/ProjectDeletionVoteBanner";
import { ProjectGoalDetailSheet } from "@/components/projects/workspace/ProjectGoalDetailSheet";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { OverviewDueSoonTasks } from "@/components/projects/workspace/OverviewDueSoonTasks";
import { RoadmapTwoLevelTrack } from "@/components/projects/workspace/roadmap/RoadmapTwoLevelTrack";
import { RoadmapSummaryCard } from "@/components/projects/workspace/roadmap/RoadmapSummaryCard";
import { useRoadmapSummary } from "@/components/projects/workspace/roadmap/useRoadmapSummary";
import { useStepFlow } from "@/components/projects/workspace/missions/useStepFlow";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MISSION_BTN_WHITE } from "@/components/projects/workspace/missions/missionStyles";
import { roadmapProgressPct } from "@/lib/roadmap/stepJourney";
import { isIssueSubmitted } from "@/lib/workspace/issueWork";
import { RoadmapWaypointPeekSheet } from "@/components/projects/workspace/roadmap/RoadmapWaypointPeekSheet";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { persistProjectMotivationAndGoal } from "@/lib/projects/persistProjectBrief";
import { resolveProjectBrief } from "@/lib/projects/projectBrief";
import { buildStartEntries, shouldShowStarterRoad, starterStates } from "@/lib/projects/starterRoad";
import { buildStepListItems } from "@/lib/roadmap/buildStepListItems";
import {
  firstOpenWaypoint,
  isPhaseCompleted,
  backfillWaypointReached,
  partitionNearHorizon,
} from "@/lib/roadmap/nearHorizon";
import { useRoadmapProject } from "@/lib/roadmap/useRoadmapProject";
import { WAYPOINT_PROMPT_EVERY } from "@/lib/roadmap/stepPrompts";
import { WorkspacePageSkeleton } from "@/components/ui/Skeleton";
import { ProjectOfficePreview } from "@/components/project-office/ProjectOfficePreview";

export default function WorkspaceOverview() {
  const { tx } = useI18n();
  const router = useRouter();
  const {
    project,
    projectId,
    issues,
    phases: workspacePhases,
    loading,
    canEdit,
    coachingContext,
    uid,
    saveCoachingContext,
    reload,
  } = useProjectWorkspace();
  const roadmap = useRoadmapProject(projectId);
  /** ステップを決める → ミッション → ふり返って「できた！」 → 次のステップ（ミッションタブと同じ流れ） */
  const flow = useStepFlow({ roadmap });
  const summary = useRoadmapSummary();
  const projectBrief = resolveProjectBrief({
    coachingContext,
    description: project?.description,
  });
  const projectGoal = projectBrief.projectGoal.trim();
  const problemMotivation = projectBrief.problemMotivation.trim();
  const roadmapEditHref = `/projects/${projectId}/roadmap`;
  const [goalDetailOpen, setGoalDetailOpen] = useState(false);
  const [peekWaypoint, setPeekWaypoint] = useState<{
    id: string;
    title: string;
    goal?: string;
    status: "planned" | "in_progress" | "paused" | "completed";
    index: number;
  } | null>(null);
  const selfMember = project?.members.find((m) => m.id === uid);
  const selfName = selfMember?.name?.trim() || tx("あなた", "You");
  /** 最初に決めるのはゴールだけ。Why と中間地点は、少し進んでから聞く（promptsAfterStep） */
  const briefReady = Boolean(projectGoal);

  /**
   * 「すべて見る」地図ページと同じ project_phases を使う。
   * 地図側で削除した直後でも概要に戻ったときに連動するよう、
   * roadmap hook を優先し、初回ロード中のみ workspace のキャッシュを出す。
   * reload 中も roadmap.phases を保持し、達成直後に古い workspace へ戻らないようにする。
   */
  const sortedPhases = useMemo(() => {
    const source = roadmap.phases.length > 0 ? roadmap.phases : workspacePhases;
    return [...source].sort((a, b) => a.order - b.order);
  }, [roadmap.phases, workspacePhases]);

  const {
    waypoints: waypointPhases,
    segments: segmentPhases,
    activeSegment,
  } = useMemo(
    () =>
      partitionNearHorizon(
        sortedPhases,
        coachingContext.roadmapWaypointIds,
        coachingContext.waypointReachedSteps,
        coachingContext.stepsAfterWaypoint,
      ),
    [
      coachingContext.roadmapWaypointIds,
      coachingContext.stepsAfterWaypoint,
      coachingContext.waypointReachedSteps,
      sortedPhases,
    ],
  );

  /**
   * 全区間のステップを、表示する順（中間地点1の手前 → 1と2のあいだ → …）に並べて番号を振る。
   * 「いまのステップ」は、いま歩いている区間の未完了の先頭（先の区間に置いたものは含めない）。
   */
  const { segmentItems, currentStepId } = useMemo(() => {
    const built = buildStepListItems(segmentPhases.flat(), {
      issues,
      assigneeUserId: uid,
      nextMoveLabel: tx("次の一手", "Next move"),
      dueLabelPrefix: tx("期限", "Due"),
    });
    const byId = new Map(built.items.map((item) => [item.id, item]));
    let n = 0;
    const segs = segmentPhases.map((seg) =>
      seg
        .map((phase) => byId.get(phase.id))
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
        .map((item) => ({ ...item, stepNumber: ++n })),
    );
    const near = segs[activeSegment] ?? [];
    const current =
      near.find((item) => item.status === "in_progress") ?? near.find((item) => item.status !== "completed");
    return {
      segmentItems: segs,
      currentStepId: current?.id ?? null,
    };
  }, [activeSegment, issues, segmentPhases, tx, uid]);

  const waypointItems = useMemo(
    () =>
      waypointPhases.map((phase) => {
        const status =
          phase.status === "completed" ||
          phase.status === "in_progress" ||
          phase.status === "paused" ||
          phase.status === "planned"
            ? phase.status
            : ("planned" as const);
        return {
          id: phase.id,
          title: phase.title,
          goal: phase.goal,
          status,
        };
      }),
    [waypointPhases],
  );

  /** 概要の道に渡す形（中間地点と、区間ごとのマス） */
  const trackWaypoints = useMemo(
    () =>
      waypointPhases.map((p) => ({
        id: p.id,
        title: p.title,
        goal: p.goal ?? undefined,
        completed: isPhaseCompleted(p.status),
      })),
    [waypointPhases],
  );
  const trackSegments = useMemo(
    () => segmentPhases.map((seg) => seg.map((p) => ({ id: p.id, completed: isPhaseCompleted(p.status) }))),
    [segmentPhases],
  );

  /** いまのステップ（いま歩いている区間の未完了の先頭） */
  const currentStep = useMemo(() => {
    if (!currentStepId) return null;
    const seg = segmentItems[activeSegment] ?? [];
    const at = seg.findIndex((item) => item.id === currentStepId);
    if (at < 0) return null;
    const item = seg[at]!;
    if (item.status === "completed") return null;
    const stepIssues = issues.filter((issue) => issue.phaseId === item.id && issue.status !== "cancelled");
    return {
      id: item.id,
      title: item.title,
      goal: item.goal?.trim() ?? "",
      stepNumber: item.stepNumber,
      issueDone: stepIssues.filter((issue) => isIssueSubmitted(issue)).length,
      issueTotal: stepIssues.length,
    };
  }, [activeSegment, currentStepId, issues, segmentItems]);

  const activeWaypointId = useMemo(
    () => firstOpenWaypoint(waypointPhases)?.id ?? null,
    [waypointPhases],
  );

  /**
   * この仕組みより前に達成した中間地点があれば、そこまでに終えたステップを一度だけ記録する。
   * 以降に作るステップは、達成した中間地点と次の中間地点のあいだに並ぶ。
   */
  const backfillTriedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!canEdit || !roadmap.canEdit || roadmap.phases.length === 0) return;
    if (backfillTriedRef.current === projectId) return;
    const next = backfillWaypointReached(
      roadmap.phases,
      coachingContext.roadmapWaypointIds,
      coachingContext.waypointReachedSteps,
      coachingContext.stepsAfterWaypoint,
    );
    if (!next) return;
    backfillTriedRef.current = projectId;
    void saveCoachingContext({ waypointReachedSteps: next }).catch(() => undefined);
  }, [
    canEdit,
    coachingContext.roadmapWaypointIds,
    coachingContext.stepsAfterWaypoint,
    coachingContext.waypointReachedSteps,
    projectId,
    roadmap.canEdit,
    roadmap.phases,
    saveCoachingContext,
  ]);

  // 保存のあとの再読み込みでは画面を消さない（開いているシートが閉じてしまうため）
  if (loading && project?.id !== projectId) return <WorkspacePageSkeleton />;
  if (!project) return <p className="text-sm text-zinc-500">{tx("プロジェクトがありません。", "No project found.")}</p>;

  const completedSteps = sortedPhases.filter((phase) => isPhaseCompleted(phase.status)).length;
  const progress = roadmapProgressPct(sortedPhases, issues);
  const stepCleared = Boolean(
    currentStep && currentStep.issueTotal > 0 && currentStep.issueDone >= currentStep.issueTotal,
  );

  const idea = projectBrief.whatToDo.trim();
  const starter = {
    idea,
    goal: projectGoal,
    why: problemMotivation,
    who: coachingContext.starterWho ?? "",
    skipped: coachingContext.starterSkipped ?? [],
    phaseCount: sortedPhases.length,
    issueCount: issues.length,
  };
  if (canEdit && shouldShowStarterRoad(starter)) {
    // flow.element は下の概要と同じ位置に置く（最初の一歩を保存した瞬間にシートが作り直されないように）
    return (
      <>
      <div className="mx-auto max-w-3xl pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] pt-3">
        <div className="-mx-4 -mt-7 mb-7 md:-mx-6 md:-mt-8">
          <ProjectOfficePreview projectId={projectId} userId={uid} displayName={selfName} />
        </div>
        <ProjectDeletionVoteBanner />
        <StarterRoad
          states={starterStates(starter)}
          values={{ idea, goal: projectGoal, who: starter.who || problemMotivation }}
          stepReady={roadmap.canEdit}
          onSave={async (square, value) => {
            const starterLog = { [square]: { text: value, at: new Date().toISOString() } };
            if (square === "who") {
              await saveCoachingContext({ starterWho: value, starterLog });
              return;
            }
            await persistProjectMotivationAndGoal({
              projectId,
              coachingContext,
              description: project.description,
              problemMotivation,
              projectGoal: square === "goal" ? value : projectGoal,
              whatToDo: square === "idea" ? value : idea,
            });
            await saveCoachingContext({ starterLog });
            await reload();
          }}
          onSkip={(square) =>
            saveCoachingContext({ starterSkipped: [...starter.skipped.filter((item) => item !== square), square] })
          }
          onDecideStep={flow.openFirstStep}
        />
      </div>
      {flow.element}
      </>
    );
  }

  return (
    <>
    <div className="pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))]">
      <ProjectOverviewBar hideUntilRoot={!problemMotivation} />
      <section className="-mx-4 -mt-4 border-b border-zinc-200 bg-white md:-mx-6 md:-mt-5">
        <ProjectOfficePreview
          projectId={projectId}
          userId={uid}
          displayName={selfName}
        />
        <div className="px-4 pb-5 pt-4 sm:px-5 md:px-6">
          <div className="mx-auto max-w-3xl">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold tracking-tight text-zinc-950 sm:text-xl">
                  {project.name}
                </h2>
                <p className="mt-1 text-[12px] text-zinc-500">
                  {tx(`${project.members.length}人のメンバー`, `${project.members.length} members`)}
                </p>
              </div>
              <p className="shrink-0 text-2xl font-semibold tabular-nums tracking-tight text-orange-500 sm:text-3xl">
                {progress}%
              </p>
            </div>
            <p className="mt-3 text-[13px] font-medium text-zinc-700">
              {sortedPhases.length > 0
                ? tx(
                    `ステップ ${completedSteps}/${sortedPhases.length} 完了`,
                    `${completedSteps}/${sortedPhases.length} steps complete`,
                  )
                : tx("ロードマップ未設定", "Roadmap not set")}
            </p>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-zinc-100 shadow-sm">
              <div
                className="h-full rounded-full bg-orange-400 shadow-sm transition-[width] duration-500"
                style={{ width: `${progress}%` }}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
              />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-3xl space-y-7 pt-7">
        <ProjectDeletionVoteBanner />
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-zinc-950 sm:text-lg">{tx("ロードマップ", "Roadmap")}</h2>
            {canEdit ? (
              <Link
                href={roadmapEditHref}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-[12px] font-bold text-orange-700 shadow-sm transition hover:border-orange-300 hover:bg-orange-100"
              >
                <PenLine className="h-3.5 w-3.5" aria-hidden />
                {tx("編集する", "Edit")}
              </Link>
            ) : null}
          </div>
          {/* 未入力はゴール CTA、入力後は同じ位置にゴールバナー */}
          <div className="mb-4">
            <ProjectBriefSection
              onSaved={() => {
                // ゴールを書いたら、そのまま最初の一歩へ
                if (roadmap.canEdit && sortedPhases.length === 0) flow.openNextStep();
              }}
            />
          </div>
          <Link
            href={`/projects/${projectId}/goals`}
            className="mb-4 flex w-full flex-col gap-1 rounded-2xl border border-orange-100 bg-orange-50/70 px-4 py-3 text-left"
          >
            <span className="text-[13px] font-bold text-orange-900">
              {tx("大きな目標から、仲間と進める", "Move toward a big goal with others")}
            </span>
            <span className="text-[12px] leading-relaxed text-orange-900/80">
              {tx(
                "賛同した仲間で細かな目標を決め、グループに分かれて課題を作ります。",
                "Agree on the goal, set smaller goals, split into groups, and write challenges.",
              )}
            </span>
          </Link>
          {problemMotivation ? (
            <button
              type="button"
              onClick={() => setGoalDetailOpen(true)}
              className="mb-4 flex w-full flex-col gap-0.5 text-left active:scale-[0.98] active:brightness-[0.85]"
            >
              <span className="text-[11px] text-[#5F6368]">{tx("社会に与えたい影響", "The impact you want to have")}</span>
              <span className="text-[14px] font-medium leading-relaxed text-[#202124]">{problemMotivation}</span>
            </button>
          ) : canEdit && briefReady && completedSteps > 0 ? (
            <button
              type="button"
              onClick={flow.openWhy}
              className="mb-4 flex min-h-11 w-full flex-col gap-0.5 text-left active:scale-[0.98] active:brightness-[0.85]"
            >
              <span className="text-[11px] text-[#5F6368]">{tx("社会に与えたい影響", "The impact you want to have")}</span>
              <span className="text-[14px] font-bold leading-relaxed text-[#E65100]">
                {tx("誰の、どんな顔が見たい？ 書いてみる", "Whose face do you want to see light up? Write it")}
              </span>
            </button>
          ) : null}

          {trackWaypoints.length > 0 || sortedPhases.length > 0 ? (
            <RoadmapTwoLevelTrack
              waypoints={trackWaypoints}
              segments={trackSegments}
              currentStepId={currentStep?.id ?? null}
              listHref={roadmapEditHref}
              goalTitle={projectGoal}
              startEntries={buildStartEntries({
                log: coachingContext.starterLog,
                skipped: starter.skipped,
                current: {
                  idea,
                  goal: projectGoal,
                  who: starter.who,
                  step: segmentPhases.flat()[0]?.title ?? "",
                },
              })}
              onSelectWaypoint={(index) => {
                const waypoint = waypointItems[index];
                if (!waypoint) return;
                setPeekWaypoint({
                  id: waypoint.id,
                  title: waypoint.title,
                  goal: waypoint.goal,
                  status: waypoint.status,
                  index,
                });
              }}
              summary={
                summary.visible
                  ? {
                      exists: summary.exists,
                      busy: summary.busy,
                      error: summary.error,
                      onOpen: () => void summary.openSummary(),
                    }
                  : undefined
              }
            />
          ) : null}

          {summary.visible && (!currentStep || summary.exists) ? (
            <div className="mt-4">
              <RoadmapSummaryCard
                exists={summary.exists}
                busy={summary.busy}
                error={summary.error}
                canEdit={summary.canEdit}
                onOpen={() => void summary.openSummary()}
              />
            </div>
          ) : null}

          {currentStep ? (
            <div className="mt-6">
              <p className="text-[12px] font-bold text-[#E65100]">
                {tx(`めざす状態（ステップ${currentStep.stepNumber}）`, `Where you want to be (step ${currentStep.stepNumber})`)}
              </p>
              <h3 className="mt-0.5 text-[26px] font-black leading-tight tracking-[0.01em] text-[#202124]">
                {currentStep.title}
              </h3>
              {currentStep.goal ? (
                <p className="mt-1.5 text-[12px] leading-relaxed text-[#5F6368]">
                  <b className="mr-2 text-[#C76F00]">{tx("できたの目印", "How you’ll know")}</b>
                  {currentStep.goal}
                </p>
              ) : null}
              {currentStep.issueTotal > 0 ? (
                <div className="mt-3 flex items-center gap-2.5">
                  <span
                    className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-[#FFE7C2]"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={currentStep.issueTotal}
                    aria-valuenow={currentStep.issueDone}
                  >
                    <span
                      className="rounded-full bg-[#FF9600] transition-[width] duration-500"
                      style={{ width: `${(currentStep.issueDone / currentStep.issueTotal) * 100}%` }}
                    />
                  </span>
                  <span className="text-[12px] text-[#5F6368]">
                    {tx(
                      `ミッション ${currentStep.issueDone}/${currentStep.issueTotal} おわった`,
                      `${currentStep.issueDone}/${currentStep.issueTotal} tasks done`,
                    )}
                  </span>
                </div>
              ) : null}
              {/* 主ボタンは、いまやることを1つだけ */}
              <div className="mt-4 flex flex-col gap-3.5">
                {stepCleared && flow.canAdvance ? (
                  <DuoButton fullWidth onClick={() => flow.openGate(currentStep.id)}>
                    {tx("次のステップへ", "Go to the next step")}
                  </DuoButton>
                ) : currentStep.issueTotal === 0 && canEdit ? (
                  <DuoButton fullWidth onClick={() => flow.openPlan(currentStep.id)}>
                    {tx("このステップのミッションを決める", "Plan missions for this step")}
                  </DuoButton>
                ) : (
                  <DuoButton
                    fullWidth
                    onClick={() => router.push(`/projects/${projectId}/issues?phase=${encodeURIComponent(currentStep.id)}`)}
                  >
                    {tx("ミッションをすすめる", "Go to missions")}
                  </DuoButton>
                )}
                {flow.canAdvance && !stepCleared ? (
                  <button
                    type="button"
                    onClick={() => flow.openGate(currentStep.id)}
                    className={`${MISSION_BTN_WHITE} min-h-[50px] w-full rounded-2xl text-[15px] shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-[4px]`}
                  >
                    {tx("次のステップへ", "Go to the next step")}
                  </button>
                ) : null}
              </div>
              {roadmap.canEdit && canEdit && briefReady ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {canEdit && briefReady ? (
                    <button
                      type="button"
                      onClick={flow.openNextStep}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] border-[#8A3FFC] bg-white px-4 text-[13px] font-bold text-[#6F2BD9] active:scale-[0.98] active:brightness-[0.85] disabled:opacity-50"
                    >
                      <Sparkles className="h-4 w-4" aria-hidden />
                      {tx("その次のステップも決める", "Plan the step after this")}
                    </button>
                  ) : null}
                  {canEdit && briefReady && waypointPhases.length === 0 && completedSteps >= WAYPOINT_PROMPT_EVERY ? (
                    <button
                      type="button"
                      onClick={flow.openWaypointCreate}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#E8EAED] bg-white px-4 text-[13px] font-medium text-[#E65100] active:scale-[0.98] active:brightness-[0.85]"
                    >
                      <Flag className="h-4 w-4" aria-hidden />
                      {tx("中間地点を決める", "Set a waypoint")}
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="mt-6">
                <button
                  type="button"
                  disabled={!canEdit || !roadmap.canEdit}
                  onClick={() => {
                    if (!canEdit || !roadmap.canEdit) return;
                    if (!briefReady) {
                      /** まずゴールを決める（概要の入力画面を開く） */
                      window.dispatchEvent(new Event("moni:edit-project-brief"));
                      return;
                    }
                    flow.openNextStep();
                  }}
                  className="flex w-full flex-col items-center gap-3 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/80 px-6 py-10 text-center transition hover:border-orange-300 hover:bg-orange-50/40 disabled:opacity-50"
                >
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-orange-500 text-white shadow-sm">
                    <Plus className="h-6 w-6" strokeWidth={2.5} aria-hidden />
                  </span>
                  <span className="text-sm font-semibold text-zinc-800">
                    {!briefReady
                      ? tx("まず、ゴールを決めよう", "First, set your goal")
                      : completedSteps === 0
                        ? tx("最初の一歩を決めよう", "Decide your first step")
                        : tx("次のステップを決めよう", "Decide the next step")}
                  </span>
                  <span className="max-w-xs text-[13px] text-zinc-500">
                    {!briefReady
                      ? tx(
                          "「いつまでに、何ができていたらうれしい？」に答えるだけ。",
                          "Just answer: by when, and what would you love to have done?",
                        )
                      : completedSteps === 0
                        ? tx("今週できる小さなことを1つ。候補から選べます。", "One small thing for this week. You can pick from ideas.")
                        : activeSegment > 0 && activeSegment >= waypointPhases.length
                          ? tx("中間地点に着きました。ゴールに向けて、次を決めましょう。", "You reached a waypoint. Decide what comes next toward the goal.")
                          : activeSegment > 0
                            ? tx("中間地点に着きました。次の中間地点に向けて決めましょう。", "You reached a waypoint. Decide what comes next toward the next one.")
                            : tx("候補から選ぶか、自分で書けます。", "Pick from ideas or write your own.")}
                  </span>
                </button>
            </div>
          )}

          <div className="mt-6">
            <OverviewDueSoonTasks
              issues={issues}
              userId={uid}
              customGenres={coachingContext.customTaskGenres}
              onSelect={(issue) =>
                router.push(`/projects/${projectId}/issues?task=${encodeURIComponent(issue.id)}`)
              }
            />
          </div>
        </section>

        {project && projectGoal ? (
          <ProjectGoalDetailSheet
            open={goalDetailOpen}
            onClose={() => setGoalDetailOpen(false)}
            projectName={project.name}
            goal={projectGoal}
            problemMotivation={problemMotivation}
            canEdit={false}
          />
        ) : null}

        <RoadmapWaypointPeekSheet
          open={Boolean(peekWaypoint)}
          index={peekWaypoint?.index ?? 0}
          title={peekWaypoint?.title ?? ""}
          goal={peekWaypoint?.goal}
          status={peekWaypoint?.status ?? "planned"}
          isActive={Boolean(peekWaypoint && peekWaypoint.id === activeWaypointId)}
          history={(coachingContext.waypointHistory ?? [])
            .filter((h) => h.waypointId === peekWaypoint?.id)
            .map((h) => h.title)}
          onClose={() => setPeekWaypoint(null)}
          onAchieve={
            roadmap.canEdit && peekWaypoint
              ? () => {
                  const id = peekWaypoint.id;
                  setPeekWaypoint(null);
                  flow.openGate(id);
                }
              : undefined
          }
          onReview={
            canEdit && roadmap.canEdit && peekWaypoint
              ? () => {
                  const id = peekWaypoint.id;
                  setPeekWaypoint(null);
                  flow.openReview(id);
                }
              : undefined
          }
        />

      </div>

    </div>
    {flow.element}
    </>
  );
}
