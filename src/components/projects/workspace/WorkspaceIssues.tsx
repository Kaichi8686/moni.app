"use client";

import { WorkspacePageSkeleton } from "@/components/ui/Skeleton";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, ChevronDown, ChevronRight, MoreVertical, Pin, Plus, StickyNote } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { DoingCarousel } from "@/components/projects/workspace/missions/DoingCarousel";
import { MissionCelebration } from "@/components/projects/workspace/missions/MissionCelebration";
import { MissionDueSheet } from "@/components/projects/workspace/missions/MissionDueSheet";
import { MissionGenreTile } from "@/components/projects/workspace/missions/MissionGenreTile";
import { MissionQuickAddSheet } from "@/components/projects/workspace/missions/MissionQuickAddSheet";
import { MissionCard, MissionRow } from "@/components/projects/workspace/missions/MissionRows";
import {
  OthersMissionsEntry,
  OthersMissionsSheet,
  type OthersMission,
} from "@/components/projects/workspace/missions/OthersMissions";
import { MissionStepPath } from "@/components/projects/workspace/missions/MissionStepPath";
import { StepSwitcher } from "@/components/projects/workspace/missions/StepSwitcher";
import { useStepFlow } from "@/components/projects/workspace/missions/useStepFlow";
import { MISSION_BTN_WHITE, MISSION_CHIP, MISSION_CHIP_OFF } from "@/components/projects/workspace/missions/missionStyles";
import { useFullscreenCoverStyle } from "@/hooks/useFullscreenCoverStyle";
import { repairIosLayoutViewport } from "@/lib/ios/repairIosLayoutViewport";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { GenreCreateWizard } from "@/components/projects/workspace/GenreCreateWizard";
import { IssueCreateWizard } from "@/components/projects/workspace/IssueCreateWizard";
import { IssueTaskFilesPanel } from "@/components/projects/workspace/IssueTaskFilesPanel";
import { assigneeNames, issueAssigneeIds } from "@/lib/workspace/issueAssignees";
import { requiredFilesReady } from "@/lib/workspace/issueWorkFiles";
import {
  hasMissionStartArrived,
  isMissionDoing,
  missionStreakDays,
  otherOwnerId,
  projectGoalDateKey,
  sortDoingMissions,
  sortTodoMissions,
  ymd,
} from "@/lib/workspace/missionHelpers";
import {
  readMissionOpenTimes,
  saveMissionOpenTimes,
  sortByLastOpened,
  withMissionOpened,
} from "@/lib/workspace/missionOpenMemory";
import { isPhaseCompleted } from "@/lib/roadmap/nearHorizon";
import { diffCalendarDaysFromTodayJapan } from "@/lib/projects/teamActivityStreak";
import { buildStepJourney, defaultJourneyPhaseId, journeyStops } from "@/lib/roadmap/stepJourney";
import { useRoadmapProject } from "@/lib/roadmap/useRoadmapProject";
import { dueKeyForSize, missionSizeFromLabels } from "@/lib/workspace/missionSize";
import { shouldResumeGenreCreate } from "@/lib/workspace/genreCreateDraft";
import { readIssueCreateDraft, readIssueCreateOpen } from "@/lib/workspace/issueCreateDraft";
import {
  getProjectMemoFiles,
  mergeMissionFilesIntoMemo,
  PROJECT_MEMO_FILE_LIMIT,
  storedWorkFileRefInUse,
  upsertProjectMemoFiles,
} from "@/lib/workspace/genreMemos";
import type { IssueWorkFile } from "@/lib/workspace/issueWorkFiles";
import { dateInputToIso, isoToDateInput, isIssueSubmitted, isTaskGenre, type TaskGenre } from "@/lib/workspace/issueWork";
import { sortIssuesByDueDate } from "@/lib/workspace/sortIssuesByDueDate";
import {
  isCustomTaskGenreId,
  listStepTaskGenres,
  MAX_CUSTOM_TASK_GENRES,
  resolveGenreMeta,
} from "@/lib/workspace/taskGenres";
import {
  ISSUE_STEP_MEMORY_TTL_MS,
  markIssueStepLeft,
  readRecentIssueScreen,
  rememberIssueScreen,
  type RememberedIssueScreen,
} from "@/lib/workspace/issueStepMemory";
import type { Issue, Member, Phase } from "@/lib/workspace/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { featureNameOf } from "@/components/projects/workspace/features/FeatureLinkChips";

/** null = ステップ未設定の課題用バケット */
type PhaseKey = string | null;

type Screen =
  | { kind: "step"; phaseId: PhaseKey }
  | { kind: "genre"; phaseId: PhaseKey; genre: TaskGenre }
  | { kind: "memo"; phaseId: PhaseKey }
  /**
   * fromStep: ステップ画面の一覧から開いた（戻るとステップ画面へ。ジャンル画面を下に敷かない）
   * backTo: 「ほかのステップのミッションも見る」から別のステップのミッションを開いたとき、戻る先のステップ
   */
  | { kind: "task"; phaseId: PhaseKey; genre: TaskGenre; issueId: string; fromStep?: boolean; backTo?: PhaseKey };

/** ほかのメンバーの変更（始めた・クリアしたなど）を取りにいく間隔 */
const REFRESH_MS = 20000;

/** 「はじめた！」を出しておく時間 */
const STARTED_NOTE_MS = 6000;

const SLIDE_OUT_MS = 220;

function phaseKeyOf(issue: Issue): PhaseKey {
  return issue.phaseId ?? null;
}

/** 濃い見出し／パンくず用（ステップ名のみ） */
function stepLabel(
  phaseId: PhaseKey,
  phases: Phase[],
  tx: (ja: string, en: string) => string,
): string {
  if (!phaseId) return tx("ステップ未設定", "No step");
  const index = phases.findIndex((phase) => phase.id === phaseId);
  const phase = index >= 0 ? phases[index] : undefined;
  if (!phase) return tx("不明なステップ", "Unknown step");
  return phase.title;
}

/** ジャンル一覧の丸（クリア済みはオレンジで塗る） */
function MissionRing({ done }: { done: boolean }) {
  return done ? (
    <span className="inline-flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-[#FF9600] text-white">
      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
    </span>
  ) : (
    <span className="h-[26px] w-[26px] shrink-0 rounded-full border-2 border-[#d5d8dc] bg-white shadow-[0_2px_0_#d5d8dc]" />
  );
}

function shouldResumeIssueCreate(projectId: string, phaseId: string | null, genre: string): boolean {
  const open = readIssueCreateOpen(projectId);
  if (open && open.genre === genre && (open.phaseId ?? null) === (phaseId ?? null)) return true;
  return Boolean(readIssueCreateDraft(projectId, phaseId, genre));
}

/** ジャンル／課題への右スライドパネル（作成ウィザードと同系） */
function IssuesSlidePanel({
  children,
  exiting,
  animateEnter = true,
  zClass = "z-[200]",
}: {
  children: ReactNode;
  exiting?: boolean;
  /** false のとき下層パネルとして静止表示（課題の下のジャンルなど） */
  animateEnter?: boolean;
  zClass?: string;
}) {
  // マウント時の値だけ使う（課題の下層になったあと再スライドしない）
  const [shouldAnimateEnter] = useState(animateEnter);
  const [entered, setEntered] = useState(!shouldAnimateEnter);
  // Avoid inset-0 / bottom:0 — iOS can leave layout viewport short so fixed
  // bottom anchors mid-screen and the lower half stays blank white.
  const coverStyle = useFullscreenCoverStyle();
  useEffect(() => {
    if (!shouldAnimateEnter) return;
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, [shouldAnimateEnter]);

  const motionClass = exiting
    ? "issue-create-wizard-out"
    : entered
      ? shouldAnimateEnter
        ? "issue-create-wizard-in"
        : ""
      : "translate-x-full";

  return (
    <div
      className={`moni-issues-underlay fixed left-0 right-0 top-0 ${zClass} w-full max-w-[100vw] overflow-x-hidden overflow-y-auto overscroll-contain bg-[#FAFAFA] px-4 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))] ${motionClass}`}
      style={coverStyle}
    >
      <div className="mx-auto w-full min-w-0 max-w-3xl">{children}</div>
    </div>
  );
}

export default function WorkspaceIssues() {
  const { tx, locale } = useI18n();
  const {
    projectId,
    loading,
    issues,
    phases,
    project,
    uid,
    canEdit,
    createIssue,
    features,
    restorePausedIssue,
    refreshIssues,
    saveIssueWork,
    updateIssue,
    deleteIssue,
    coachingContext,
    saveCoachingContext,
    registerBackHandler,
  } = useProjectWorkspace();
  const router = useRouter();
  const searchParams = useSearchParams();
  const featureFilter = searchParams.get("feature");
  const [oldRouteOpen, setOldRouteOpen] = useState(false);
  const [restoreAsk, setRestoreAsk] = useState<Issue | null>(null);
  const [screen, setScreen] = useState<Screen | null>(null);
  const [creating, setCreating] = useState(false);
  const [addingGenre, setAddingGenre] = useState(false);
  const [error, setError] = useState("");
  const [genreMenuOpen, setGenreMenuOpen] = useState(false);
  const [confirmDeleteGenre, setConfirmDeleteGenre] = useState(false);
  const [genreExiting, setGenreExiting] = useState(false);
  const [memoExiting, setMemoExiting] = useState(false);
  const [taskExiting, setTaskExiting] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<{ title: string; phaseId: PhaseKey } | null>(null);
  /** 「ほかのステップのミッションも見る」の画面 */
  const [allStepsOpen, setAllStepsOpen] = useState(false);
  const [allStepsExiting, setAllStepsExiting] = useState(false);
  /** ミッションを最後に開いた時刻。大きいカードを最近開いた順にする */
  const [openTimes, setOpenTimes] = useState(() => readMissionOpenTimes(projectId));
  const [othersOpen, setOthersOpen] = useState(false);
  const [startingId, setStartingId] = useState<string | null>(null);
  /** 「はじめた！」を出しているミッション */
  const [startedId, setStartedId] = useState<string | null>(null);
  const [dueEditId, setDueEditId] = useState<string | null>(null);
  /** 「やる」で自分を担当に足したミッションの、足す前の担当（リストにもどすときに戻す） */
  const assigneesBeforeStart = useRef(new Map<string, string[]>());
  /** チェックを押したあと「本当にクリアにする？」を確認中のミッション */
  const [confirmMission, setConfirmMission] = useState<Issue | null>(null);
  const entryHandled = useRef(false);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (exitTimer.current) clearTimeout(exitTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!startedId) return;
    const hide = window.setTimeout(() => setStartedId(null), STARTED_NOTE_MS);
    return () => window.clearTimeout(hide);
  }, [startedId]);

  // ジャンル一覧・メモ・課題詳細では下タブを隠す
  const issuesDrillActive = useRef(false);
  useEffect(() => {
    const drill =
      screen?.kind === "genre" ||
      screen?.kind === "memo" ||
      screen?.kind === "task" ||
      (allStepsOpen && !allStepsExiting);
    document.documentElement.classList.toggle("moni-issues-drill", Boolean(drill));
    const wasDrill = issuesDrillActive.current;
    issuesDrillActive.current = drill;
    // Only repair when leaving the fixed slide stack entirely (not genre→task).
    if (wasDrill && !drill) repairIosLayoutViewport();
    return () => document.documentElement.classList.remove("moni-issues-drill");
  }, [allStepsExiting, allStepsOpen, screen?.kind]);

  // だれかが「やる」を押したら、いっしょに担当している人の画面でも「いまやってる」に入るようにする
  useEffect(() => {
    if (screen?.kind !== "step") return;
    const refresh = () => {
      if (document.visibilityState === "visible") void refreshIssues().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", refresh);
    const timer = window.setInterval(refresh, REFRESH_MS);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.clearInterval(timer);
    };
  }, [refreshIssues, screen?.kind]);

  useEffect(() => {
    return () => {
      if (issuesDrillActive.current) repairIosLayoutViewport();
    };
  }, []);


  const sortedPhases = useMemo(
    () => [...phases].sort((a, b) => a.order - b.order),
    [phases],
  );

  const journey = useMemo(
    () => buildStepJourney(sortedPhases, coachingContext.roadmapWaypointIds, coachingContext.waypointReachedSteps),
    [coachingContext.roadmapWaypointIds, coachingContext.waypointReachedSteps, sortedPhases],
  );
  const roadmap = useRoadmapProject(projectId);
  const flow = useStepFlow({ roadmap, onShowStep: goToStep });

  const customGenres = useMemo(
    () => coachingContext.customTaskGenres ?? [],
    [coachingContext.customTaskGenres],
  );

  const openIssues = useMemo(
    () => issues.filter((issue) => issue.status !== "cancelled" && issue.status !== "paused"),
    [issues],
  );

  const unlinkedCount = useMemo(
    () => openIssues.filter((issue) => !issue.phaseId).length,
    [openIssues],
  );

  function focusCurrentStep(): Screen {
    return { kind: "step", phaseId: defaultJourneyPhaseId(journey) };
  }

  function goToStep(nextId: PhaseKey) {
    setAddingGenre(false);
    setCreating(false);
    setMemoExiting(false);
    setDoneOpen(false);
    setAllStepsOpen(false);
    setOthersOpen(false);
    setError("");
    setScreen({ kind: "step", phaseId: nextId });
  }

  function toScreen(remembered: RememberedIssueScreen): Screen | null {
    if (remembered.kind === "step") {
      return { kind: "step", phaseId: remembered.phaseId };
    }
    if (!isTaskGenre(remembered.genre)) return null;
    if (remembered.kind === "genre") {
      return { kind: "genre", phaseId: remembered.phaseId, genre: remembered.genre };
    }
    return {
      kind: "task",
      phaseId: remembered.phaseId,
      genre: remembered.genre,
      issueId: remembered.issueId,
      fromStep: remembered.fromStep,
    };
  }

  function toRemembered(next: Screen): RememberedIssueScreen {
    // メモはステップとして覚える（再入場でメモを強制しない）
    if (next.kind === "step" || next.kind === "memo") {
      return { kind: "step", phaseId: next.phaseId };
    }
    if (next.kind === "genre") {
      return { kind: "genre", phaseId: next.phaseId, genre: next.genre };
    }
    return {
      kind: "task",
      phaseId: next.phaseId,
      genre: next.genre,
      issueId: next.issueId,
      fromStep: next.fromStep,
    };
  }

  useEffect(() => {
    if (entryHandled.current) return;
    // phases 未取得のまま「未設定」で確定しない（ロード待ち）
    if (loading) return;

    const params = new URLSearchParams(window.location.search);
    const task = params.get("task");
    const genre = params.get("genre");
    const phase = params.get("phase");

    if (task) {
      if (issues.length === 0) return;
      const issue = issues.find((item) => item.id === task);
      entryHandled.current = true;
      if (issue) {
        setScreen({
          kind: "task",
          phaseId: phaseKeyOf(issue),
          genre: issue.genre,
          issueId: issue.id,
          fromStep: true,
        });
      }
      return;
    }

    if (phase || genre) {
      let phaseId: PhaseKey | undefined;
      if (phase === "none") phaseId = null;
      else if (phase) {
        if (sortedPhases.length === 0) {
          entryHandled.current = true;
          setScreen(focusCurrentStep());
          return;
        }
        if (!sortedPhases.some((item) => item.id === phase)) {
          entryHandled.current = true;
          setScreen(focusCurrentStep());
          return;
        }
        phaseId = phase;
      }

      entryHandled.current = true;
      if (genre && isTaskGenre(genre)) {
        setScreen({ kind: "genre", phaseId: phaseId ?? null, genre });
      } else if (phaseId !== undefined) {
        setScreen({ kind: "step", phaseId });
      } else {
        setScreen(focusCurrentStep());
      }
      return;
    }

    // クエリなし: 短時間の離脱なら直前の画面（ジャンル一覧・課題含む）、それ以外はいまのステップ
    entryHandled.current = true;
    const validIds = new Set(sortedPhases.map((item) => item.id));
    const issueIds = new Set(issues.map((item) => item.id));
    const remembered = readRecentIssueScreen(projectId, { validPhaseIds: validIds, issueIds });
    if (remembered) {
      const restored = toScreen(remembered);
      if (restored) {
        setScreen(restored);
        if (restored.kind === "genre" && shouldResumeIssueCreate(projectId, restored.phaseId, restored.genre)) {
          setCreating(true);
        }
        if (restored.kind === "step" && shouldResumeGenreCreate(projectId, restored.phaseId)) {
          setAddingGenre(true);
        }
        return;
      }
    }
    setScreen(focusCurrentStep());
  }, [issues, loading, projectId, sortedPhases]);

  // 課題作成中に他画面へ行っても、開いていた作成画面を再開する
  useEffect(() => {
    if (!screen || screen.kind !== "genre" || creating) return;
    if (shouldResumeIssueCreate(projectId, screen.phaseId, screen.genre)) {
      setCreating(true);
    }
  }, [screen, projectId, creating]);

  // ジャンル作成中に他画面へ行っても、開いていた作成画面を再開する
  useEffect(() => {
    if (!screen || screen.kind !== "step" || addingGenre || !canEdit) return;
    if (shouldResumeGenreCreate(projectId, screen.phaseId)) {
      setAddingGenre(true);
    }
  }, [screen, projectId, addingGenre, canEdit]);

  // 見ている画面を記憶／離脱時刻を刻む。長時間バックグラウンドならいまのステップへ戻す
  useEffect(() => {
    if (!projectId || !screen || loading) return;
    rememberIssueScreen(projectId, toRemembered(screen));
    let leftAtMs: number | null = null;

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        leftAtMs = Date.now();
        markIssueStepLeft(projectId);
        return;
      }
      if (leftAtMs != null && Date.now() - leftAtMs > ISSUE_STEP_MEMORY_TTL_MS) {
        const next = focusCurrentStep();
        setScreen(next);
        rememberIssueScreen(projectId, toRemembered(next));
        setAddingGenre(false);
        setCreating(false);
        setMemoExiting(false);
        setError("");
      } else {
        rememberIssueScreen(projectId, toRemembered(screen));
      }
      leftAtMs = null;
    };
    const onPageHide = () => {
      leftAtMs = Date.now();
      markIssueStepLeft(projectId);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      markIssueStepLeft(projectId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- screen 全体を覚える
  }, [loading, projectId, screen, sortedPhases]);

  const rememberOpened = useCallback(
    (issueId: string) => {
      const next = withMissionOpened(readMissionOpenTimes(projectId), issueId);
      saveMissionOpenTimes(projectId, next);
      setOpenTimes(next);
    },
    [projectId],
  );

  // どこから開いても（一覧・ジャンル・通知のリンク）、開いた順に入れる
  const openedIssueId = screen?.kind === "task" ? screen.issueId : null;
  useEffect(() => {
    if (openedIssueId) rememberOpened(openedIssueId);
  }, [openedIssueId, rememberOpened]);

  const names = useMemo(() => {
    const map: Record<string, string> = {};
    for (const member of project?.members ?? []) map[member.id] = member.name;
    return map;
  }, [project?.members]);

  const activeGenre =
    !screen || screen.kind === "step" || screen.kind === "memo" ? null : screen.genre;
  const activeIssue =
    screen && screen.kind === "task"
      ? issues.find((issue) => issue.id === screen.issueId) ?? null
      : null;
  const memoIssue = useMemo((): Issue | null => {
    if (!screen || screen.kind !== "memo") return null;
    const now = new Date().toISOString();
    const workFiles = getProjectMemoFiles(coachingContext.genreMemos).map((file) => ({
      ...file,
      required: undefined,
      completedAt: undefined,
    }));
    return {
      id: "project-memo",
      title: tx("メモ", "Memo"),
      status: "todo",
      priority: "no_priority",
      assigneeIds: [],
      projectId,
      phaseId: screen.phaseId ?? undefined,
      createdAt: now,
      updatedAt: now,
      labels: [],
      genre: "think",
      workspaceText: "",
      workspaceBoard: null,
      workFiles,
      attachments: [],
    };
  }, [coachingContext.genreMemos, projectId, screen, tx]);

  const stepGenres = useMemo(() => {
    if (!screen) return [] as TaskGenre[];
    return listStepTaskGenres(screen.phaseId, customGenres, openIssues);
  }, [screen, customGenres, openIssues]);

  /** ピン留めを先頭に。その後は未提出→提出済み、期限が近い順。 */
  function issuesFor(phaseId: PhaseKey, genre?: TaskGenre) {
    const filtered = openIssues.filter((issue) => {
      if (featureFilter) {
        if (issue.featureId !== featureFilter) return false;
      } else if (phaseKeyOf(issue) !== phaseId) {
        return false;
      }
      if (genre && issue.genre !== genre) return false;
      return true;
    });
    const pinned = [...filtered]
      .filter((issue) => Boolean(issue.pinnedAt))
      .sort((a, b) => (b.pinnedAt ?? "").localeCompare(a.pinnedAt ?? ""));
    const unpinned = filtered.filter((issue) => !issue.pinnedAt);
    const open = sortIssuesByDueDate(unpinned.filter((issue) => !isIssueSubmitted(issue)));
    const done = sortIssuesByDueDate(unpinned.filter((issue) => isIssueSubmitted(issue)));
    return [...pinned, ...open, ...done];
  }

  function openCountFor(phaseId: PhaseKey, genre?: TaskGenre) {
    return issuesFor(phaseId, genre).filter((issue) => !isIssueSubmitted(issue)).length;
  }

  async function saveMissionFilesToMemo(files: IssueWorkFile[]) {
    const merged = mergeMissionFilesIntoMemo(getProjectMemoFiles(coachingContext.genreMemos), files);
    if (!merged.ok) {
      throw new Error(
        tx(
          `メモに置けるファイルは${PROJECT_MEMO_FILE_LIMIT}件までです`,
          `A memo can hold up to ${PROJECT_MEMO_FILE_LIMIT} files`,
        ),
      );
    }
    const nextMemos = upsertProjectMemoFiles(coachingContext.genreMemos, merged.files);
    await saveCoachingContext({ genreMemos: nextMemos });
  }

  function storedFileStillUsed(
    file: IssueWorkFile,
    except: { issueId?: string; memoFileId?: string },
  ): boolean {
    return storedWorkFileRefInUse(file, {
      issues,
      memos: coachingContext.genreMemos,
      exceptIssueId: except.issueId,
      exceptMemoFileId: except.memoFileId,
    });
  }

  function closeAllSteps() {
    if (allStepsExiting) return;
    setAllStepsExiting(true);
    setError("");
    window.setTimeout(() => {
      setAllStepsOpen(false);
      setAllStepsExiting(false);
    }, SLIDE_OUT_MS);
  }

  function scheduleExit(kind: "genre" | "memo" | "task", next: Screen) {
    if (exitTimer.current) clearTimeout(exitTimer.current);
    if (kind === "task") setTaskExiting(true);
    else if (kind === "memo") setMemoExiting(true);
    else {
      setGenreExiting(true);
      setGenreMenuOpen(false);
      setConfirmDeleteGenre(false);
      setCreating(false);
      setMemoExiting(false);
    }
    exitTimer.current = setTimeout(() => {
      setScreen(next);
      setTaskExiting(false);
      setMemoExiting(false);
      setGenreExiting(false);
      exitTimer.current = null;
    }, SLIDE_OUT_MS);
  }

  if (!screen) {
    return <WorkspacePageSkeleton />;
  }

  // ミッションを開いている間も、下のステップ画面は元のステップのままにする
  const stepPhaseId = screen.kind === "task" && screen.backTo !== undefined ? screen.backTo : screen.phaseId;

  const taskFromStep = screen.kind === "task" && Boolean(screen.fromStep);
  const showGenrePanel =
    ((screen.kind === "genre" || (screen.kind === "task" && !taskFromStep)) && Boolean(activeGenre) && !genreExiting) ||
    genreExiting;
  const showMemoPanel = (screen.kind === "memo" && Boolean(memoIssue) && !memoExiting) || memoExiting;
  const showTaskPanel =
    (screen.kind === "task" && Boolean(activeIssue) && Boolean(activeGenre) && !taskExiting) || taskExiting;
  // 退場アニメ中も screen は task のまま
  const genreUnderlay = screen.kind === "task" && !taskFromStep;

  const genreMeta = activeGenre ? resolveGenreMeta(activeGenre, customGenres) : null;
  const GenreIcon = genreMeta?.icon;
  const genreRows = activeGenre ? issuesFor(screen.phaseId, activeGenre) : [];
  const genreDoneCount = genreRows.filter((issue) => isIssueSubmitted(issue)).length;
  const canDeleteActiveGenre = Boolean(canEdit && activeGenre && isCustomTaskGenreId(activeGenre));

  const nodeOf = (phaseId: PhaseKey) => journey.nodes.find((node) => node.phase.id === phaseId) ?? null;
  const badgeOf = (node: ReturnType<typeof nodeOf>) =>
    node?.kind === "step" ? String(node.number) : node ? "★" : "";
  const stepNode = nodeOf(stepPhaseId);
  const stepAchieved = Boolean(stepNode && isPhaseCompleted(stepNode.phase.status));

  const stepMissions = issuesFor(stepPhaseId);
  const stepOpen = stepMissions.filter((issue) => !isIssueSubmitted(issue));
  const stepDone = stepMissions.filter((issue) => isIssueSubmitted(issue));
  const allOpen = openIssues.filter((issue) => !isIssueSubmitted(issue));
  const memberIds = new Set((project?.members ?? []).map((member) => member.id));
  const ownerOf = (issue: Issue) => otherOwnerId(issue, uid, memberIds);
  /** 自分の担当と、まだだれの担当でもないもの。ほかの人の分は1つの項目にまとめる */
  const available = stepOpen.filter((issue) => !ownerOf(issue));
  /** 最近開いた順。まだ開いていないものは期限が近い順で後ろに並べる */
  const doing = sortByLastOpened(sortDoingMissions(available.filter(isMissionDoing), uid), openTimes);
  const waiting = sortTodoMissions(available.filter((issue) => !isMissionDoing(issue)));
  /** 何も始めていないときに、大きいカードで1つだけすすめる */
  const upNext =
    canEdit && !stepAchieved && doing.length === 0
      ? waiting.find((issue) => hasMissionStartArrived(issue.beginAt)) ?? waiting[0] ?? null
      : null;
  const todo = waiting.filter((issue) => issue !== upNext);
  /** ミッションをやる人。抜けたメンバーは出さず、自分がいれば先頭にする */
  const peopleOf = (issue: Issue): Member[] =>
    issueAssigneeIds(issue)
      .flatMap((id) => project?.members.find((member) => member.id === id) ?? [])
      .sort((a, b) => Number(b.id === uid) - Number(a.id === uid));

  /** ほかの人だけが担当のもの。始めているものを先に、期限が近い順 */
  const othersIn = (pool: Issue[]): OthersMission[] => {
    const theirs = pool.filter((issue) => ownerOf(issue));
    return [
      ...sortDoingMissions(theirs.filter(isMissionDoing), uid),
      ...sortTodoMissions(theirs.filter((issue) => !isMissionDoing(issue))),
    ].map((issue) => ({
      issue,
      people: peopleOf(issue),
    }));
  };
  const stepOthers = othersIn(stepOpen);
  const allOthers = othersIn(allOpen);
  const hasTeammates = (project?.members.length ?? 0) > 1;
  /** このステップの外で自分が進めているもの。見落とさないように数だけ出す */
  const doingElsewhere = allOpen.filter(
    (issue) => isMissionDoing(issue) && !ownerOf(issue) && phaseKeyOf(issue) !== stepPhaseId,
  ).length;

  const targetKey = projectGoalDateKey(project);
  const daysToGoal = diffCalendarDaysFromTodayJapan(targetKey);
  const goalDateLabel = targetKey ? `${Number(targetKey.slice(5, 7))}/${Number(targetKey.slice(8, 10))}` : "";

  const stepMark = stepNode?.phase.goal?.trim() ?? "";
  /** 「次のステップへ」を出せる（まだ達成していないステップ・中間地点） */
  const canGate = Boolean(canEdit && stepNode && !stepAchieved);
  const allCleared = stepMissions.length > 0 && stepOpen.length === 0;

  const hasMissions = (phaseId: string) => openIssues.some((issue) => issue.phaseId === phaseId);
  const stops = journeyStops(journey, { hasMissions, activeId: stepPhaseId, hasUnassigned: unlinkedCount > 0 });
  const stopIndex = stops.indexOf(stepPhaseId);
  const stopAt = (index: number) => {
    const id = stops[index];
    return id === undefined ? null : { id, title: stepLabel(id, sortedPhases, tx) };
  };
  const currentNode = nodeOf(journey.currentStepId);

  /** 「ステップ2」「中間地点1」 */
  function nodeName(node: ReturnType<typeof nodeOf>): string {
    if (!node) return tx("ステップ未設定", "No step");
    if (node.kind === "step") return tx(`ステップ${node.number}`, `Step ${node.number}`);
    if (node.kind === "waypoint") return tx(`中間地点${node.index + 1}`, `Waypoint ${node.index + 1}`);
    return tx("横のステップ", "Side step");
  }

  function stepEyebrow(): string {
    if (!stepNode) return "";
    const currentIndex = journey.nodes.findIndex((node) => node.phase.id === journey.currentStepId);
    const state = stepAchieved
      ? tx("達成", "Achieved")
      : stepPhaseId === journey.currentStepId
        ? tx("いまここ", "You’re here")
        : journey.nodes.indexOf(stepNode) > currentIndex
          ? tx("このあと", "Coming up")
          : tx("まだ途中", "Not done yet");
    return `${nodeName(stepNode)} ・ ${state}`;
  }

  /** 全部のステップのミッションを、道の順にステップごとに分ける。始めているものを先に出す */
  const allAvailable = allOpen.filter((issue) => !ownerOf(issue));
  const allStepRows = [
    ...sortDoingMissions(allAvailable.filter(isMissionDoing), uid),
    ...sortTodoMissions(allAvailable.filter((issue) => !isMissionDoing(issue))),
  ];
  const allStepGroups = [
    ...journey.nodes.map((node) => ({
      key: node.phase.id,
      label: `${nodeName(node)} ・ ${node.phase.title}`,
      rows: allStepRows.filter((issue) => issue.phaseId === node.phase.id),
    })),
    {
      key: "none",
      label: tx("ステップ未設定", "No step"),
      rows: allStepRows.filter((issue) => !nodeOf(phaseKeyOf(issue))),
    },
  ].filter((group) => group.rows.length > 0);

  const celebrationNode = celebration ? nodeOf(celebration.phaseId) : null;
  const celebrationMissions = celebration ? issuesFor(celebration.phaseId) : [];
  const celebrationDone = celebrationMissions.filter((issue) => isIssueSubmitted(issue)).length;
  const celebrationCleared = celebrationMissions.length > 0 && celebrationDone === celebrationMissions.length;

  const dueEditIssue = dueEditId ? issues.find((issue) => issue.id === dueEditId) ?? null : null;
  const startedIssue = startedId ? issues.find((issue) => issue.id === startedId) ?? null : null;
  const startedDueKey = isoToDateInput(startedIssue?.dueDate);
  const startedDueLabel = startedDueKey ? `${Number(startedDueKey.slice(5, 7))}/${Number(startedDueKey.slice(8, 10))}` : "";

  function openMission(issue: Issue) {
    setTaskExiting(false);
    setStartedId(null);
    setScreen({
      kind: "task",
      phaseId: phaseKeyOf(issue),
      genre: issue.genre,
      issueId: issue.id,
      fromStep: true,
      backTo: stepPhaseId,
    });
  }

  /** 「やる」。順番も数の上限もない。期限は、大きさがあれば今日から数える */
  async function startMission(issue: Issue) {
    if (!canEdit || !uid || startingId) return;
    setStartingId(issue.id);
    setError("");
    const size = missionSizeFromLabels(issue.labels);
    const assigneeIds = issueAssigneeIds(issue);
    const joins = !assigneeIds.includes(uid);
    try {
      await updateIssue(issue.id, {
        status: "in_progress",
        ...(size ? { dueDate: dateInputToIso(dueKeyForSize(size)) } : {}),
        ...(joins ? { assigneeIds: [...assigneeIds, uid] } : {}),
        // 取り組み日より早く始めたら、今日を取り組み日にする
        ...(hasMissionStartArrived(issue.beginAt) ? {} : { beginAt: dateInputToIso(ymd(new Date())) }),
      });
      if (joins) assigneesBeforeStart.current.set(issue.id, assigneeIds);
      setStartedId(issue.id);
      rememberOpened(issue.id);
      setOthersOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("はじめられませんでした", "Couldn’t start it"));
    } finally {
      setStartingId(null);
    }
  }

  async function putBackMission(issue: Issue) {
    const before = assigneesBeforeStart.current.get(issue.id);
    await updateIssue(issue.id, {
      status: "todo",
      ...(missionSizeFromLabels(issue.labels) ? { dueDate: null } : {}),
      ...(before ? { assigneeIds: before } : {}),
    });
    assigneesBeforeStart.current.delete(issue.id);
    setStartedId(null);
    setDueEditId(null);
  }

  /** 一覧からクリア。取り組み日前、または必須ファイルが残っていれば中を開く */
  async function completeMission(issue: Issue) {
    if (!canEdit || completingId) return;
    // 取り組み日が来る前に丸だけで提出すると取り消せないので、中を開くだけにする
    if (!hasMissionStartArrived(issue.beginAt)) {
      openMission(issue);
      return;
    }
    if (!requiredFilesReady(issue.workFiles ?? [])) {
      openMission(issue);
      return;
    }
    // 押し間違いで提出しないよう、先に確認する
    setConfirmMission(issue);
  }

  async function confirmCompleteMission() {
    const issue = confirmMission;
    if (!issue || completingId) return;
    setConfirmMission(null);
    setCompletingId(issue.id);
    setError("");
    try {
      await saveIssueWork(issue.id, { submittedAt: new Date().toISOString() });
      setStartedId(null);
      setCelebration({ title: issue.title, phaseId: phaseKeyOf(issue) });
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("クリアにできませんでした", "Couldn’t mark it clear"));
    } finally {
      setCompletingId(null);
    }
  }

  const genreOf = (issue: Issue) => resolveGenreMeta(issue.genre, customGenres);

  const genreLabelOf = (issue: Issue) => (locale === "en" ? genreOf(issue).en : genreOf(issue).ja);

  function renderCard(issue: Issue) {
    return (
      <MissionCard
        key={issue.id}
        className="w-full shrink-0 snap-start snap-always"
        issue={issue}
        genre={genreOf(issue)}
        genreLabel={genreLabelOf(issue)}
        featureLabel={featureNameOf(features, issue.featureId)}
        people={peopleOf(issue)}
        doing={isMissionDoing(issue)}
        isNew={issue.id === startedId}
        busy={completingId === issue.id || startingId !== null}
        onOpen={() => openMission(issue)}
        onStart={canEdit ? () => void startMission(issue) : undefined}
        onEditDue={canEdit ? () => setDueEditId(issue.id) : undefined}
        onComplete={canEdit ? () => void completeMission(issue) : undefined}
      />
    );
  }

  function renderRow(issue: Issue) {
    return (
      <MissionRow
        key={issue.id}
        issue={issue}
        genre={genreOf(issue)}
        genreLabel={genreLabelOf(issue)}
        featureLabel={featureNameOf(features, issue.featureId)}
        people={peopleOf(issue)}
        busy={startingId !== null || completingId === issue.id}
        onOpen={() => openMission(issue)}
        onStart={canEdit ? () => void startMission(issue) : undefined}
        onComplete={canEdit ? () => void completeMission(issue) : undefined}
      />
    );
  }

  function openOthers() {
    setError("");
    setOthersOpen(true);
  }

  function openGenre(genre: TaskGenre) {
    setGenreMenuOpen(false);
    setConfirmDeleteGenre(false);
    setGenreExiting(false);
    setScreen({ kind: "genre", phaseId: stepPhaseId, genre });
  }

  return (
    <>
      {/*
        In-flow step genre list. Kept mounted under task/canvas/doc overlays.
        Marked so immersive editors can hide it — iOS otherwise flashes it
        through the keyboard gap (fixed layers clip to visualViewport).
      */}
      <div className="moni-issues-underlay mx-auto flex w-full max-w-3xl flex-col pb-[calc(var(--bottom-nav-clearance)+1.5rem)]">
        <header className="-mx-4 -mt-[max(0.75rem,env(safe-area-inset-top))] border-b border-zinc-200 bg-white px-4 pb-[18px] pt-[max(0.75rem,env(safe-area-inset-top))] md:mx-0 md:mt-0 md:rounded-[20px] md:border md:pt-3.5">
          <div className="flex min-h-5 items-center justify-between gap-3 text-[12px] text-[#5f6368]">
            <p className="min-w-0 truncate font-semibold">{project?.name}</p>
            {daysToGoal !== null ? (
              <p className="shrink-0">
                {daysToGoal > 0
                  ? tx(`完成まで あと${daysToGoal}日`, `${daysToGoal} days to the goal`)
                  : daysToGoal === 0
                    ? tx("今日が完成予定日", "Goal day is today")
                    : tx(`完成予定日 ${goalDateLabel}`, `Goal date ${goalDateLabel}`)}
              </p>
            ) : null}
          </div>
          {sortedPhases.length > 0 ? (
            <MissionStepPath
              nodes={journey.nodes}
              activeId={stepPhaseId}
              currentId={journey.currentStepId}
              missions={{ done: stepDone.length, total: stepMissions.length }}
              hasMissions={hasMissions}
              showUnassigned={unlinkedCount > 0 || stepPhaseId === null}
              onSelect={goToStep}
            />
          ) : null}
          <StepSwitcher
            eyebrow={stepEyebrow()}
            title={stepLabel(stepPhaseId, sortedPhases, tx)}
            prev={stopAt(stopIndex - 1)}
            next={stopAt(stopIndex + 1)}
            current={
              currentNode && currentNode.phase.id !== stepPhaseId
                ? { id: currentNode.phase.id, number: currentNode.kind === "step" ? currentNode.number : null }
                : null
            }
            onSelect={goToStep}
          />
        </header>

        <div className="flex flex-col gap-5 pt-4">
          <section className="flex flex-col gap-5">
            <div className="-mb-3 -mt-1.5 flex items-center gap-3">
              <p className="min-w-0 flex-1 text-[12px] leading-relaxed text-[#5f6368]">
                {stepMark ? (
                  <>
                    <b className="mr-2 text-[#C76F00]">{tx("できたの目印", "How you’ll know")}</b>
                    {stepMark}
                  </>
                ) : null}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (genreExiting || taskExiting || memoExiting) return;
                  setMemoExiting(false);
                  setScreen({ kind: "memo", phaseId: stepPhaseId });
                }}
                className="-mr-2.5 inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold text-[#5f6368] transition hover:bg-[#f1f3f4] active:scale-95"
              >
                <StickyNote className="h-[18px] w-[18px]" aria-hidden strokeWidth={2} />
                {tx("メモ", "Memo")}
              </button>
            </div>

            <div className="flex flex-col gap-5">
              {doing.length > 0 ? (
                <section>
                  <h2 className="mb-2.5 text-[15px] font-extrabold text-[#202124]">
                    {tx("いまやってるミッション", "Doing now")}
                    <span className="ml-2 text-[13px] font-semibold tabular-nums text-[#5f6368]">{doing.length}</span>
                  </h2>
                  <DoingCarousel ids={doing.map((issue) => issue.id)}>{doing.map(renderCard)}</DoingCarousel>
                </section>
              ) : upNext ? (
                <section>
                  <h2 className="mb-2.5 text-[15px] font-extrabold text-[#202124]">{tx("次にやること", "Up next")}</h2>
                  <ul>{renderCard(upNext)}</ul>
                </section>
              ) : null}

              {stepMissions.length === 0 && !stepAchieved ? (
                <div className="rounded-[20px] border border-[#e8eaed] bg-white px-4 pb-5 pt-5 text-center">
                  <p className="text-[16px] font-extrabold text-[#202124]">
                    {stepNode
                      ? tx("そのために、何をする？", "What will get you there?")
                      : tx("まだミッションがありません", "No missions yet")}
                  </p>
                  <p className="mt-1 text-[12px] text-[#5f6368]">
                    {canEdit
                      ? tx("2日〜1週間でできるミッションに分けよう", "Break it into missions of 2 days to a week")
                      : tx("メンバーがミッションを追加すると、ここに出ます", "Missions appear here once members add them")}
                  </p>
                  {canEdit ? (
                    <>
                      <DuoButton
                        fullWidth
                        className="mt-4"
                        onClick={() => (stepNode ? flow.openPlan(stepNode.phase.id) : setQuickAddOpen(true))}
                      >
                        {stepNode ? tx("ミッションを決める", "Plan missions") : tx("ミッションを追加", "Add mission")}
                      </DuoButton>
                      {canGate && stepNode ? (
                        <button
                          type="button"
                          onClick={() => flow.openGate(stepNode.phase.id)}
                          className="mt-2.5 min-h-11 w-full text-[13px] font-semibold text-[#5f6368] active:opacity-60"
                        >
                          {tx("次のステップへ", "Go to the next step")}
                        </button>
                      ) : null}
                    </>
                  ) : null}
                </div>
              ) : null}

              {allCleared && canGate && stepNode ? (
                <div className="rounded-[20px] border border-[#e8eaed] bg-white px-4 pb-5 pt-4">
                  <p className="text-[12px] font-bold text-[#C76F00]">
                    {tx("ミッションは全部クリア！", "All missions clear!")}
                  </p>
                  <p className="mb-3 mt-0.5 text-[16px] font-extrabold leading-[1.45] text-[#202124]">
                    {tx("めざす状態に、なれたかな？", "Are you where you wanted to be?")}
                  </p>
                  <DuoButton fullWidth className="!px-3" onClick={() => flow.openGate(stepNode.phase.id)}>
                    {tx("次のステップへ", "Go to the next step")}
                  </DuoButton>
                </div>
              ) : null}

              {todo.length > 0 || (stepMissions.length > 0 && !stepAchieved) ? (
                <div>
                  <div className="flex min-h-11 items-center justify-between gap-2">
                    <h2 className="whitespace-nowrap text-[15px] font-extrabold text-[#202124]">
                      {tx("のこりのミッション", "Missions left")}
                      {todo.length > 0 ? (
                        <span className="ml-2 text-[13px] font-semibold tabular-nums text-[#5f6368] max-[359px]:ml-1">
                          {todo.length}
                        </span>
                      ) : null}
                    </h2>
                    {canEdit && !stepAchieved ? (
                      <button
                        type="button"
                        onClick={() => setQuickAddOpen(true)}
                        className={`${MISSION_BTN_WHITE} relative min-h-9 shrink-0 rounded-xl px-3 text-[13px] shadow-[0_3px_0_#e3e5e8] after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] enabled:active:translate-y-[3px]`}
                        aria-label={tx("ミッションを追加", "Add a mission")}
                      >
                        <Plus className="h-4 w-4" strokeWidth={3} aria-hidden />
                        {tx("追加", "Add")}
                      </button>
                    ) : null}
                  </div>
                  {todo.length > 0 ? <ul>{todo.map(renderRow)}</ul> : null}
                </div>
              ) : null}
            </div>

            <div className="-mt-1.5 flex flex-col">
              {hasTeammates || stepOthers.length > 0 ? (
                <OthersMissionsEntry missions={stepOthers} onOpen={openOthers} />
              ) : null}
              {allOpen.length > stepOpen.length ? (
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setAllStepsOpen(true);
                  }}
                  className="flex min-h-12 w-full items-center gap-2 text-left text-[13px] font-semibold text-[#5f6368] active:opacity-60"
                >
                  <span className="min-w-0 flex-1">
                    {tx("ほかのステップのミッションも見る", "See missions in other steps")}
                  </span>
                  {doingElsewhere > 0 ? (
                    <span className="shrink-0 font-bold text-[#C76F00]">
                      {tx(`${doingElsewhere}つ やってる`, `Doing ${doingElsewhere}`)}
                    </span>
                  ) : null}
                  <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#80868b]" strokeWidth={2} aria-hidden />
                </button>
              ) : null}
              {stepMissions.length > 0 && !allCleared && canGate && stepNode ? (
                <button
                  type="button"
                  onClick={() => flow.openGate(stepNode.phase.id)}
                  className="flex min-h-12 w-full items-center justify-between gap-2 border-t border-[#eceef0] text-left text-[14px] font-semibold text-[#202124] active:opacity-60"
                >
                  {tx("次のステップへ", "Go to the next step")}
                  <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#80868b]" strokeWidth={2} aria-hidden />
                </button>
              ) : null}
            </div>

            {stepDone.length > 0 ? (
              <div className={stepOpen.length > 0 || !stepAchieved ? "-mt-5 border-t border-[#eceef0]" : ""}>
                {stepAchieved ? (
                  <h2 className="text-[15px] font-extrabold text-[#202124]">
                    {tx("クリアしたミッション", "Cleared missions")}
                    <span className="ml-2 text-[13px] font-semibold tabular-nums text-[#5f6368]">{stepDone.length}</span>
                  </h2>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDoneOpen((open) => !open)}
                    aria-expanded={doneOpen}
                    className="flex min-h-12 w-full items-center justify-between gap-2 text-left text-[13px] font-medium text-[#5f6368]"
                  >
                    {tx(`クリアした ${stepDone.length}つ`, `${stepDone.length} cleared`)}
                    <ChevronDown
                      className={`h-[18px] w-[18px] text-[#80868b] transition-transform ${doneOpen ? "rotate-180" : ""}`}
                      strokeWidth={2}
                      aria-hidden
                    />
                  </button>
                )}
                {stepAchieved || doneOpen ? (
                  <ul>
                    {stepDone.map((issue) => (
                      <li key={issue.id} className="border-b border-[#eceef0] last:border-b-0">
                        <button
                          type="button"
                          onClick={() => openMission(issue)}
                          className="flex min-h-12 w-full items-center gap-3 py-2 text-left active:opacity-70"
                        >
                          <span className="inline-flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-[#FFE0A8] text-[#9A5B1F]">
                            <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                          </span>
                          <span className="line-clamp-2 text-[14.5px] font-semibold leading-snug text-[#5f6368]">
                            {issue.title}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}

            {stepAchieved && !journey.currentStepId && flow.canAdvance ? (
              <DuoButton fullWidth onClick={flow.openNextStep}>
                {tx("次のステップを決める", "Decide the next step")}
              </DuoButton>
            ) : null}
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-[12px] font-bold text-[#5f6368]">{tx("ジャンル別に見る", "Browse by genre")}</h2>
            <div className="flex flex-wrap gap-1.5">
              {stepGenres.map((genre) => {
                const meta = resolveGenreMeta(genre, customGenres);
                const openCount = openCountFor(stepPhaseId, genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => openGenre(genre)}
                    className={`${MISSION_CHIP} ${MISSION_CHIP_OFF}`}
                  >
                    <MissionGenreTile meta={meta} size="md" />
                    {locale === "en" ? meta.en : meta.ja}
                    {openCount > 0 ? <span className="tabular-nums text-[#80868b]">{openCount}</span> : null}
                  </button>
                );
              })}
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    if (customGenres.length >= MAX_CUSTOM_TASK_GENRES) {
                      setError(
                        tx(
                          `ジャンルは最大${MAX_CUSTOM_TASK_GENRES}個までです`,
                          `You can add up to ${MAX_CUSTOM_TASK_GENRES} genres`,
                        ),
                      );
                      return;
                    }
                    setAddingGenre(true);
                  }}
                  className={`${MISSION_CHIP} font-medium text-[#5f6368] shadow-[inset_0_0_0_1px_#d5d8dc]`}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
                  {tx("ジャンル", "Genre")}
                </button>
              ) : null}
            </div>
          </section>

          {sortedPhases.length === 0 && stepPhaseId === null ? (
            <p className="rounded-2xl border border-dashed border-zinc-200 bg-white px-4 py-6 text-center text-sm text-[#5f6368]">
              {tx(
                "ロードマップのステップがまだありません。概要のロードマップからステップを作ると、ここが道になります。",
                "No roadmap steps yet. Create steps from the overview roadmap to organize missions here.",
              )}
            </p>
          ) : null}
          {error && screen.kind === "step" ? <p className="text-sm font-bold text-[#d93025]">{error}</p> : null}

          {featureFilter ? (
            <button
              type="button"
              className="min-h-12 text-left text-[12px] text-[#5f6368]"
              onClick={() => router.replace(`/projects/${projectId}/issues`)}
            >
              {tx(
                `「${featureNameOf(features, featureFilter) || "機能"}」の課題だけ表示しています。絞り込みを外す`,
                `Showing issues for ${featureNameOf(features, featureFilter) || "this feature"}. Clear filter`,
              )}
            </button>
          ) : null}

          {(() => {
            const paused = issues.filter((issue) => issue.status === "paused");
            if (paused.length === 0) return null;
            return (
              <section>
                <button
                  type="button"
                  className="flex min-h-12 w-full items-center justify-between text-left text-[13px] font-medium text-[#5f6368]"
                  aria-expanded={oldRouteOpen}
                  onClick={() => setOldRouteOpen((open) => !open)}
                >
                  <span>
                    {tx("旧路線", "Previous route")}
                    <span className="ml-2 tabular-nums">{paused.length}</span>
                  </span>
                  <ChevronDown className={`h-[18px] w-[18px] transition-transform ${oldRouteOpen ? "rotate-180" : ""}`} aria-hidden />
                </button>
                {oldRouteOpen ? (
                  <ul>
                    {paused.map((issue) => (
                      <li key={issue.id} className="flex min-h-12 items-center gap-2 border-b border-[#eceef0] py-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-semibold text-[#202124]">{issue.title}</p>
                          <p className="text-[12px] text-[#5f6368]">
                            {featureNameOf(features, issue.featureId) || tx("全体", "Whole project")}
                            {issue.pausedAt
                              ? ` · ${new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric" }).format(new Date(issue.pausedAt))}`
                              : ""}
                          </p>
                        </div>
                        {canEdit ? (
                          <button
                            type="button"
                            className="min-h-12 shrink-0 px-3 text-[13px] font-semibold text-[#C76F00]"
                            onClick={() => {
                              const feature = features.find((item) => item.id === issue.featureId);
                              if (feature?.status === "dropped") {
                                setRestoreAsk(issue);
                                return;
                              }
                              void restorePausedIssue(issue.id, false).catch((err: unknown) => {
                                setError(err instanceof Error ? err.message : tx("戻せませんでした", "Couldn’t restore"));
                              });
                            }}
                          >
                            {tx("戻す", "Restore")}
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            );
          })()}
        </div>

        {addingGenre && canEdit ? (
          <GenreCreateWizard
            projectId={projectId}
            phaseId={stepPhaseId}
            existingCount={customGenres.length}
            existingLabels={customGenres
              .filter((g) => (g.phaseId ?? null) === stepPhaseId || !g.phaseId)
              .map((g) => g.labelJa)}
            onClose={() => setAddingGenre(false)}
            onComplete={async (next) => {
              await saveCoachingContext({ customTaskGenres: [...customGenres, next] });
              setScreen({ kind: "genre", phaseId: stepPhaseId, genre: next.id });
            }}
          />
        ) : null}
      </div>

      {quickAddOpen && canEdit ? (
        <MissionQuickAddSheet
          genres={stepGenres}
          customGenres={customGenres}
          members={project?.members ?? []}
          features={features}
          uid={uid}
          aiContext={flow.ideaContext(stepPhaseId)}
          onClose={() => setQuickAddOpen(false)}
          onCreate={async (payload) => {
            await createIssue({
              title: payload.title,
              status: "todo",
              priority: "medium",
              assigneeIds: payload.assigneeIds,
              genre: payload.genre,
              phaseId: stepPhaseId,
              featureId: payload.featureId,
              dueDate: payload.dueDate,
              size: payload.size,
              noDueDate: !payload.dueDate,
            });
          }}
          onSplit={(title) => {
            setQuickAddOpen(false);
            flow.openPlan(stepPhaseId, { splitTitle: title });
          }}
          onOpenDetailed={(genre) => {
            setQuickAddOpen(false);
            setGenreExiting(false);
            setScreen({ kind: "genre", phaseId: stepPhaseId, genre });
            setCreating(true);
          }}
        />
      ) : null}

      {confirmMission ? (
        <div className="fixed inset-0 z-[400] flex items-center justify-center bg-zinc-900/40 p-5">
          <div
            role="alertdialog"
            aria-modal
            aria-labelledby="mission-confirm-title"
            className="w-full max-w-sm rounded-[24px] bg-white px-5 pb-5 pt-7 text-center shadow-[0_20px_40px_-12px_rgba(0,0,0,0.3)]"
          >
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FF9600] text-white ring-8 ring-[#FFF3E0]">
              <Check className="h-7 w-7" strokeWidth={3} aria-hidden />
            </span>
            <h2 id="mission-confirm-title" className="mt-5 text-[18px] font-black text-[#202124]">
              {tx("このミッションをクリアにする？", "Mark this mission clear?")}
            </h2>
            <p className="mt-1 line-clamp-2 text-[14px] font-medium text-[#202124]">「{confirmMission.title}」</p>
            <p className="mt-2 text-[12px] text-[#5f6368]">
              {tx("クリアにすると提出済みになり、あとから戻せません。", "It will be submitted and can’t be undone.")}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <DuoButton fullWidth onClick={() => void confirmCompleteMission()}>
                {tx("クリアにする", "Mark clear")}
              </DuoButton>
              <button
                type="button"
                onClick={() => setConfirmMission(null)}
                className="mt-1 min-h-11 w-full text-[14px] font-semibold text-[#5f6368] active:opacity-60"
              >
                {tx("やめる", "Cancel")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {celebration ? (
        <MissionCelebration
          missionTitle={celebration.title}
          step={
            celebrationNode ? { title: celebrationNode.phase.title, mark: badgeOf(celebrationNode) } : null
          }
          done={celebrationDone}
          total={celebrationMissions.length}
          streakDays={missionStreakDays(issues)}
          hasNext={allOpen.some((issue) => !ownerOf(issue))}
          onCheckStep={
            canEdit && celebrationNode && celebrationCleared && !isPhaseCompleted(celebrationNode.phase.status)
              ? () => {
                  setCelebration(null);
                  goToStep(celebrationNode.phase.id);
                  flow.openGate(celebrationNode.phase.id);
                }
              : undefined
          }
          onClose={() => setCelebration(null)}
          onNext={() => {
            setCelebration(null);
            if (screen.kind === "task") setScreen({ kind: "step", phaseId: stepPhaseId });
          }}
        />
      ) : null}

      {dueEditIssue ? (
        <MissionDueSheet
          key={dueEditIssue.id}
          title={dueEditIssue.title}
          dueKey={isoToDateInput(dueEditIssue.dueDate)}
          onClose={() => setDueEditId(null)}
          onSave={async (dueKey) => {
            await updateIssue(dueEditIssue.id, { dueDate: dueKey ? dateInputToIso(dueKey) : null });
            setStartedId(null);
            setDueEditId(null);
          }}
          onPutBack={() => putBackMission(dueEditIssue)}
        />
      ) : null}

      {othersOpen && screen.kind === "step" ? (
        <OthersMissionsSheet
          missions={allStepsOpen ? allOthers : stepOthers}
          scopeLabel={allStepsOpen ? tx("ぜんぶのステップ", "All steps") : nodeName(stepNode)}
          stepOf={(issue) => (allStepsOpen ? nodeName(nodeOf(phaseKeyOf(issue))) : "")}
          busy={startingId !== null}
          error={error}
          onOpen={openMission}
          onStart={canEdit ? (issue) => void startMission(issue) : undefined}
          onClose={() => setOthersOpen(false)}
        />
      ) : null}

      {allStepsOpen ? (
        <IssuesSlidePanel exiting={allStepsExiting} zClass="z-[190]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={closeAllSteps}
              className="-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-zinc-100"
              aria-label={tx("戻る", "Back")}
            >
              <ArrowLeft className="h-5 w-5" aria-hidden />
            </button>
            <div className="min-w-0">
              <h2 className="text-[19px] font-black leading-snug text-[#202124]">
                {tx("のこりのミッション", "Missions left")}
              </h2>
              <p className="text-[12px] text-[#5f6368]">{tx("ぜんぶのステップ", "All steps")}</p>
            </div>
          </div>
          {allStepGroups.map((group) => (
            <section key={group.key} className="mt-4">
              <h3 className="truncate text-[12px] font-bold text-[#C76F00]">{group.label}</h3>
              <ul>{group.rows.map(renderRow)}</ul>
            </section>
          ))}
          {allStepGroups.length === 0 ? (
            <p className="py-6 text-[13px] text-[#5f6368]">
              {tx("自分ができるミッションは、もうないよ", "No missions left for you")}
            </p>
          ) : null}
          {hasTeammates || allOthers.length > 0 ? (
            <div className="mt-4">
              <OthersMissionsEntry missions={allOthers} onOpen={openOthers} />
            </div>
          ) : null}
          {error ? <p className="pt-3 text-sm font-bold text-[#d93025]">{error}</p> : null}
        </IssuesSlidePanel>
      ) : null}

      {startedIssue && screen.kind === "step" && !dueEditIssue ? (
        <div
          role="status"
          className="fixed inset-x-4 bottom-[calc(var(--bottom-nav-clearance)+0.75rem)] z-[195] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-[#202124] py-1 pl-4 pr-2 text-[13.5px] font-semibold text-white shadow-[0_8px_24px_-8px_rgba(0,0,0,0.4)]"
        >
          <span>
            {startedIssue.dueDate
              ? tx(`はじめた！ ${startedDueLabel}まで`, `Started! Due ${startedDueLabel}`)
              : tx("はじめた！", "Started!")}
          </span>
          <button
            type="button"
            onClick={() => setDueEditId(startedIssue.id)}
            className="min-h-11 shrink-0 px-2 font-bold text-[#FFC266] active:opacity-60"
          >
            {startedIssue.dueDate ? tx("日にちを変える", "Change date") : tx("日にちを決める", "Set a date")}
          </button>
        </div>
      ) : null}

      {flow.element}

      {showGenrePanel && activeGenre && genreMeta && GenreIcon ? (
        <IssuesSlidePanel
          key={`genre-${screen.phaseId ?? "none"}-${activeGenre}`}
          exiting={genreExiting}
          animateEnter={!genreUnderlay}
          zClass="z-[200]"
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (genreExiting || taskExiting || memoExiting) return;
                  scheduleExit("genre", { kind: "step", phaseId: screen.phaseId });
                }}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-zinc-100"
                aria-label={tx("戻る", "Back")}
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl text-white ${genreMeta.iconBg}`}>
                <GenreIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-zinc-500">
                  {stepLabel(screen.phaseId, sortedPhases, tx)}
                </p>
                <h1 className="truncate text-lg font-bold text-zinc-950">
                  {locale === "en" ? genreMeta.en : genreMeta.ja}
                </h1>
                <p className="text-xs text-zinc-500">
                  {tx(`${genreDoneCount}/${genreRows.length}件完了`, `${genreDoneCount}/${genreRows.length} done`)}
                </p>
              </div>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setCreating(true);
                  }}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#FF9600] text-white transition active:scale-95 active:brightness-90"
                  aria-label={tx("ミッションを追加", "Add mission")}
                >
                  <Plus className="h-5 w-5" aria-hidden strokeWidth={2.5} />
                </button>
              ) : null}
              {canDeleteActiveGenre ? (
                <div className="relative shrink-0">
                  <button
                    type="button"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-700 shadow-sm hover:bg-zinc-50"
                    aria-label={tx("ジャンルの操作", "Genre options")}
                    aria-expanded={genreMenuOpen}
                    onClick={() => setGenreMenuOpen((open) => !open)}
                  >
                    <MoreVertical className="h-5 w-5" aria-hidden />
                  </button>
                  {genreMenuOpen ? (
                    <>
                      <button
                        type="button"
                        className="fixed inset-0 z-40"
                        aria-label={tx("閉じる", "Close")}
                        onClick={() => setGenreMenuOpen(false)}
                      />
                      <div className="absolute right-0 top-[calc(100%+6px)] z-50 min-w-[140px] overflow-hidden rounded-xl border border-zinc-200 bg-white py-1 shadow-lg">
                        <button
                          type="button"
                          className="block w-full px-4 py-2.5 text-left text-[14px] font-bold text-[#d93025] hover:bg-[#fce8e6]"
                          onClick={() => {
                            setGenreMenuOpen(false);
                            setConfirmDeleteGenre(true);
                          }}
                        >
                          {tx("削除する", "Delete")}
                        </button>
                      </div>
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>

            {creating ? (
              <IssueCreateWizard
                projectId={projectId}
                phaseId={screen.phaseId}
                genre={activeGenre}
                members={project?.members ?? []}
                features={features}
                uid={uid}
                onClose={() => setCreating(false)}
                onComplete={async (payload) => {
                  if (payload.beginAt && payload.dueDate && payload.beginAt > payload.dueDate) {
                    throw new Error(tx("やり始める日は期限より前にしてください", "Start before the deadline"));
                  }
                  await createIssue({
                    title: payload.title,
                    description: payload.description,
                    status: "todo",
                    priority: "medium",
                    assigneeIds: payload.assigneeIds,
                    genre: activeGenre,
                    phaseId: screen.phaseId,
                    featureId: payload.featureId,
                    beginAt: payload.beginAt,
                    dueDate: payload.dueDate,
                    workFiles: payload.workFiles,
                  });
                }}
              />
            ) : null}

            {genreRows.length > 0 ? (
              <ul className="rounded-2xl border border-[#f1f3f4] bg-white px-3.5">
                {genreRows.map((issue) => {
                  const submitted = isIssueSubmitted(issue);
                  return (
                    <li key={issue.id} className="border-b border-[#f1f3f4] last:border-b-0">
                      <button
                        type="button"
                        onClick={() => {
                          setTaskExiting(false);
                          setScreen({
                            kind: "task",
                            phaseId: screen.phaseId,
                            genre: activeGenre,
                            issueId: issue.id,
                          });
                        }}
                        className="flex min-h-11 w-full items-center gap-3 py-3 text-left transition active:opacity-70"
                      >
                        <MissionRing done={submitted} />
                        <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                          <span className="flex min-w-0 items-center gap-1.5">
                            {issue.pinnedAt ? (
                              <Pin
                                className="h-3.5 w-3.5 shrink-0 fill-[#FF9600] text-[#FF9600]"
                                aria-hidden
                                strokeWidth={2.25}
                              />
                            ) : null}
                            <span
                              className={`line-clamp-2 text-[15px] font-medium leading-snug ${
                                submitted ? "text-[#5f6368]" : "text-[#202124]"
                              }`}
                            >
                              {issue.title}
                            </span>
                          </span>
                          <span className="truncate text-[12px] text-[#5f6368]">
                            {[
                              assigneeNames(issue, names).join("、") || tx("担当未設定", "No assignee"),
                              issue.dueDate
                                ? tx(`期限 ${isoToDateInput(issue.dueDate)}`, `Due ${isoToDateInput(issue.dueDate)}`)
                                : "",
                              submitted ? tx("提出済み", "Submitted") : tx("未提出", "Not submitted"),
                              featureNameOf(features, issue.featureId),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#b0b5ba]" aria-hidden strokeWidth={2} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {genreRows.length === 0 ? (
              <p className="text-center text-sm text-[#5f6368]">{tx("まだミッションはありません", "No missions yet")}</p>
            ) : null}
            {error && screen.kind === "genre" ? <p className="text-sm text-rose-600">{error}</p> : null}
          </div>

          {confirmDeleteGenre ? (
            <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
              <div
                role="dialog"
                aria-modal
                aria-labelledby="genre-delete-title"
                className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
              >
                <h3 id="genre-delete-title" className="text-base font-semibold text-[#202124]">
                  {tx("ジャンルを削除しますか？", "Delete this genre?")}
                </h3>
                <p className="mt-2 text-sm text-[#5f6368]">
                  {tx(
                    `「${genreMeta.ja}」を削除します。この操作は取り消せません。`,
                    `“${genreMeta.en}” will be deleted. This can’t be undone.`,
                  )}
                </p>
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    className="rounded-lg px-4 py-2 text-sm font-medium text-[#5f6368] hover:bg-[#f1f3f4]"
                    onClick={() => setConfirmDeleteGenre(false)}
                  >
                    {tx("キャンセル", "Cancel")}
                  </button>
                  <button
                    type="button"
                    className="rounded-lg bg-[#d93025] px-4 py-2 text-sm font-semibold text-white hover:bg-[#c5221f]"
                    onClick={() => {
                      const targetId = activeGenre;
                      setConfirmDeleteGenre(false);
                      void (async () => {
                        try {
                          setError("");
                          await saveCoachingContext({
                            customTaskGenres: customGenres.filter((g) => g.id !== targetId),
                          });
                          scheduleExit("genre", { kind: "step", phaseId: screen.phaseId });
                        } catch (err) {
                          setError(
                            err instanceof Error ? err.message : tx("削除に失敗しました", "Failed to delete"),
                          );
                        }
                      })();
                    }}
                  >
                    {tx("削除する", "Delete")}
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </IssuesSlidePanel>
      ) : null}

      {showMemoPanel && memoIssue ? (
        <IssuesSlidePanel
          key="memo-project"
          exiting={memoExiting}
          animateEnter
          zClass="z-[210]"
        >
          <IssueTaskFilesPanel
            variant="memo"
            issue={memoIssue}
            members={project?.members ?? []}
            stepLabel={project?.name ?? ""}
            genreLabel=""
            uid={uid}
            canEdit={canEdit}
            onBack={() => {
              if (memoExiting) return;
              scheduleExit("memo", { kind: "step", phaseId: screen.phaseId });
            }}
            onSaveWork={async (patch) => {
              const nextFiles = (patch.workFiles ?? memoIssue.workFiles).map((file) => ({
                ...file,
                required: undefined,
                completedAt: undefined,
              }));
              const nextMemos = upsertProjectMemoFiles(coachingContext.genreMemos, nextFiles);
              await saveCoachingContext({ genreMemos: nextMemos });
            }}
            shouldDeleteStoredFile={(file) =>
              !storedFileStillUsed(file, { memoFileId: file.id })
            }
            registerBackHandler={registerBackHandler}
          />
        </IssuesSlidePanel>
      ) : null}

      {showTaskPanel && activeIssue && activeGenre && genreMeta ? (
        <IssuesSlidePanel
          key={`task-${activeIssue.id}`}
          exiting={taskExiting}
          animateEnter
          zClass="z-[210]"
        >
          <IssueTaskFilesPanel
            issue={activeIssue}
            members={project?.members ?? []}
            stepLabel={stepLabel(screen.phaseId, sortedPhases, tx)}
            genreLabel={locale === "en" ? genreMeta.en : genreMeta.ja}
            featureLabel={featureNameOf(features, activeIssue.featureId)}
            features={features}
            onSaveFeature={canEdit ? (featureId) => updateIssue(activeIssue.id, { featureId }) : undefined}
            uid={uid}
            canEdit={canEdit}
            onBack={() => {
              if (taskExiting) return;
              scheduleExit(
                "task",
                taskFromStep
                  ? { kind: "step", phaseId: stepPhaseId }
                  : { kind: "genre", phaseId: screen.phaseId, genre: activeGenre },
              );
            }}
            onSaveWork={async (patch) => {
              const wasSubmitted = isIssueSubmitted(activeIssue);
              await saveIssueWork(activeIssue.id, patch);
              if (!wasSubmitted && patch.submittedAt) {
                setOthersOpen(false);
                setCelebration({ title: activeIssue.title, phaseId: phaseKeyOf(activeIssue) });
              }
            }}
            onSaveDueDate={
              canEdit
                ? async (dueKey) => {
                    await updateIssue(activeIssue.id, { dueDate: dueKey ? dateInputToIso(dueKey) : null });
                  }
                : undefined
            }
            onDelete={async () => {
              await deleteIssue(activeIssue.id);
              setScreen(
                taskFromStep
                  ? { kind: "step", phaseId: stepPhaseId }
                  : { kind: "genre", phaseId: screen.phaseId, genre: activeGenre },
              );
              setTaskExiting(false);
            }}
            onSaveFilesToMemo={
              canEdit
                ? (files) => saveMissionFilesToMemo(files)
                : undefined
            }
            shouldDeleteStoredFile={(file) =>
              !storedFileStillUsed(file, { issueId: activeIssue.id })
            }
            registerBackHandler={registerBackHandler}
          />
        </IssuesSlidePanel>
      ) : null}

      {restoreAsk ? (
        <div className="fixed inset-0 z-[420] flex items-center justify-center bg-black/40 p-4">
          <div role="dialog" aria-modal className="w-full max-w-sm rounded-2xl bg-white px-5 py-6 text-center shadow-xl">
            <h3 className="text-base font-semibold text-[#202124]">{tx("機能も作る予定に戻す", "Also restore the feature")}</h3>
            <p className="mt-2 text-sm text-[#5f6368]">
              {tx("この課題の機能はやめた状態です。機能も作る予定に戻しますか？", "This issue’s feature was dropped. Restore the feature to planned as well?")}
            </p>
            <div className="mx-auto mt-6 flex w-full max-w-[240px] flex-col gap-3">
              <button
                type="button"
                className="min-h-12 rounded-xl bg-[#202124] px-4 py-3 text-sm font-semibold text-white"
                onClick={() => {
                  const issue = restoreAsk;
                  setRestoreAsk(null);
                  void restorePausedIssue(issue.id, true).catch((err: unknown) => {
                    setError(err instanceof Error ? err.message : tx("戻せませんでした", "Couldn’t restore"));
                  });
                }}
              >
                {tx("機能も戻す", "Restore feature too")}
              </button>
              <button
                type="button"
                className="min-h-12 rounded-xl px-4 py-3 text-sm font-medium text-[#5f6368]"
                onClick={() => {
                  const issue = restoreAsk;
                  setRestoreAsk(null);
                  void restorePausedIssue(issue.id, false).catch((err: unknown) => {
                    setError(err instanceof Error ? err.message : tx("戻せませんでした", "Couldn’t restore"));
                  });
                }}
              >
                {tx("課題だけ戻す", "Restore the issue only")}
              </button>
              <button type="button" className="min-h-12 rounded-xl px-4 py-3 text-sm font-medium text-[#5f6368]" onClick={() => setRestoreAsk(null)}>
                {tx("キャンセル", "Cancel")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
