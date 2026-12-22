"use client";

import { WorkspacePageSkeleton } from "@/components/ui/Skeleton";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, ChevronDown, ChevronRight, MoreVertical, Pin, Plus, StickyNote } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionCelebration } from "@/components/projects/workspace/missions/MissionCelebration";
import { MissionGenreTile } from "@/components/projects/workspace/missions/MissionGenreTile";
import { MissionProgressBar } from "@/components/projects/workspace/missions/MissionProgressBar";
import { MissionQuickAddSheet } from "@/components/projects/workspace/missions/MissionQuickAddSheet";
import { MissionStepPath } from "@/components/projects/workspace/missions/MissionStepPath";
import {
  MISSION_BTN_WHITE,
  MISSION_CHIP,
  MISSION_CHIP_OFF,
} from "@/components/projects/workspace/missions/missionStyles";
import { useFullscreenCoverStyle } from "@/hooks/useFullscreenCoverStyle";
import { repairIosLayoutViewport } from "@/lib/ios/repairIosLayoutViewport";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { GenreCreateWizard } from "@/components/projects/workspace/GenreCreateWizard";
import { IssueCreateWizard } from "@/components/projects/workspace/IssueCreateWizard";
import { IssueTaskFilesPanel } from "@/components/projects/workspace/IssueTaskFilesPanel";
import { assigneeNames, isIssueAssignedTo, issueAssigneeIds } from "@/lib/workspace/issueAssignees";
import { requiredFilesReady } from "@/lib/workspace/issueWorkFiles";
import { dueLabel, hasMissionStartArrived, missionStreakDays, pickNextMission, projectGoalDateKey } from "@/lib/workspace/missionHelpers";
import { isPhaseCompleted } from "@/lib/roadmap/nearHorizon";
import { diffCalendarDaysFromTodayJapan } from "@/lib/projects/teamActivityStreak";
import { resolveUserSituation } from "@/lib/projects/coachingContext";
import { shouldResumeGenreCreate } from "@/lib/workspace/genreCreateDraft";
import { readIssueCreateDraft, readIssueCreateOpen } from "@/lib/workspace/issueCreateDraft";
import {
  getStepMemoFiles,
  upsertStepMemoFiles,
} from "@/lib/workspace/genreMemos";
import { isoToDateInput, isIssueSubmitted, isTaskGenre, type TaskGenre } from "@/lib/workspace/issueWork";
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
  resolveCurrentPhaseId,
  type RememberedIssueScreen,
} from "@/lib/workspace/issueStepMemory";
import type { Issue, Phase } from "@/lib/workspace/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** null = ステップ未設定の課題用バケット */
type PhaseKey = string | null;

type Screen =
  | { kind: "step"; phaseId: PhaseKey }
  | { kind: "genre"; phaseId: PhaseKey; genre: TaskGenre }
  | { kind: "memo"; phaseId: PhaseKey }
  /** fromStep: ステップ画面の一覧から開いた（戻るとステップ画面へ。ジャンル画面を下に敷かない） */
  | { kind: "task"; phaseId: PhaseKey; genre: TaskGenre; issueId: string; fromStep?: boolean };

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

/** 一覧のクリア用の丸（未クリアは小さな立体、クリア済みはオレンジで塗る） */
const RING_OPEN =
  "h-[26px] w-[26px] shrink-0 rounded-full border-2 border-[#d5d8dc] bg-white shadow-[0_2px_0_#d5d8dc]";
function MissionRing({ done }: { done: boolean }) {
  return done ? (
    <span className="inline-flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-[#FF9600] text-white">
      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
    </span>
  ) : (
    <span className={RING_OPEN} />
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
    saveIssueWork,
    deleteIssue,
    coachingContext,
    saveCoachingContext,
    registerBackHandler,
  } = useProjectWorkspace();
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
  const [celebration, setCelebration] = useState<{ title: string } | null>(null);
  /** チェックを押したあと「本当にクリアにする？」を確認中のミッション */
  const [confirmMission, setConfirmMission] = useState<Issue | null>(null);
  const entryHandled = useRef(false);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (exitTimer.current) clearTimeout(exitTimer.current);
    };
  }, []);

  // ジャンル一覧・メモ・課題詳細では下タブを隠す
  const issuesDrillActive = useRef(false);
  useEffect(() => {
    const drill = screen?.kind === "genre" || screen?.kind === "memo" || screen?.kind === "task";
    document.documentElement.classList.toggle("moni-issues-drill", Boolean(drill));
    const wasDrill = issuesDrillActive.current;
    issuesDrillActive.current = drill;
    // Only repair when leaving the fixed slide stack entirely (not genre→task).
    if (wasDrill && !drill) repairIosLayoutViewport();
    return () => document.documentElement.classList.remove("moni-issues-drill");
  }, [screen?.kind]);

  useEffect(() => {
    return () => {
      if (issuesDrillActive.current) repairIosLayoutViewport();
    };
  }, []);


  const sortedPhases = useMemo(
    () => [...phases].sort((a, b) => a.order - b.order),
    [phases],
  );

  const customGenres = useMemo(
    () => coachingContext.customTaskGenres ?? [],
    [coachingContext.customTaskGenres],
  );

  const openIssues = useMemo(
    () => issues.filter((issue) => issue.status !== "cancelled"),
    [issues],
  );

  const unlinkedCount = useMemo(
    () => openIssues.filter((issue) => !issue.phaseId).length,
    [openIssues],
  );

  function focusCurrentStep(): Screen {
    return { kind: "step", phaseId: resolveCurrentPhaseId(sortedPhases) };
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
    const workFiles = getStepMemoFiles(coachingContext.genreMemos, screen.phaseId).map((file) => ({
      ...file,
      required: undefined,
      completedAt: undefined,
    }));
    return {
      id: `step-memo:${screen.phaseId ?? "none"}`,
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
      if (phaseKeyOf(issue) !== phaseId) return false;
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

  const stepPhaseId = screen.phaseId;
  function goToStep(nextId: PhaseKey) {
    setAddingGenre(false);
    setCreating(false);
    setMemoExiting(false);
    setError("");
    setScreen({ kind: "step", phaseId: nextId });
  }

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

  const stepMissions = issuesFor(stepPhaseId);
  const stepOpen = stepMissions.filter((issue) => !isIssueSubmitted(issue));
  const stepDone = stepMissions.filter((issue) => isIssueSubmitted(issue));
  const nextMission = pickNextMission(stepOpen, uid);
  const otherOpen = stepOpen.filter((issue) => issue.id !== nextMission?.id);

  const targetKey = projectGoalDateKey(project);
  const daysToGoal = diffCalendarDaysFromTodayJapan(targetKey);
  const goalDateLabel = targetKey ? `${Number(targetKey.slice(5, 7))}/${Number(targetKey.slice(8, 10))}` : "";

  // プロジェクト全体の進み（概要などと同じ「完了 ÷ 全ミッション」）
  const projectDone = openIssues.filter((issue) => issue.status === "done").length;
  const pctOf = (count: number) => (openIssues.length > 0 ? Math.round((count / openIssues.length) * 100) : 0);

  function openMission(issue: Issue) {
    setTaskExiting(false);
    setScreen({ kind: "task", phaseId: phaseKeyOf(issue), genre: issue.genre, issueId: issue.id, fromStep: true });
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
      setCelebration({ title: issue.title });
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("クリアにできませんでした", "Couldn’t mark it clear"));
    } finally {
      setCompletingId(null);
    }
  }

  function missionWho(issue: Issue): string {
    const others = issueAssigneeIds(issue)
      .filter((id) => id !== uid)
      .map((id) => names[id])
      .filter(Boolean);
    return [...(isIssueAssignedTo(issue, uid) ? [tx("あなた", "You")] : []), ...others].join("・");
  }

  /** 一覧の行（線だけの静かな行＋クリア用の丸） */
  function renderMissionRow(issue: Issue) {
    const submitted = isIssueSubmitted(issue);
    const meta = resolveGenreMeta(issue.genre, customGenres);
    const due = submitted ? null : dueLabel(issue.dueDate, tx);
    return (
      <li key={issue.id} className="flex items-center gap-1 border-b border-[#eceef0] last:border-b-0">
        {canEdit && !submitted ? (
          <button
            type="button"
            disabled={completingId === issue.id}
            onClick={() => void completeMission(issue)}
            className="group -ml-[9px] inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
            aria-label={tx(`「${issue.title}」をクリアにする`, `Mark “${issue.title}” clear`)}
          >
            <span
              className={`${RING_OPEN} transition-[transform,box-shadow,border-color] duration-75 group-hover:border-[#FF9600] group-active:translate-y-[2px] group-active:shadow-none`}
            />
          </button>
        ) : (
          <span className="-ml-[9px] inline-flex h-11 w-11 shrink-0 items-center justify-center" aria-hidden>
            <MissionRing done={submitted} />
          </span>
        )}
        <button
          type="button"
          onClick={() => openMission(issue)}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 py-2.5 text-left transition active:opacity-70"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
            <span className="flex min-w-0 items-center gap-1.5">
              {issue.pinnedAt ? (
                <Pin className="h-3.5 w-3.5 shrink-0 fill-[#FF9600] text-[#FF9600]" aria-hidden strokeWidth={2.25} />
              ) : null}
              <span
                className={`line-clamp-2 text-[14.5px] font-semibold leading-snug ${
                  submitted ? "text-[#5f6368]" : "text-[#202124]"
                }`}
              >
                {issue.title}
              </span>
            </span>
            <span className="flex min-w-0 items-center gap-[5px] text-[12px] text-[#5f6368]">
              <MissionGenreTile meta={meta} size="sm" />
              <span className="truncate">
                {[locale === "en" ? meta.en : meta.ja, missionWho(issue)].filter(Boolean).join(" · ")}
              </span>
            </span>
          </span>
          {due ? (
            <span
              className={`shrink-0 whitespace-nowrap text-[12px] ${due.urgent ? "font-bold text-[#d93025]" : "text-[#5f6368]"}`}
            >
              {due.text}
            </span>
          ) : null}
        </button>
      </li>
    );
  }

  function openGenre(genre: TaskGenre) {
    setGenreMenuOpen(false);
    setConfirmDeleteGenre(false);
    setGenreExiting(false);
    setScreen({ kind: "genre", phaseId: stepPhaseId, genre });
  }

  const nextGenreMeta = nextMission ? resolveGenreMeta(nextMission.genre, customGenres) : null;
  const nextDue = nextMission ? dueLabel(nextMission.dueDate, tx) : null;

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
              steps={sortedPhases.map((phase) => ({
                id: phase.id,
                title: phase.title,
                completed: isPhaseCompleted(phase.status),
              }))}
              activeId={stepPhaseId}
              currentId={resolveCurrentPhaseId(sortedPhases)}
              showUnassigned={unlinkedCount > 0 || stepPhaseId === null}
              onSelect={goToStep}
            />
          ) : null}
          <div className="mt-1.5 flex items-center gap-2">
            <h1 className="line-clamp-2 min-w-0 flex-1 text-[24px] font-black leading-[1.25] text-[#202124]">
              {stepLabel(stepPhaseId, sortedPhases, tx)}
            </h1>
            <button
              type="button"
              onClick={() => {
                if (genreExiting || taskExiting || memoExiting) return;
                setMemoExiting(false);
                setScreen({ kind: "memo", phaseId: stepPhaseId });
              }}
              className="-mr-2.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#5f6368] transition hover:bg-[#f1f3f4] active:scale-95"
              aria-label={tx("メモ", "Memo")}
            >
              <StickyNote className="h-5 w-5" aria-hidden strokeWidth={2} />
            </button>
          </div>
          {stepMissions.length > 0 ? (
            <MissionProgressBar done={stepDone.length} total={stepMissions.length} className="mt-2" />
          ) : null}
        </header>

        <div className="flex flex-col gap-5 pt-4">
          {nextMission && nextGenreMeta ? (
            <section className="rounded-[20px] border border-[#e8eaed] bg-white px-3.5 pb-[18px] pt-3.5">
              <p className="text-[12px] font-bold text-[#C76F00]">{tx("次にやること", "Up next")}</p>
              <div className="mb-3.5 mt-2.5 flex items-center gap-3">
                <MissionGenreTile meta={nextGenreMeta} size="lg" />
                <div className="min-w-0">
                  <h2 className="line-clamp-2 text-[17px] font-extrabold leading-[1.35] text-[#202124]">
                    {nextMission.title}
                  </h2>
                  <p className="mt-[3px] text-[12px] text-[#5f6368]">
                    {[locale === "en" ? nextGenreMeta.en : nextGenreMeta.ja, missionWho(nextMission)]
                      .filter(Boolean)
                      .join(" · ")}
                    {nextDue ? (
                      <>
                        {" · "}
                        <span className={nextDue.urgent ? "font-bold text-[#d93025]" : undefined}>{nextDue.text}</span>
                      </>
                    ) : null}
                  </p>
                </div>
              </div>
              <div className="flex gap-2.5">
                <DuoButton className="min-w-0 flex-1" onClick={() => openMission(nextMission)}>
                  {tx("はじめる", "Start")}
                </DuoButton>
                {canEdit ? (
                  <button
                    type="button"
                    disabled={completingId === nextMission.id}
                    onClick={() => void completeMission(nextMission)}
                    className={`${MISSION_BTN_WHITE} w-[52px] shrink-0 rounded-2xl shadow-[0_4px_0_#e3e5e8] enabled:active:translate-y-[4px]`}
                    aria-label={tx("おわった（クリアにする）", "Done (mark clear)")}
                  >
                    <Check className="h-[22px] w-[22px]" strokeWidth={3} aria-hidden />
                  </button>
                ) : null}
              </div>
            </section>
          ) : stepMissions.length > 0 ? (
            <section className="flex items-center gap-3.5 rounded-[20px] border border-[#e8eaed] bg-white p-4">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FF9600] text-white shadow-[0_4px_0_#D97706]">
                <Check className="h-6 w-6" strokeWidth={3.2} aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-[16px] font-extrabold text-[#202124]">
                  {tx("このステップは全部クリア！", "All missions in this step are clear!")}
                </span>
                <span className="mt-0.5 block text-[12px] text-[#5f6368]">
                  {tx("ロードマップで次のステップに進もう", "Move on to the next step on the roadmap")}
                </span>
              </span>
            </section>
          ) : (
            <section className="rounded-[20px] border border-[#e8eaed] bg-white px-4 pb-5 pt-5 text-center">
              <p className="text-[16px] font-extrabold text-[#202124]">{tx("まだミッションがありません", "No missions yet")}</p>
              <p className="mt-1 text-[12px] text-[#5f6368]">
                {canEdit
                  ? tx("小さなことでOK。最初のひとつを決めよう", "Start small. Pick your first one")
                  : tx("メンバーがミッションを追加すると、ここに出ます", "Missions appear here once members add them")}
              </p>
              {canEdit ? (
                <DuoButton fullWidth className="mt-4" onClick={() => setQuickAddOpen(true)}>
                  {tx("ミッションを追加", "Add mission")}
                </DuoButton>
              ) : null}
            </section>
          )}

          {stepMissions.length > 0 ? (
            <section>
              <div className="mb-1 flex min-h-9 items-center justify-between gap-3">
                <h2 className="text-[14px] font-bold text-[#202124]">
                  {otherOpen.length > 0 ? tx("のこりのミッション", "Remaining missions") : tx("ミッション", "Missions")}
                  {otherOpen.length > 0 ? (
                    <span className="ml-1.5 text-[12px] font-medium tabular-nums text-[#5f6368]">{otherOpen.length}</span>
                  ) : null}
                </h2>
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => setQuickAddOpen(true)}
                    className={`${MISSION_BTN_WHITE} relative min-h-8 rounded-[11px] px-3 text-[13px] shadow-[0_3px_0_#e3e5e8] after:absolute after:-inset-1.5 after:content-[''] enabled:active:translate-y-[3px]`}
                    aria-label={tx("ミッションを追加", "Add mission")}
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                    {tx("追加", "Add")}
                  </button>
                ) : null}
              </div>
              {otherOpen.length > 0 ? (
                <ul className="border-b border-[#eceef0]">{otherOpen.map((issue) => renderMissionRow(issue))}</ul>
              ) : null}
              {stepDone.length > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setDoneOpen((open) => !open)}
                    aria-expanded={doneOpen}
                    className="flex min-h-12 w-full items-center gap-2.5 text-left text-[13px] text-[#5f6368]"
                  >
                    <span className="flex" aria-hidden>
                      {stepDone.slice(0, 3).map((issue) => (
                        <span
                          key={issue.id}
                          className="-ml-2 inline-flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 border-[#FAFAFA] bg-[#FF9600] text-white first:ml-0"
                        >
                          <Check className="h-3 w-3" strokeWidth={3.5} />
                        </span>
                      ))}
                    </span>
                    {tx(`クリアした ${stepDone.length}つ`, `${stepDone.length} cleared`)}
                    <ChevronDown
                      className={`ml-auto h-[18px] w-[18px] text-[#80868b] transition-transform ${doneOpen ? "rotate-180" : ""}`}
                      strokeWidth={2}
                      aria-hidden
                    />
                  </button>
                  {doneOpen ? <ul>{stepDone.map((issue) => renderMissionRow(issue))}</ul> : null}
                </>
              ) : null}
            </section>
          ) : null}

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
                "ロードマップのステップがまだありません。概要のロードマップからステップを作ると、ここに表示されます。",
                "No roadmap steps yet. Create steps from the overview roadmap to organize missions here.",
              )}
            </p>
          ) : null}
          {error && screen.kind === "step" ? <p className="text-sm font-bold text-[#d93025]">{error}</p> : null}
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
          uid={uid}
          aiContext={{
            projectName: project?.name ?? "",
            projectDescription: project?.description ?? "",
            stepTitle: stepPhaseId ? stepLabel(stepPhaseId, sortedPhases, tx) : "",
            userSituation: resolveUserSituation(coachingContext),
          }}
          onClose={() => setQuickAddOpen(false)}
          onCreate={async (payload) => {
            await createIssue({
              title: payload.title,
              status: "todo",
              priority: "medium",
              assigneeIds: payload.assigneeIds,
              genre: payload.genre,
              phaseId: stepPhaseId,
              dueDate: payload.dueDate,
            });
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
          done={stepDone.length}
          total={stepMissions.length}
          projectPct={{ before: pctOf(Math.max(0, projectDone - 1)), after: pctOf(projectDone) }}
          streakDays={missionStreakDays(issues)}
          goal={daysToGoal !== null && daysToGoal >= 0 ? { daysLeft: daysToGoal, dateLabel: goalDateLabel } : null}
          hasNext={Boolean(nextMission)}
          onClose={() => setCelebration(null)}
          onNext={() => {
            setCelebration(null);
            if (nextMission) openMission(nextMission);
          }}
        />
      ) : null}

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
          key={`memo-${screen.phaseId ?? "none"}`}
          exiting={memoExiting}
          animateEnter
          zClass="z-[210]"
        >
          <IssueTaskFilesPanel
            variant="memo"
            issue={memoIssue}
            members={project?.members ?? []}
            stepLabel={stepLabel(screen.phaseId, sortedPhases, tx)}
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
              const nextMemos = upsertStepMemoFiles(
                coachingContext.genreMemos,
                screen.phaseId,
                nextFiles,
              );
              await saveCoachingContext({ genreMemos: nextMemos });
            }}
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
            uid={uid}
            canEdit={canEdit}
            onBack={() => {
              if (taskExiting) return;
              scheduleExit(
                "task",
                taskFromStep
                  ? { kind: "step", phaseId: screen.phaseId }
                  : { kind: "genre", phaseId: screen.phaseId, genre: activeGenre },
              );
            }}
            onSaveWork={async (patch) => {
              const wasSubmitted = isIssueSubmitted(activeIssue);
              await saveIssueWork(activeIssue.id, patch);
              if (!wasSubmitted && patch.submittedAt) setCelebration({ title: activeIssue.title });
            }}
            onDelete={async () => {
              await deleteIssue(activeIssue.id);
              setScreen(
                taskFromStep
                  ? { kind: "step", phaseId: screen.phaseId }
                  : { kind: "genre", phaseId: screen.phaseId, genre: activeGenre },
              );
              setTaskExiting(false);
            }}
            registerBackHandler={registerBackHandler}
          />
        </IssuesSlidePanel>
      ) : null}
    </>
  );
}
