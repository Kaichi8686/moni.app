"use client";

import { WorkspacePageSkeleton } from "@/components/ui/Skeleton";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, ChevronDown, ChevronLeft, ChevronRight, MoreVertical, Pin, Play, Plus, StickyNote } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionCelebration } from "@/components/projects/workspace/missions/MissionCelebration";
import { MissionProgressBar } from "@/components/projects/workspace/missions/MissionProgressBar";
import { MissionQuickAddSheet } from "@/components/projects/workspace/missions/MissionQuickAddSheet";
import { useFullscreenCoverStyle } from "@/hooks/useFullscreenCoverStyle";
import { repairIosLayoutViewport } from "@/lib/ios/repairIosLayoutViewport";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { GenreCreateWizard } from "@/components/projects/workspace/GenreCreateWizard";
import { IssueCreateWizard } from "@/components/projects/workspace/IssueCreateWizard";
import { IssueTaskFilesPanel } from "@/components/projects/workspace/IssueTaskFilesPanel";
import { assigneeNames, isIssueAssignedTo } from "@/lib/workspace/issueAssignees";
import { requiredFilesReady } from "@/lib/workspace/issueWorkFiles";
import { dueLabel, hasMissionStartArrived, missionStreakDays, pickNextMission } from "@/lib/workspace/missionHelpers";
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

/** 薄い見出し用（例: ステップ2） */
function stepCaption(
  phaseId: PhaseKey,
  phases: Phase[],
  tx: (ja: string, en: string) => string,
): string {
  if (!phaseId) return tx("ステップ", "STEP");
  const index = phases.findIndex((phase) => phase.id === phaseId);
  if (index < 0) return tx("ステップ", "STEP");
  return tx(`ステップ${index + 1}`, `STEP ${index + 1}`);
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

/** ステップ切り替えの丸ボタン（DuoButton zinc と同じ下帯） */
const STEP_NAV_BTN =
  "inline-flex h-11 w-11 shrink-0 select-none items-center justify-center rounded-full bg-[#E5E5E5] text-[#3C3C3C] shadow-[0_4px_0_#AFAFAF] transition-[transform,box-shadow] duration-75 ease-out enabled:active:translate-y-[4px] enabled:active:shadow-none disabled:cursor-not-allowed disabled:opacity-35";

/** ジャンル別に見るチップ */
const GENRE_CHIP =
  "inline-flex min-h-9 select-none items-center gap-1.5 rounded-xl border-2 border-[#E5E5E5] bg-white px-3 text-[13px] font-extrabold text-zinc-700 shadow-[0_3px_0_#E5E5E5] transition-[transform,box-shadow] duration-75 ease-out active:translate-y-[3px] active:shadow-none";

/** 未クリアのミッション行：白い面＋グレーの下帯 */
const ISSUE_ROW_OPEN =
  "inline-flex w-full select-none items-center justify-start gap-3 rounded-2xl border-2 border-[#E5E5E5] bg-white px-4 py-3 text-left text-[15px] font-extrabold leading-snug text-zinc-900 shadow-[0_4px_0_#E5E5E5] transition-[transform,box-shadow] duration-75 ease-out active:translate-y-[4px] active:shadow-none";

/** クリア済みミッション行：DuoButton lime */
const ISSUE_ROW_DONE =
  "inline-flex w-full select-none items-center justify-start gap-3 rounded-2xl bg-[#C8E86A] px-4 py-3 text-left text-[15px] font-extrabold leading-snug text-[#3F6212] shadow-[0_4px_0_#9BC23E] transition-[transform,box-shadow] duration-75 ease-out active:translate-y-[4px] active:shadow-none";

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
      className={`moni-issues-underlay fixed left-0 right-0 top-0 ${zClass} w-full max-w-[100vw] overflow-x-hidden overflow-y-auto overscroll-contain bg-gradient-to-br from-white to-[#E3F2FD] px-4 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))] ${motionClass}`}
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
  const stepKeys: PhaseKey[] = [
    ...sortedPhases.map((phase) => phase.id),
    ...(unlinkedCount > 0 || sortedPhases.length === 0 ? ([null] as PhaseKey[]) : []),
  ];
  const stepIndex = stepKeys.findIndex((key) => key === stepPhaseId);
  const prevStepId = stepIndex > 0 ? stepKeys[stepIndex - 1]! : undefined;
  const nextStepId = stepIndex >= 0 && stepIndex < stepKeys.length - 1 ? stepKeys[stepIndex + 1]! : undefined;

  function goToNeighbor(nextId: PhaseKey) {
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

  function missionChips(issue: Issue): string[] {
    const meta = resolveGenreMeta(issue.genre, customGenres);
    const chips = [locale === "en" ? meta.en : meta.ja];
    const due = dueLabel(issue.dueDate, tx);
    if (due) chips.push(due.text);
    if (isIssueAssignedTo(issue, uid)) chips.push(tx("あなた", "You"));
    else {
      const who = assigneeNames(issue, names);
      if (who.length > 0) chips.push(who.join("・"));
    }
    return chips;
  }

  function renderMissionRow(issue: Issue) {
    const submitted = isIssueSubmitted(issue);
    const meta = resolveGenreMeta(issue.genre, customGenres);
    const Icon = meta.icon;
    const due = submitted ? null : dueLabel(issue.dueDate, tx);
    const who = isIssueAssignedTo(issue, uid) ? [tx("あなた", "You")] : assigneeNames(issue, names);
    return (
      <div key={issue.id} className="flex items-center gap-2.5">
        {canEdit && !submitted ? (
          <button
            type="button"
            disabled={completingId === issue.id}
            onClick={() => void completeMission(issue)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
            aria-label={tx(`「${issue.title}」をクリアにする`, `Mark “${issue.title}” clear`)}
          >
            <span className="h-7 w-7 rounded-full border-[3px] border-[#D4D4D4] bg-white transition hover:border-[#FF9600] active:scale-90" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => openMission(issue)}
          className={`${submitted ? ISSUE_ROW_DONE : ISSUE_ROW_OPEN} min-w-0 flex-1`}
        >
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex min-w-0 items-center gap-1.5">
              {issue.pinnedAt ? (
                <Pin className="h-4 w-4 shrink-0 fill-[#FF9600] text-[#FF9600]" aria-hidden strokeWidth={2.25} />
              ) : null}
              <span className="line-clamp-2">{issue.title}</span>
            </span>
            <span
              className={`flex min-w-0 items-center gap-1.5 text-[11px] font-bold ${
                submitted ? "text-[#3F6212]/80" : "text-zinc-500"
              }`}
            >
              <span className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] text-white ${meta.iconBg}`}>
                <Icon className="h-[10px] w-[10px]" strokeWidth={2.5} aria-hidden />
              </span>
              <span className="truncate">
                {[locale === "en" ? meta.en : meta.ja, who.join("・")].filter(Boolean).join(" · ")}
              </span>
            </span>
          </span>
          {submitted ? (
            <Check className="h-5 w-5 shrink-0" strokeWidth={3} aria-hidden />
          ) : due ? (
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                due.urgent ? "bg-[#FFE0A8] text-[#9A5B1F]" : "bg-zinc-100 text-zinc-600"
              }`}
            >
              {due.text}
            </span>
          ) : (
            <ChevronRight className="h-5 w-5 shrink-0 text-zinc-300" aria-hidden strokeWidth={3} />
          )}
        </button>
      </div>
    );
  }

  return (
    <>
      {/*
        In-flow step genre list. Kept mounted under task/canvas/doc overlays.
        Marked so immersive editors can hide it — iOS otherwise flashes it
        through the keyboard gap (fixed layers clip to visualViewport).
      */}
      <div className="moni-issues-underlay mx-auto flex w-full max-w-3xl flex-col gap-3.5 pb-[calc(var(--bottom-nav-clearance)+5.5rem)]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={prevStepId === undefined}
            onClick={() => {
              if (prevStepId === undefined) return;
              goToNeighbor(prevStepId);
            }}
            className={STEP_NAV_BTN}
            aria-label={tx("前のステップ", "Previous step")}
          >
            <ChevronLeft className="h-5 w-5" aria-hidden strokeWidth={3} />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <p className="text-[11px] font-extrabold tracking-[0.08em] text-zinc-400">
              {stepCaption(stepPhaseId, sortedPhases, tx)}
              {sortedPhases.length > 0 && stepPhaseId ? ` / ${sortedPhases.length}` : ""}
            </p>
            <h1 className="truncate text-[18px] font-black text-zinc-950">
              {stepLabel(stepPhaseId, sortedPhases, tx)}
            </h1>
          </div>
          <button
            type="button"
            disabled={nextStepId === undefined}
            onClick={() => {
              if (nextStepId === undefined) return;
              goToNeighbor(nextStepId);
            }}
            className={STEP_NAV_BTN}
            aria-label={tx("次のステップ", "Next step")}
          >
            <ChevronRight className="h-5 w-5" aria-hidden strokeWidth={3} />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <MissionProgressBar done={stepDone.length} total={stepMissions.length} className="flex-1" />
          <button
            type="button"
            onClick={() => {
              if (genreExiting || taskExiting || memoExiting) return;
              setMemoExiting(false);
              setScreen({ kind: "memo", phaseId: stepPhaseId });
            }}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#E5E5E5] bg-white text-[#FF9600] shadow-[0_3px_0_#E5E5E5] transition-[transform,box-shadow] duration-75 active:translate-y-[3px] active:shadow-none"
            aria-label={tx("メモ", "Memo")}
          >
            <StickyNote className="h-5 w-5" aria-hidden strokeWidth={2.25} />
          </button>
        </div>

        {nextMission ? (
          <section className="mb-1.5 rounded-[20px] bg-[#FF9600] px-4 pb-4 pt-3.5 text-white shadow-[0_6px_0_#D97706]">
            <p className="flex items-center gap-1.5 text-[12px] font-black opacity-95">
              <Play className="h-3 w-3 fill-current" aria-hidden />
              {tx("次にやること", "Up next")}
            </p>
            <h2 className="mt-1 line-clamp-2 text-[19px] font-black leading-snug">{nextMission.title}</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {missionChips(nextMission).map((chip) => (
                <span key={chip} className="rounded-full bg-white/25 px-2.5 py-1 text-[11px] font-extrabold">
                  {chip}
                </span>
              ))}
            </div>
            <div className="mt-3.5 flex gap-2.5">
              <button
                type="button"
                onClick={() => openMission(nextMission)}
                className="inline-flex min-h-[50px] flex-1 select-none items-center justify-center rounded-2xl bg-white text-[16px] font-extrabold text-[#D97706] shadow-[0_4px_0_#D97706] transition-[transform,box-shadow] duration-75 ease-out active:translate-y-[4px] active:shadow-none"
              >
                {tx("はじめる", "Start")}
              </button>
              {canEdit ? (
                <button
                  type="button"
                  disabled={completingId === nextMission.id}
                  onClick={() => void completeMission(nextMission)}
                  className="inline-flex min-h-[50px] w-[54px] shrink-0 select-none items-center justify-center rounded-2xl bg-[#FFE0A8] text-[#9A5B1F] shadow-[0_4px_0_#D97706] transition-[transform,box-shadow] duration-75 ease-out active:translate-y-[4px] active:shadow-none disabled:opacity-60"
                  aria-label={tx("クリアにする", "Mark clear")}
                >
                  <Check className="h-6 w-6" strokeWidth={3.25} aria-hidden />
                </button>
              ) : null}
            </div>
          </section>
        ) : stepMissions.length > 0 ? (
          <section className="mb-1.5 flex items-center gap-3 rounded-[20px] bg-[#C8E86A] px-4 py-4 text-[#3F6212] shadow-[0_6px_0_#9BC23E]">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#3F6212] text-[#C8E86A]">
              <Check className="h-6 w-6" strokeWidth={3.5} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-[16px] font-black">{tx("このステップは全部クリア！", "All missions in this step are clear!")}</span>
              <span className="block text-[12px] font-bold opacity-80">
                {tx("ロードマップで次のステップに進もう", "Move on to the next step on the roadmap")}
              </span>
            </span>
          </section>
        ) : (
          <section className="rounded-[20px] border-2 border-dashed border-[#E5E5E5] bg-white/70 px-4 py-6 text-center">
            <p className="text-[15px] font-black text-zinc-800">{tx("まだミッションがありません", "No missions yet")}</p>
            <p className="mt-1 text-[12px] font-bold text-zinc-500">
              {canEdit
                ? tx("下の「＋ ミッションを追加」から、最初のひとつを作ろう", "Create your first one with “+ Add mission” below")
                : tx("メンバーがミッションを追加すると、ここに出ます", "Missions appear here once members add them")}
            </p>
          </section>
        )}

        {otherOpen.length > 0 ? (
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-[13px] font-extrabold text-zinc-700">{tx("のこりのミッション", "Remaining missions")}</h2>
              <span className="text-[12px] font-bold text-zinc-400">{tx(`あと${stepOpen.length}つ`, `${stepOpen.length} left`)}</span>
            </div>
            {otherOpen.map((issue) => (
              renderMissionRow(issue)
            ))}
          </section>
        ) : null}

        {stepDone.length > 0 ? (
          <section className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => setDoneOpen((open) => !open)}
              aria-expanded={doneOpen}
              className="flex w-full select-none items-center gap-2.5 rounded-2xl bg-[#C8E86A] px-4 py-3 text-left text-[14px] font-extrabold text-[#3F6212] shadow-[0_4px_0_#9BC23E] transition-[transform,box-shadow] duration-75 active:translate-y-[4px] active:shadow-none"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#3F6212] text-[#C8E86A]">
                <Check className="h-3.5 w-3.5" strokeWidth={3.5} aria-hidden />
              </span>
              {tx(`クリアしたミッション ${stepDone.length}つ`, `${stepDone.length} cleared`)}
              <ChevronDown
                className={`ml-auto h-5 w-5 transition-transform ${doneOpen ? "rotate-180" : ""}`}
                strokeWidth={3}
                aria-hidden
              />
            </button>
            {doneOpen ? stepDone.map((issue) => renderMissionRow(issue)) : null}
          </section>
        ) : null}

        <section className="mt-2 flex flex-col gap-2">
          <h2 className="px-0.5 text-[12px] font-extrabold text-zinc-400">{tx("ジャンル別に見る", "Browse by genre")}</h2>
          <div className="flex flex-wrap gap-2">
            {stepGenres.map((genre) => {
              const meta = resolveGenreMeta(genre, customGenres);
              const Icon = meta.icon;
              const openCount = openCountFor(stepPhaseId, genre);
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => {
                    setGenreMenuOpen(false);
                    setConfirmDeleteGenre(false);
                    setGenreExiting(false);
                    setScreen({ kind: "genre", phaseId: stepPhaseId, genre });
                  }}
                  className={GENRE_CHIP}
                >
                  <span className={`inline-flex h-[18px] w-[18px] items-center justify-center rounded-[5px] text-white ${meta.iconBg}`}>
                    <Icon className="h-[11px] w-[11px]" strokeWidth={2.5} aria-hidden />
                  </span>
                  {locale === "en" ? meta.en : meta.ja}
                  {openCount > 0 ? <span className="tabular-nums text-zinc-400">{openCount}</span> : null}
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
                className={`${GENRE_CHIP} border-dashed text-zinc-500`}
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
                {tx("ジャンル", "Genre")}
              </button>
            ) : null}
          </div>
        </section>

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

        {sortedPhases.length === 0 && stepPhaseId === null ? (
          <p className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-6 text-center text-sm text-zinc-500">
            {tx(
              "ロードマップのステップがまだありません。概要のロードマップからステップを作ると、ここに表示されます。",
              "No roadmap steps yet. Create steps from the overview roadmap to organize missions here.",
            )}
          </p>
        ) : null}
        {error && screen.kind === "step" ? <p className="text-sm font-bold text-rose-600">{error}</p> : null}
      </div>

      {canEdit && screen.kind === "step" ? (
        <div className="moni-issues-underlay pointer-events-none fixed inset-x-0 bottom-[calc(var(--bottom-nav-clearance)+0.5rem)] z-40 px-4">
          <div className="pointer-events-auto mx-auto w-full max-w-3xl">
            <DuoButton fullWidth onClick={() => setQuickAddOpen(true)}>
              <Plus className="mr-1.5 h-5 w-5" strokeWidth={3} aria-hidden />
              {tx("ミッションを追加", "Add mission")}
            </DuoButton>
          </div>
        </div>
      ) : null}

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
            className="w-full max-w-sm rounded-[26px] bg-white px-5 pb-5 pt-6 text-center shadow-[0_20px_40px_-10px_rgba(0,0,0,0.35)]"
          >
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FF9600] text-white shadow-[0_4px_0_#D97706]">
              <Check className="h-8 w-8" strokeWidth={3.5} aria-hidden />
            </span>
            <h2 id="mission-confirm-title" className="mt-4 text-[19px] font-black text-zinc-900">
              {tx("このミッションをクリアにする？", "Mark this mission clear?")}
            </h2>
            <p className="mt-1 line-clamp-2 text-[14px] font-bold text-zinc-700">「{confirmMission.title}」</p>
            <p className="mt-2 text-[12px] font-semibold text-zinc-500">
              {tx("クリアにすると提出済みになり、あとから戻せません。", "It will be submitted and can’t be undone.")}
            </p>
            <div className="mt-5 flex flex-col gap-3">
              <DuoButton fullWidth onClick={() => void confirmCompleteMission()}>
                {tx("クリアにする", "Mark clear")}
              </DuoButton>
              <DuoButton fullWidth tone="zinc" onClick={() => setConfirmMission(null)}>
                {tx("やめる", "Cancel")}
              </DuoButton>
            </div>
          </div>
        </div>
      ) : null}

      {celebration ? (
        <MissionCelebration
          missionTitle={celebration.title}
          done={stepDone.length}
          total={stepMissions.length}
          streakDays={missionStreakDays(issues)}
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
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#FF9600] text-white shadow-sm transition hover:bg-[#F08900] active:bg-[#E07E00]"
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

            <div className="flex flex-col gap-2.5">
              {genreRows.map((issue) => {
                const submitted = isIssueSubmitted(issue);
                return (
                  <button
                    key={issue.id}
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
                    className={submitted ? ISSUE_ROW_DONE : ISSUE_ROW_OPEN}
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex min-w-0 items-center gap-1.5">
                        {issue.pinnedAt ? (
                          <Pin
                            className={`h-4 w-4 shrink-0 ${
                              submitted ? "fill-[#3F6212] text-[#3F6212]" : "fill-[#FF9600] text-[#FF9600]"
                            }`}
                            aria-hidden
                            strokeWidth={2.25}
                          />
                        ) : null}
                        <span className="line-clamp-2">{issue.title}</span>
                      </span>
                      <span
                        className={`truncate text-[11px] font-semibold ${
                          submitted ? "text-[#3F6212]/75" : "text-zinc-500"
                        }`}
                      >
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
                    <ChevronRight
                      className={`h-5 w-5 shrink-0 ${submitted ? "text-[#3F6212]/60" : "text-zinc-300"}`}
                      aria-hidden
                      strokeWidth={2.5}
                    />
                  </button>
                );
              })}
            </div>
            {genreRows.length === 0 ? (
              <p className="text-center text-sm text-zinc-500">{tx("まだミッションはありません", "No missions yet")}</p>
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
