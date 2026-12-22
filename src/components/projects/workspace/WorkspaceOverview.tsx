"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Flag, PenLine, Plus, Sparkles } from "lucide-react";
import { ProjectBriefSection } from "@/components/projects/workspace/ProjectBriefSection";
import { ProjectDeletionVoteBanner } from "@/components/projects/workspace/ProjectDeletionVoteBanner";
import { ProjectGoalDetailSheet } from "@/components/projects/workspace/ProjectGoalDetailSheet";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { OverviewDueSoonTasks } from "@/components/projects/workspace/OverviewDueSoonTasks";
import { RoadmapTwoLevelTrack } from "@/components/projects/workspace/roadmap/RoadmapTwoLevelTrack";
import { RoadmapAchieveConfirmDialog } from "@/components/projects/workspace/roadmap/RoadmapAchieveConfirmDialog";
import { RoadmapStepCreateSheet } from "@/components/projects/workspace/roadmap/RoadmapStepCreateSheet";
import { RoadmapWaypointPeekSheet } from "@/components/projects/workspace/roadmap/RoadmapWaypointPeekSheet";
import { RoadmapNextStepSheet } from "@/components/projects/workspace/roadmap/RoadmapNextStepSheet";
import { RoadmapWaypointReviewSheet } from "@/components/projects/workspace/roadmap/RoadmapWaypointReviewSheet";
import { RoadmapWaypointCreateSheet } from "@/components/projects/workspace/roadmap/RoadmapWaypointCreateSheet";
import { RoadmapWaypointCheckDialog } from "@/components/projects/workspace/roadmap/RoadmapWaypointCheckDialog";
import { resolveUserSituation } from "@/lib/projects/coachingContext";
import { resolveRoadmapMarkId } from "@/components/projects/workspace/roadmap/roadmapPathMarks";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { resolveProjectBrief } from "@/lib/projects/projectBrief";
import { buildStepListItems } from "@/lib/roadmap/buildStepListItems";
import {
  firstOpenWaypoint,
  isPhaseCompleted,
  backfillWaypointReached,
  partitionNearHorizon,
  reachedStepsForWaypoint,
  resolveWaypointIdsForPersist,
} from "@/lib/roadmap/nearHorizon";
import { useRoadmapProject } from "@/lib/roadmap/useRoadmapProject";
import { addDays } from "date-fns";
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
    reload: wsReload,
    uid,
    saveCoachingContext,
  } = useProjectWorkspace();
  const roadmap = useRoadmapProject(projectId);
  const projectBrief = resolveProjectBrief({
    coachingContext,
    description: project?.description,
  });
  const projectGoal = projectBrief.projectGoal.trim();
  const problemMotivation = projectBrief.problemMotivation.trim();
  const roadmapEditHref = `/projects/${projectId}/roadmap`;
  const [goalDetailOpen, setGoalDetailOpen] = useState(false);
  const [achievePhaseId, setAchievePhaseId] = useState<string | null>(null);
  const [achieveBusy, setAchieveBusy] = useState(false);
  const [achieveError, setAchieveError] = useState("");
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [createSheetMode, setCreateSheetMode] = useState<"default" | "next">("default");
  const [createBusy, setCreateBusy] = useState(false);
  const [peekWaypoint, setPeekWaypoint] = useState<{
    id: string;
    title: string;
    goal?: string;
    status: "planned" | "in_progress" | "paused" | "completed";
    index: number;
  } | null>(null);
  /** 次の一歩シート */
  const [nextStepOpen, setNextStepOpen] = useState(false);
  /** 中間地点を決めるシート */
  const [waypointCreateOpen, setWaypointCreateOpen] = useState(false);
  /** 見直し中の中間地点 id */
  const [reviewWaypointId, setReviewWaypointId] = useState<string | null>(null);
  /** 達成直後の「中間地点に、まだ向かってる？」 */
  const [waypointCheck, setWaypointCheck] = useState<{
    waypointId: string;
    title: string;
    completedCount: number;
    openNextAfter: boolean;
  } | null>(null);
  const selfMember = project?.members.find((m) => m.id === uid);
  const selfName = selfMember?.name?.trim() || tx("あなた", "You");
  /** 社会に与えたい影響（Why）とゴールの両方が入るまで、ステップは決めない */
  const briefReady = Boolean(problemMotivation && projectGoal);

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
    nearSteps: nearPhases,
    waypoints: waypointPhases,
    segments: segmentPhases,
    activeSegment,
  } = useMemo(
    () =>
      partitionNearHorizon(
        sortedPhases,
        coachingContext.roadmapWaypointIds,
        coachingContext.waypointReachedSteps,
      ),
    [coachingContext.roadmapWaypointIds, coachingContext.waypointReachedSteps, sortedPhases],
  );

  /**
   * 全区間のステップを、表示する順（中間地点1の手前 → 1と2のあいだ → …）に並べて番号を振る。
   * 「いまのステップ」は未完了の先頭で、いつも、いま歩いている区間にある。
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
    return {
      segmentItems: segs,
      currentStepId: built.currentStepId,
    };
  }, [issues, segmentPhases, tx, uid]);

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
    () => waypointPhases.map((p) => ({ id: p.id, title: p.title, completed: isPhaseCompleted(p.status) })),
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
      positionInSegment: at + 1,
      issueDone: stepIssues.filter((issue) => issue.status === "done").length,
      issueTotal: stepIssues.length,
    };
  }, [activeSegment, currentStepId, issues, segmentItems]);

  const activeWaypointId = useMemo(
    () => firstOpenWaypoint(waypointPhases)?.id ?? null,
    [waypointPhases],
  );

  const waypointIdSet = useMemo(() => new Set(waypointPhases.map((p) => p.id)), [waypointPhases]);

  /** 中間地点を除く本線の達成数（「2ステップごと」の数え方） */
  const completedMainStepCount = useMemo(
    () =>
      sortedPhases.filter(
        (p) => !p.sideOf && !waypointIdSet.has(p.id) && isPhaseCompleted(p.status),
      ).length,
    [sortedPhases, waypointIdSet],
  );

  const activeWaypoint = useMemo(() => firstOpenWaypoint(waypointPhases), [waypointPhases]);
  const reviewWaypoint = reviewWaypointId
    ? waypointPhases.find((p) => p.id === reviewWaypointId) ?? null
    : null;

  const nextStepContext = useMemo(
    () => ({
      projectName: project?.name ?? "",
      goal: projectGoal,
      impact: problemMotivation,
      doneSteps: sortedPhases
        .filter((p) => !p.sideOf && !waypointIdSet.has(p.id) && isPhaseCompleted(p.status))
        .slice(-5)
        .map((p) => p.title),
      openSteps: nearPhases.filter((p) => !isPhaseCompleted(p.status)).map((p) => p.title),
      userSituation: resolveUserSituation(coachingContext),
    }),
    [
      coachingContext,
      nearPhases,
      problemMotivation,
      project?.name,
      projectGoal,
      sortedPhases,
      waypointIdSet,
    ],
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
    );
    if (!next) return;
    backfillTriedRef.current = projectId;
    void saveCoachingContext({ waypointReachedSteps: next }).catch(() => undefined);
  }, [
    canEdit,
    coachingContext.roadmapWaypointIds,
    coachingContext.waypointReachedSteps,
    projectId,
    roadmap.canEdit,
    roadmap.phases,
    saveCoachingContext,
  ]);

  const achievePhase = achievePhaseId
    ? sortedPhases.find((phase) => phase.id === achievePhaseId) ?? null
    : null;

  const achieveUnfinishedIssueCount = useMemo(() => {
    if (!achievePhaseId) return 0;
    return issues.filter(
      (issue) =>
        issue.phaseId === achievePhaseId &&
        issue.status !== "cancelled" &&
        issue.status !== "done",
    ).length;
  }, [achievePhaseId, issues]);

  if (loading) return <WorkspacePageSkeleton />;
  if (!project) return <p className="text-sm text-zinc-500">{tx("プロジェクトがありません。", "No project found.")}</p>;

  const completedSteps = sortedPhases.filter((phase) => phase.status === "completed").length;
  const progress =
    sortedPhases.length > 0
      ? Math.round((completedSteps / sortedPhases.length) * 100)
      : issues.length > 0
        ? Math.round((issues.filter((issue) => issue.status === "done").length / issues.length) * 100)
        : 0;

  return (
    <div className="pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))]">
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
            <ProjectBriefSection />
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
          ) : null}

          {trackWaypoints.length > 0 || sortedPhases.length > 0 ? (
            <RoadmapTwoLevelTrack
              waypoints={trackWaypoints}
              segments={trackSegments}
              currentStepId={currentStep?.id ?? null}
              listHref={roadmapEditHref}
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
            />
          ) : null}

          {currentStep ? (
            <div className="mt-6">
              <p className="text-[12px] font-bold text-[#E65100]">
                {tx(
                  `いまのステップ ・ この区間の${currentStep.positionInSegment}つ目`,
                  `Current step · #${currentStep.positionInSegment} in this section`,
                )}
              </p>
              <h3 className="mt-0.5 text-[26px] font-black leading-tight tracking-[0.01em] text-[#202124]">
                {currentStep.title}
              </h3>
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
              {roadmap.canEdit ? (
                <div className="mt-3.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAchieveError("");
                      setAchievePhaseId(currentStep.id);
                    }}
                    className="inline-flex min-h-11 items-center rounded-full bg-[#FF9600] px-4 text-[13px] font-bold text-white active:scale-[0.98] active:brightness-[0.85]"
                  >
                    {tx("このステップを達成する", "Mark step achieved")}
                  </button>
                  {canEdit && briefReady ? (
                    <button
                      type="button"
                      disabled={createBusy}
                      onClick={() => setNextStepOpen(true)}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] border-[#8A3FFC] bg-white px-4 text-[13px] font-bold text-[#6F2BD9] active:scale-[0.98] active:brightness-[0.85] disabled:opacity-50"
                    >
                      <Sparkles className="h-4 w-4" aria-hidden />
                      {tx("次の一歩を決める", "Decide the next step")}
                    </button>
                  ) : null}
                  {canEdit && briefReady && waypointPhases.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => setWaypointCreateOpen(true)}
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
                  disabled={!canEdit || !roadmap.canEdit || createBusy}
                  onClick={() => {
                    if (!canEdit || !roadmap.canEdit) return;
                    if (!briefReady) {
                      /** まず社会に与えたい影響とゴールを決める（概要の入力画面を開く） */
                      window.dispatchEvent(new Event("moni:edit-project-brief"));
                      return;
                    }
                    if (waypointPhases.length === 0) {
                      setWaypointCreateOpen(true);
                      return;
                    }
                    setCreateSheetMode("default");
                    setCreateSheetOpen(true);
                  }}
                  className="flex w-full flex-col items-center gap-3 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/80 px-6 py-10 text-center transition hover:border-orange-300 hover:bg-orange-50/40 disabled:opacity-50"
                >
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-orange-500 text-white shadow-sm">
                    <Plus className="h-6 w-6" strokeWidth={2.5} aria-hidden />
                  </span>
                  <span className="text-sm font-semibold text-zinc-800">
                    {briefReady
                      ? waypointPhases.length === 0
                        ? tx("まず、中間地点を決めよう", "First, set a waypoint")
                        : activeSegment > 0
                          ? tx("次の到達状態を追加", "Add the next arrival state")
                          : tx("最初の到達状態を追加", "Add the first arrival state")
                      : tx("まず、影響とゴールを決めよう", "First, set your impact and goal")}
                  </span>
                  <span className="max-w-xs text-[13px] text-zinc-500">
                    {briefReady
                      ? waypointPhases.length === 0
                        ? tx(
                            "ゴールの手前に、目印を1つ置きます。2つの質問に答えるだけ。",
                            "Place one marker before the goal. Just two questions.",
                          )
                        : (activeSegment > 0
                            ? activeSegment >= waypointPhases.length
                              ? tx(
                                  "中間地点に着きました。ゴールに向けて「〜な状態」で書きましょう。",
                                  "You reached a waypoint. Write the next arrival states toward the goal.",
                                )
                              : tx(
                                  "中間地点に着きました。次の中間地点に向けて「〜な状態」で書きましょう。",
                                  "You reached a waypoint. Write the next arrival states toward the next one.",
                                )
                            : tx(
                                "まずは最初の1〜2個から。「〜な状態」で書きましょう。",
                                "Start with 1–2. Write them as arrival states.",
                              ))
                      : tx(
                          "社会にどのような影響を与えたいかと、ゴールを決めると、最初の一歩を考えられます。",
                          "Once you set the impact you want to have and your goal, you can plan your first step.",
                        )}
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

        <RoadmapStepCreateSheet
          open={createSheetOpen}
          busy={createBusy}
          mode={createSheetMode}
          initialIcon={resolveRoadmapMarkId(undefined, nearPhases.length)}
          onClose={() => {
            setCreateSheetOpen(false);
            setCreateSheetMode("default");
          }}
          onSubmit={async (values) => {
            setCreateBusy(true);
            try {
              const start = new Date();
              const hasOpenNear = nearPhases.some((phase) => phase.status !== "completed");
              await roadmap.createPhase({
                title: values.title,
                goal: values.goal,
                description: values.description,
                icon: values.icon,
                startDate: start.toISOString(),
                endDate: addDays(start, 14).toISOString(),
                status: hasOpenNear ? "planned" : "in_progress",
              });
              await wsReload();
            } finally {
              setCreateBusy(false);
            }
          }}
        />

        <RoadmapWaypointCreateSheet
          open={waypointCreateOpen}
          goal={projectGoal}
          onClose={() => setWaypointCreateOpen(false)}
          onSubmit={async (title) => {
            const currentIds = resolveWaypointIdsForPersist(
              sortedPhases,
              coachingContext.roadmapWaypointIds,
            );
            const start = new Date();
            const newId = await roadmap.createPhase({
              title,
              startDate: start.toISOString(),
              endDate: addDays(start, 28).toISOString(),
              status: "planned",
            });
            if (!newId) throw new Error(tx("目印を追加できませんでした", "Could not add the waypoint"));
            await saveCoachingContext({ roadmapWaypointIds: [...currentIds, newId] });
            await wsReload();
            if (nearPhases.length === 0) {
              setCreateSheetMode("default");
              setCreateSheetOpen(true);
            }
          }}
        />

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
                  setAchieveError("");
                  setAchievePhaseId(id);
                }
              : undefined
          }
          onReview={
            canEdit && roadmap.canEdit && peekWaypoint
              ? () => {
                  const id = peekWaypoint.id;
                  setPeekWaypoint(null);
                  setReviewWaypointId(id);
                }
              : undefined
          }
        />

        <RoadmapNextStepSheet
          open={nextStepOpen}
          waypointTitle={activeWaypoint?.title}
          context={nextStepContext}
          onClose={() => setNextStepOpen(false)}
          onReviewWaypoint={
            activeWaypoint && canEdit && roadmap.canEdit
              ? () => {
                  setNextStepOpen(false);
                  setReviewWaypointId(activeWaypoint.id);
                }
              : undefined
          }
          onSubmit={async (title) => {
            setCreateBusy(true);
            try {
              const start = new Date();
              const hasOpenNear = nearPhases.some((phase) => phase.status !== "completed");
              await roadmap.createPhase({
                title,
                icon: resolveRoadmapMarkId(undefined, nearPhases.length),
                startDate: start.toISOString(),
                endDate: addDays(start, 14).toISOString(),
                status: hasOpenNear ? "planned" : "in_progress",
              });
              await wsReload();
            } finally {
              setCreateBusy(false);
            }
          }}
        />

        <RoadmapWaypointReviewSheet
          open={Boolean(reviewWaypoint)}
          waypointTitle={reviewWaypoint?.title ?? ""}
          goal={projectGoal}
          onClose={() => setReviewWaypointId(null)}
          onEditSteps={() => {
            setReviewWaypointId(null);
            router.push(roadmapEditHref);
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
            await wsReload();
          }}
          onInsertBefore={async (title) => {
            if (!reviewWaypoint) return;
            const currentIds = resolveWaypointIdsForPersist(
              sortedPhases,
              coachingContext.roadmapWaypointIds,
            );
            const start = new Date();
            const newId = await roadmap.createPhase({
              title,
              startDate: start.toISOString(),
              endDate: addDays(start, 28).toISOString(),
              status: "planned",
            });
            if (!newId) throw new Error(tx("目印を追加できませんでした", "Could not add the waypoint"));
            const at = currentIds.indexOf(reviewWaypoint.id);
            const nextIds =
              at >= 0
                ? [...currentIds.slice(0, at), newId, ...currentIds.slice(at)]
                : [newId, ...currentIds];
            await saveCoachingContext({ roadmapWaypointIds: nextIds });
            await wsReload();
          }}
        />

        <RoadmapWaypointCheckDialog
          open={Boolean(waypointCheck)}
          waypointTitle={waypointCheck?.title ?? ""}
          onKeep={() => {
            const check = waypointCheck;
            setWaypointCheck(null);
            if (!check) return;
            void saveCoachingContext({ waypointCheckAtCompleted: check.completedCount }).catch(() => undefined);
            if (check.openNextAfter) setNextStepOpen(true);
          }}
          onReview={() => {
            const check = waypointCheck;
            setWaypointCheck(null);
            if (!check) return;
            void saveCoachingContext({ waypointCheckAtCompleted: check.completedCount }).catch(() => undefined);
            setReviewWaypointId(check.waypointId);
          }}
        />

        <RoadmapAchieveConfirmDialog
          open={Boolean(achievePhase)}
          goal={achievePhase?.goal}
          stepTitle={achievePhase?.title}
          unfinishedIssueCount={achieveUnfinishedIssueCount}
          busy={achieveBusy}
          error={achieveError}
          onCancel={() => {
            if (achieveBusy) return;
            setAchievePhaseId(null);
            setAchieveError("");
          }}
          onConfirm={async () => {
            if (!achievePhase) return;
            if (!roadmap.canEdit) {
              setAchieveError(tx("編集権限がありません", "You don’t have permission to edit"));
              return;
            }
            setAchieveBusy(true);
            setAchieveError("");
            const achievedWasNear = nearPhases.some((phase) => phase.id === achievePhase.id);
            const achievedWaypoint = waypointIdSet.has(achievePhase.id);
            try {
              /** 中間地点に着いたら、ここまでに終えたステップを記録。次のステップは次の区間に並ぶ */
              if (achievedWaypoint && canEdit) {
                await saveCoachingContext({
                  waypointReachedSteps: reachedStepsForWaypoint(
                    sortedPhases,
                    coachingContext.roadmapWaypointIds,
                    coachingContext.waypointReachedSteps,
                    achievePhase.id,
                  ),
                });
              }
              await roadmap.updatePhase(achievePhase.id, { status: "completed" });
              if (!achievePhase.sideOf && achievedWasNear) {
                const idx = nearPhases.findIndex((item) => item.id === achievePhase.id);
                const next =
                  idx >= 0
                    ? nearPhases.slice(idx + 1).find((item) => item.status !== "completed")
                    : undefined;
                if (next) {
                  await roadmap.updatePhase(next.id, { status: "in_progress" });
                }
              }
              await wsReload();
              setAchievePhaseId(null);

              /** 近視野を達成したら、枠が空くので次の一歩を決められる */
              if (achievedWasNear && canEdit) {
                const remainingOpen = nearPhases.filter(
                  (phase) => phase.id !== achievePhase.id && phase.status !== "completed",
                ).length;
                const openNextAfter = remainingOpen < 2;
                const completedCount = completedMainStepCount + 1;
                const lastCheck = coachingContext.waypointCheckAtCompleted ?? 0;
                /** 2ステップごとに「中間地点に、まだ向かってる？」を1問だけ */
                if (activeWaypoint && completedCount - lastCheck >= 2) {
                  setWaypointCheck({
                    waypointId: activeWaypoint.id,
                    title: activeWaypoint.title,
                    completedCount,
                    openNextAfter,
                  });
                } else if (openNextAfter) {
                  setNextStepOpen(true);
                }
              }
            } catch (e) {
              setAchieveError(
                e instanceof Error
                  ? e.message
                  : tx("達成の反映に失敗しました", "Could not mark this step achieved"),
              );
            } finally {
              setAchieveBusy(false);
            }
          }}
        />
      </div>

    </div>
  );
}
