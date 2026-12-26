"use client";

import { missionSizeFromLabels, withMissionSizeLabel, type MissionSize } from "@/lib/workspace/missionSize";
import { insertMission } from "@/lib/workspace/insertMission";
import { Calendar, LogOut, Megaphone, MoreHorizontal, Settings, Trash2, UserPlus, Users, Radio } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { addDays } from "date-fns";
import { supabase } from "@/lib/supabase";
import type { ProjectRow, ProjectMemberRow } from "@/lib/projects/types";
import {
  parseCoachingContext,
  type CoachingContext,
} from "@/lib/projects/coachingContext";
import { buildSituationWorkspacePhaseRows } from "@/lib/projects/situationWorkspacePhases";
import { saveCoachingContextPatch } from "@/lib/projects/saveCoachingContextPatch";
import {
  applyFeatureRouteChangeRemote,
  insertProjectFeature,
  loadProjectFeatures,
  migrateOverviewFeatures,
  reorderProjectFeatures,
  restorePausedIssueRemote,
  updateProjectFeature,
} from "@/lib/projects/projectFeatureStore";
import {
  canAddActiveFeature,
  isActiveFeature,
  displayFeaturesFromOverview,
  overviewTextFromFeatures,
  type FeatureStatus,
  type IssueChoice,
  type ProjectFeature,
  type ProjectFeatureLog,
} from "@/lib/projects/projectFeatures";
import { parseProjectOverview, overviewGenreFromBusinessType } from "@/lib/projects/projectOverview";
import type { UserSituation } from "@/lib/projects/userSituation";
import { isValidProjectUuid, normalizeProjectIdParam } from "@/lib/projects/validateProjectId";
import { logProjectActivity } from "@/lib/projects/projectActivity";
import { recordUserActivity } from "@/lib/gamification/recordUserActivity";
import { OFFICE_POINTS_ISSUE_DONE } from "@/lib/project-office/constants";
import { awardOfficePoints } from "@/lib/project-office/store";
import { HOME_PROJECTS_HREF } from "@/lib/navigation/homeProjects";
import { leaveProject as leaveProjectApi } from "@/lib/projects/leaveProject";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { clearLastProjectIfMatches, rememberLastProject } from "@/lib/workspace/lastProject";
import { notifyProjectMembers } from "@/lib/projects/workspaceNotifications";
import { ProjectWorkspaceNoticeBell } from "@/components/projects/workspace/ProjectWorkspaceNoticeBell";
import { LeaveProjectDialog } from "@/components/projects/workspace/LeaveProjectDialog";
import type { Issue, IssueStatus, IssueWorkflow, Member, Phase, Priority, Project } from "@/lib/workspace/types";
import { applyIssueDueDatesForProject } from "@/lib/workspace/applyIssueDueDates";
import { dueIsoForNewIssueInPhase, hasMeaningfulTargetDate } from "@/lib/workspace/issueDueSchedule";
import {
  defaultWorkflowIfMissing,
  embedWorkflowInDescription,
} from "@/lib/workspace/issueWorkflow";
import {
  mergeWorkPatch,
  packWorkDescription,
  withBeginLabel,
  withGenreLabel,
  withPinnedLabel,
  type IssueWork,
  type TaskGenre,
} from "@/lib/workspace/issueWork";
import { assigneeWriteFields, withAssigneeLabels } from "@/lib/workspace/issueAssignees";
import { simplifyIssueText } from "@/lib/workspace/issuePlainLanguage";
import {
  projectIssueContextFromWorkspace,
  type ProjectIssueContext,
} from "@/lib/workspace/personalizeProjectIssues";
import {
  buildMembers,
  mapIssueRow,
  nestPhasesWithIssues,
  projectRowToWorkspace,
  type IssueRowDb,
  type PhaseRowDb,
  type ProfileLite,
} from "@/lib/workspace/mapRows";
import type { ProjectSettingsMeta } from "@/components/projects/workspace/ProjectSettingsModal";
import { ProjectWorkspaceSwitcher } from "@/components/projects/workspace/ProjectWorkspaceSwitcher";
import { CubeExpandArrivalVeil } from "@/components/projects/CubeExpandArrivalVeil";
import type { CalendarSchedule } from "@/components/projects/ProjectScheduleCalendar";
import { ProjectDeleteVotePanel } from "@/components/projects/workspace/ProjectDeleteVotePanel";
import { Skeleton, WorkspacePageSkeleton } from "@/components/ui/Skeleton";
import { fetchDeletionState } from "@/lib/projects/deletionVote";
import {
  busyDateKeysFromSchedules,
  encodeScheduleDescription,
  isBusySchedule,
  type ScheduleKind,
} from "@/lib/workspace/busyScheduleDays";

const DELETION_VOTE_BANNER_ID = "project-deletion-vote-banner";

function scrollToDeletionVoteBanner() {
  if (typeof window === "undefined") return;
  window.requestAnimationFrame(() => {
    document.getElementById(DELETION_VOTE_BANNER_ID)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  });
}

function mapScheduleRow(row: {
  id: string;
  title: string;
  description?: string | null;
  starts_at: string;
  ends_at?: string | null;
  attendees?: string[] | null;
  kind?: string | null;
}): CalendarSchedule {
  const description = row.description ?? "";
  const kind: ScheduleKind = isBusySchedule({ kind: row.kind as ScheduleKind | undefined, description })
    ? "busy"
    : "event";
  return {
    id: row.id,
    title: row.title,
    description,
    starts_at: row.starts_at,
    ends_at: row.ends_at ?? null,
    attendees: row.attendees ?? null,
    kind,
  };
}

type ProjectDbRow = ProjectRow & {
  icon?: string | null;
  start_date?: string | null;
  target_date?: string | null;
  linear_status?: string | null;
  lead_id?: string | null;
};

type Ctx = {
  projectId: string;
  loading: boolean;
  error: string;
  project: Project | null;
  projectMeta: ProjectSettingsMeta | null;
  projectContext: ProjectIssueContext | null;
  coachingContext: CoachingContext;
  phases: Phase[];
  issues: Issue[];
  features: ProjectFeature[];
  featureLogs: ProjectFeatureLog[];
  featuresAvailable: boolean;
  schedules: CalendarSchedule[];
  scheduleSaving: boolean;
  uid: string | null;
  canEdit: boolean;
  isOwner: boolean;
  /** オーナー／管理者向け: 承認待ちの参加申請数 */
  pendingJoinRequestCount: number;
  refreshPendingJoinRequests: () => Promise<void>;
  deleteProject: () => Promise<void>;
  leaveProject: () => Promise<void>;
  /** 削除投票バナーを即時再取得するためのカウンタ */
  deletionVoteRevision: number;
  /** 削除提案・投票・取り下げ後に呼び、概要のバナーを更新する */
  notifyDeletionVoteChanged: () => void;
  reload: () => Promise<void>;
  createSchedule: (payload: {
    title: string;
    description: string;
    startsAt: string;
    endsAt: string;
    attendees: string;
    kind?: "event" | "busy";
  }) => Promise<void>;
  deleteSchedule: (scheduleId: string) => Promise<void>;
  createPhase: (input: {
    title: string;
    startDate: string;
    endDate: string;
    status: Phase["status"];
    color: string;
  }) => Promise<void>;
  movePhase: (phaseId: string, deltaDays: number) => Promise<void>;
  resizePhase: (phaseId: string, deltaDays: number) => Promise<void>;
  updateIssueStatus: (issueId: string, status: Issue["status"]) => Promise<void>;
  createIssue: (input: {
    title: string;
    description?: string;
    status: Issue["status"];
    priority: Issue["priority"];
    /** @deprecated assigneeIds を使う */
    assigneeId?: string | null;
    assigneeIds?: string[] | null;
    dueDate?: string | null;
    beginAt?: string | null;
    phaseId?: string | null;
    featureId?: string | null;
    genre?: TaskGenre;
    workFiles?: IssueWork["workFiles"];
    /** 大きさ（2日・3日・1週間） */
    size?: MissionSize | null;
    /** 期限なしのまま作る（ステップの期間から自動で入れない） */
    noDueDate?: boolean;
    /** 続けていくつも作るとき、最後にまとめて reload するために使う */
    skipReload?: boolean;
  }) => Promise<string | null>;
  /** ほかのメンバーが変えたミッションだけを取り直す。画面は読み込み中にしない */
  refreshIssues: () => Promise<void>;
  saveIssueWork: (issueId: string, patch: Partial<IssueWork>) => Promise<void>;
  deleteIssue: (issueId: string) => Promise<void>;
  saveCoachingContext: (patch: Partial<CoachingContext>) => Promise<void>;
  seedPhasesFromSituation: (situation: UserSituation) => Promise<void>;
  updateIssue: (
    issueId: string,
    patch: {
      title?: string;
      description?: string | null;
      priority?: Priority;
      status?: IssueStatus;
      /** @deprecated assigneeIds を使う */
      assigneeId?: string | null;
      assigneeIds?: string[] | null;
      dueDate?: string | null;
      beginAt?: string | null;
      featureId?: string | null;
    },
  ) => Promise<void>;
  addFeature: (name: string) => Promise<void>;
  editFeature: (featureId: string, patch: { name?: string; memo?: string }) => Promise<void>;
  setFeatureStatus: (featureId: string, status: FeatureStatus) => Promise<void>;
  reorderFeatures: (orderedIds: string[]) => Promise<void>;
  changeFeatureRoute: (input: {
    action: "pause" | "drop" | "replace";
    featureId: string;
    reason: string;
    newName?: string;
    existingFeatureId?: string | null;
    choices: Record<string, IssueChoice>;
  }) => Promise<void>;
  restorePausedIssue: (issueId: string, restoreFeature: boolean) => Promise<void>;
  updateIssueWorkflow: (issueId: string, workflow: IssueWorkflow) => Promise<void>;
  /** 答えを保存して課題を完了にする */
  completeIssue: (issueId: string, completionAnswer: string) => Promise<void>;
  /** 完成日を保存し、未完了課題の期限を配分する */
  setProjectCompletionDate: (
    targetDateYmd: string,
    options?: { startDateYmd?: string },
  ) => Promise<{ issuesUpdated: number }>;
  /** 子画面（例: ドキュメント編集）が戻るを処理したら true */
  registerBackHandler: (handler: (() => boolean) | null) => void;
  goBack: () => void;
};

const WorkspaceCtx = createContext<Ctx | null>(null);

export function useProjectWorkspace() {
  const v = useContext(WorkspaceCtx);
  if (!v) throw new Error("useProjectWorkspace must be used inside ProjectWorkspaceProvider");
  return v;
}

function isMissingTable(err: { message?: string } | null): boolean {
  const m = (err?.message ?? "").toLowerCase();
  return m.includes("does not exist") || m.includes("42p01") || m.includes("project_phases");
}

export function ProjectWorkspaceProvider({ projectId: rawId, children }: { projectId: string; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { tx } = useI18n();
  const projectId = normalizeProjectIdParam(rawId);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [headerNotice, setHeaderNotice] = useState("");
  const [actionMenuOpen, setActionMenuOpen] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const workspaceHeaderRef = useRef<HTMLElement | null>(null);
  const [deleteProjectConfirmOpen, setDeleteProjectConfirmOpen] = useState(false);
  const [deletionVoteRevision, setDeletionVoteRevision] = useState(0);
  const [deletingProject, setDeletingProject] = useState(false);
  const [leavingProject, setLeavingProject] = useState(false);
  const [projectMeta, setProjectMeta] = useState<ProjectSettingsMeta | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [projectContext, setProjectContext] = useState<ProjectIssueContext | null>(null);
  const [coachingContext, setCoachingContext] = useState<CoachingContext>({});
  const [phases, setPhases] = useState<Phase[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [features, setFeatures] = useState<ProjectFeature[]>([]);
  const [featureLogs, setFeatureLogs] = useState<ProjectFeatureLog[]>([]);
  const [featuresAvailable, setFeaturesAvailable] = useState(false);
  const [schedules, setSchedules] = useState<CalendarSchedule[]>([]);
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [uid, setUid] = useState<string | null>(null);
  const backHandlerRef = useRef<(() => boolean) | null>(null);

  const registerBackHandler = useCallback((handler: (() => boolean) | null) => {
    backHandlerRef.current = handler;
  }, []);

  const goBack = useCallback(() => {
    if (backHandlerRef.current?.()) return;
    router.push(HOME_PROJECTS_HREF);
  }, [router]);

  useEffect(() => {
    if (!actionMenuOpen) return;
    function onPointer(e: MouseEvent) {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target as Node)) {
        setActionMenuOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setActionMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [actionMenuOpen]);
  const [canEdit, setCanEdit] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [pendingJoinRequestCount, setPendingJoinRequestCount] = useState(0);

  const refreshPendingJoinRequests = useCallback(async () => {
    if (!supabase || !isValidProjectUuid(projectId) || !isModerator) {
      setPendingJoinRequestCount(0);
      return;
    }
    const { count, error: countErr } = await supabase
      .from("project_join_requests")
      .select("id", { count: "exact", head: true })
      .eq("project_id", projectId)
      .eq("status", "pending");
    if (countErr) {
      setPendingJoinRequestCount(0);
      return;
    }
    setPendingJoinRequestCount(count ?? 0);
  }, [isModerator, projectId]);

  const reload = useCallback(async () => {
    if (!supabase || !isValidProjectUuid(projectId)) {
      setError("無効なプロジェクトIDです。");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const client = supabase;
      const { data: session } = await client.auth.getSession();
      const userId = session?.session?.user.id ?? null;
      setUid(userId);

      const { data: prow, error: perr } = await client.from("projects").select("*").eq("id", projectId).maybeSingle();
      if (perr || !prow) {
        setError(userId ? "プロジェクトを読み込めませんでした。" : "ログインが必要です。");
        setProject(null);
        setProjectMeta(null);
        setProjectContext(null);
        setCoachingContext({});
        setPhases([]);
        setIssues([]);
        setFeatures([]);
        setFeatureLogs([]);
        setSchedules([]);
        setCanEdit(false);
        setIsOwner(false);
        setIsModerator(false);
        setPendingJoinRequestCount(0);
        return;
      }
      const row = prow as ProjectDbRow;

      const { data: mems } = await client.from("project_members").select("project_id,user_id,role").eq("project_id", projectId);
      const memberRows = (mems ?? []) as ProjectMemberRow[];
      const member = userId ? memberRows.find((m) => m.user_id === userId) : undefined;
      const owner = Boolean(userId && row.owner_id === userId);
      const editable = Boolean(userId && (owner || member));
      const moderator = Boolean(
        userId && (owner || member?.role === "owner" || member?.role === "admin"),
      );
      setCanEdit(editable);
      setIsOwner(owner);
      setIsModerator(moderator);
      if (!moderator) setPendingJoinRequestCount(0);

      const ids = [...new Set([row.owner_id, ...memberRows.map((m) => m.user_id)])];
      const { data: profs } = await client.from("profiles").select("id,display_name,avatar_url").in("id", ids);
      const profileMap: Record<string, ProfileLite> = {};
      for (const p of (profs ?? []) as ProfileLite[]) profileMap[p.id] = p;
      let members = buildMembers(memberRows, profileMap, row.owner_id);
      const memberIds = new Set(members.map((m) => m.id));
      if (!memberIds.has(row.owner_id)) {
        const po = profileMap[row.owner_id];
        const ownerMember: Member = {
          id: row.owner_id,
          name: po?.display_name?.trim() || "オーナー",
          avatarUrl: po?.avatar_url ?? undefined,
          role: "owner",
        };
        members = [ownerMember, ...members];
      }

      let phaseRows: PhaseRowDb[] = [];
      let issueRows: IssueRowDb[] = [];
      const { data: ph, error: phErr } = await client
        .from("project_phases")
        .select("*")
        .eq("project_id", projectId)
        .order("order", { ascending: true });
      if (phErr) {
        if (isMissingTable(phErr)) {
          setError(
            "Linearワークスペース用のDBが未適用です。Supabase で supabase/apply_linear_workspace.sql を実行してください。",
          );
        } else {
          setError(phErr.message);
        }
      } else {
        phaseRows = (ph ?? []) as PhaseRowDb[];
      }
      const { data: iss, error: issErr } = await client.from("project_issues").select("*").eq("project_id", projectId);
      if (!issErr) issueRows = (iss ?? []) as IssueRowDb[];
      const { data: sched, error: schedErr } = await client
        .from("project_schedules")
        .select("id,title,description,starts_at,ends_at,attendees,kind")
        .eq("project_id", projectId)
        .order("starts_at", { ascending: true });
      if (schedErr) {
        const { data: schedFallback } = await client
          .from("project_schedules")
          .select("id,title,description,starts_at,ends_at,attendees")
          .eq("project_id", projectId)
          .order("starts_at", { ascending: true });
        setSchedules((schedFallback ?? []).map(mapScheduleRow));
      } else {
        setSchedules((sched ?? []).map(mapScheduleRow));
      }
      const mappedIssues = issueRows.map(mapIssueRow);
      const nested = nestPhasesWithIssues(phaseRows, mappedIssues);
      setIssues(mappedIssues);
      setPhases(nested);
      try {
        const loaded = await loadProjectFeatures(client, projectId);
        const ctx = parseCoachingContext(row.coaching_context);
        if (loaded.available && editable) {
          const genre = overviewGenreFromBusinessType(row.business_type);
          const overview = parseProjectOverview(projectId, genre, ctx.projectOverview ?? null);
          await migrateOverviewFeatures(
            client,
            projectId,
            overview.fields.features ?? "",
            Boolean(ctx.featuresMigratedAt),
          );
        }
        const fresh = loaded.available ? await loadProjectFeatures(client, projectId) : loaded;
        const overviewText = parseProjectOverview(
          projectId,
          overviewGenreFromBusinessType(row.business_type),
          ctx.projectOverview ?? null,
        ).fields.features ?? "";
        const shown =
          fresh.available && fresh.features.length === 0 && !editable
            ? displayFeaturesFromOverview(projectId, overviewText)
            : fresh.features;
        setFeaturesAvailable(fresh.available);
        setFeatures(shown);
        setFeatureLogs(fresh.logs);
      } catch {
        setFeaturesAvailable(false);
        setFeatures([]);
        setFeatureLogs([]);
      }
      const wsProject = projectRowToWorkspace(row, nested, mappedIssues, members);
      const meta = {
        thumbnail_url: row.thumbnail_url ?? null,
        background_url: row.background_url ?? null,
        category: row.category ?? "",
        business_type: row.business_type ?? null,
        recruitment_target: row.recruitment_target ?? "",
        recruitment_message: row.recruitment_message ?? "",
        visibility: row.visibility ?? "public",
      };
      setProject(wsProject);
      setProjectMeta(meta);
      setProjectContext(projectIssueContextFromWorkspace(wsProject, meta));
      setCoachingContext(parseCoachingContext(row.coaching_context));
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const issuesRef = useRef(issues);
  useEffect(() => {
    issuesRef.current = issues;
  }, [issues]);

  const refreshIssues = useCallback(async () => {
    if (!supabase || !isValidProjectUuid(projectId)) return;
    const before = issuesRef.current;
    const { data } = await supabase.from("project_issues").select("id,updated_at").eq("project_id", projectId);
    const heads = (data ?? []) as Pick<IssueRowDb, "id" | "updated_at">[];
    // ログインが切れたときなどは空で返る。消えたとは考えない
    if (heads.length === 0) return;
    const known = new Map(before.map((issue) => [issue.id, Date.parse(issue.updatedAt)]));
    const changed = heads.filter((head) => known.get(head.id) !== Date.parse(head.updated_at)).map((head) => head.id);
    const alive = new Set(heads.map((head) => head.id));
    if (changed.length === 0 && before.every((issue) => alive.has(issue.id))) return;
    const fresh = new Map<string, Issue>();
    if (changed.length > 0) {
      const { data: rows, error: err } = await supabase.from("project_issues").select("*").in("id", changed);
      if (err) return;
      for (const row of (rows ?? []) as IssueRowDb[]) fresh.set(row.id, mapIssueRow(row));
    }
    // 取っているあいだに自分の操作で変わっていたら、古い内容で上書きしない
    if (issuesRef.current !== before) return;
    const kept = before.filter((issue) => alive.has(issue.id)).map((issue) => fresh.get(issue.id) ?? issue);
    const added = [...fresh.values()].filter((issue) => !known.has(issue.id));
    setIssues([...kept, ...added]);
  }, [projectId]);

  useEffect(() => {
    if (!isModerator || !uid) {
      setPendingJoinRequestCount(0);
      return;
    }
    void refreshPendingJoinRequests();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshPendingJoinRequests();
    };
    document.addEventListener("visibilitychange", onVisible);
    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshPendingJoinRequests();
    }, 20000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(poll);
    };
  }, [isModerator, uid, refreshPendingJoinRequests]);

  const createPhase = useCallback(
    async (input: { title: string; startDate: string; endDate: string; status: Phase["status"]; color: string }) => {
      if (!supabase || !canEdit) return;
      const maxOrder = phases.reduce((m, p) => Math.max(m, p.order), -1);
      const { error: e } = await supabase.from("project_phases").insert({
        project_id: projectId,
        title: input.title.trim(),
        start_date: input.startDate,
        end_date: input.endDate,
        status: input.status,
        color: input.color,
        order: maxOrder + 1,
      });
      if (e) throw new Error(e.message);
      await reload();
    },
    [canEdit, phases, projectId, reload],
  );

  const movePhase = useCallback(
    async (phaseId: string, deltaDays: number) => {
      if (!supabase || !canEdit || deltaDays === 0) return;
      const ph = phases.find((p) => p.id === phaseId);
      if (!ph) return;
      const s = addDays(new Date(ph.startDate), deltaDays);
      const e = addDays(new Date(ph.endDate), deltaDays);
      const { error: err } = await supabase
        .from("project_phases")
        .update({ start_date: s.toISOString(), end_date: e.toISOString(), updated_at: new Date().toISOString() })
        .eq("id", phaseId);
      if (err) throw new Error(err.message);
      await reload();
    },
    [canEdit, phases, projectId, reload],
  );

  const resizePhase = useCallback(
    async (phaseId: string, deltaDays: number) => {
      if (!supabase || !canEdit || deltaDays === 0) return;
      const ph = phases.find((p) => p.id === phaseId);
      if (!ph) return;
      const e = addDays(new Date(ph.endDate), deltaDays);
      if (e.getTime() <= new Date(ph.startDate).getTime()) return;
      const { error: err } = await supabase
        .from("project_phases")
        .update({ end_date: e.toISOString(), updated_at: new Date().toISOString() })
        .eq("id", phaseId);
      if (err) throw new Error(err.message);
      await reload();
    },
    [canEdit, phases, projectId, reload],
  );

  const updateIssueStatus = useCallback(
    async (issueId: string, status: Issue["status"]) => {
      if (!supabase || !canEdit) return;
      const issue = issues.find((i) => i.id === issueId);
      const updatedAt = new Date().toISOString();
      const { error: err } = await supabase
        .from("project_issues")
        .update({ status, updated_at: updatedAt })
        .eq("id", issueId);
      if (err) throw new Error(err.message);
      setIssues((prev) => prev.map((i) => (i.id === issueId ? { ...i, status, updatedAt } : i)));
      if (status === "done" && uid && issue) {
        void logProjectActivity(supabase, {
          projectId,
          userId: uid,
          kind: "issue_done",
          body: `ミッションを完了: ${issue.title}`,
        });
        void recordUserActivity(supabase, uid).catch(() => undefined);
        void awardOfficePoints(supabase, projectId, OFFICE_POINTS_ISSUE_DONE).catch(() => undefined);
      }
    },
    [canEdit, issues, projectId, uid],
  );

  const saveCoachingContext = useCallback(
    async (patch: Partial<CoachingContext>) => {
      if (!supabase) throw new Error(tx("保存できません", "Can’t save right now"));
      if (!canEdit) throw new Error(tx("編集権限がありません", "You don’t have edit access"));
      const next = await saveCoachingContextPatch(supabase, projectId, patch);
      setCoachingContext(next);
    },
    [canEdit, projectId, tx],
  );

  const seedPhasesFromSituation = useCallback(
    async (situation: UserSituation) => {
      if (!supabase || !canEdit) return;
      if (phases.length > 0) throw new Error("すでにステップがあります。");
      const rows = buildSituationWorkspacePhaseRows(projectId, situation);
      const { error: err } = await supabase.from("project_phases").insert(rows);
      if (err) throw new Error(err.message);
      await saveCoachingContext({ userSituation: situation, onboardingDoneAt: new Date().toISOString() });
      await reload();
    },
    [canEdit, phases.length, projectId, reload, saveCoachingContext],
  );

  const createIssue = useCallback(
    async (input: {
      title: string;
      description?: string;
      status: Issue["status"];
      priority: Issue["priority"];
      assigneeId?: string | null;
      assigneeIds?: string[] | null;
      dueDate?: string | null;
      beginAt?: string | null;
      phaseId?: string | null;
      featureId?: string | null;
      genre?: TaskGenre;
      workFiles?: IssueWork["workFiles"];
      size?: MissionSize | null;
      noDueDate?: boolean;
      skipReload?: boolean;
    }): Promise<string | null> => {
      if (!supabase || !canEdit || !uid) return null;
      const phase = input.phaseId ? phases.find((p) => p.id === input.phaseId) : undefined;

      let dueDate = input.dueDate ?? null;
      if (
        !dueDate &&
        !input.size &&
        !input.noDueDate &&
        project &&
        phase &&
        hasMeaningfulTargetDate(project.targetDate, project.startDate)
      ) {
        const openInPhase = issues.filter(
          (i) =>
            i.phaseId === phase.id &&
            i.status !== "done" &&
            i.status !== "cancelled" &&
            i.status !== "paused",
        );
        dueDate = dueIsoForNewIssueInPhase({
          projectStart: project.startDate,
          projectTarget: project.targetDate,
          phaseStart: phase.startDate,
          phaseEnd: phase.endDate,
          indexInPhase: openInPhase.length,
          countInPhase: openInPhase.length + 1,
          blockedDateKeys: busyDateKeysFromSchedules(schedules),
        });
      }

      const id = await insertMission(supabase, {
        projectId,
        phaseId: input.phaseId,
        featureId: input.featureId,
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        assigneeIds: input.assigneeIds !== undefined ? input.assigneeIds : input.assigneeId ? [input.assigneeId] : [],
        genre: input.genre,
        size: input.size,
        beginAt: input.beginAt,
        dueDate,
        workFiles: input.workFiles,
      });
      if (!input.skipReload) await reload();
      return id;
    },
    [canEdit, issues, phases, project, projectId, reload, schedules, uid],
  );

  const createSchedule = useCallback(
    async (payload: {
      title: string;
      description: string;
      startsAt: string;
      endsAt: string;
      attendees: string;
      kind?: "event" | "busy";
    }) => {
      if (!supabase || !canEdit || !uid || !payload.title.trim() || !payload.startsAt) return;
      setScheduleSaving(true);
      try {
        const kind: ScheduleKind = payload.kind === "busy" ? "busy" : "event";
        const attendees =
          kind === "busy" ? [] : payload.attendees.split(/[,、]/).map((x) => x.trim()).filter(Boolean);
        const description = encodeScheduleDescription(kind, payload.description);
        const startsAt = new Date(payload.startsAt).toISOString();
        const endsAt = payload.endsAt ? new Date(payload.endsAt).toISOString() : null;
        const baseRow = {
          project_id: projectId,
          title: payload.title.trim(),
          description,
          starts_at: startsAt,
          ends_at: endsAt,
          attendees,
          created_by: uid,
        };
        let { error: err } = await supabase.from("project_schedules").insert({ ...baseRow, kind });
        if (err && /kind|column/i.test(err.message)) {
          ({ error: err } = await supabase.from("project_schedules").insert(baseRow));
        }
        if (err) throw new Error(err.message);

        if (kind === "busy" && project && hasMeaningfulTargetDate(project.targetDate, project.startDate)) {
          const nextSchedules: CalendarSchedule[] = [
            ...schedules,
            {
              id: "pending-busy",
              title: payload.title.trim(),
              description,
              starts_at: startsAt,
              ends_at: endsAt,
              attendees,
              kind: "busy",
            },
          ];
          await applyIssueDueDatesForProject({
            projectId,
            projectStart: project.startDate,
            projectTarget: project.targetDate,
            phases,
            issues,
            blockedDateKeys: busyDateKeysFromSchedules(nextSchedules),
          });
        }
        await reload();
      } finally {
        setScheduleSaving(false);
      }
    },
    [canEdit, issues, phases, project, projectId, reload, schedules, uid],
  );

  const deleteSchedule = useCallback(
    async (scheduleId: string) => {
      if (!supabase || !canEdit || !scheduleId) return;
      setScheduleSaving(true);
      try {
        const removed = schedules.find((s) => s.id === scheduleId);
        const { error: err } = await supabase
          .from("project_schedules")
          .delete()
          .eq("id", scheduleId)
          .eq("project_id", projectId);
        if (err) throw new Error(err.message);

        if (
          removed &&
          isBusySchedule(removed) &&
          project &&
          hasMeaningfulTargetDate(project.targetDate, project.startDate)
        ) {
          const nextSchedules = schedules.filter((s) => s.id !== scheduleId);
          await applyIssueDueDatesForProject({
            projectId,
            projectStart: project.startDate,
            projectTarget: project.targetDate,
            phases,
            issues,
            blockedDateKeys: busyDateKeysFromSchedules(nextSchedules),
          });
        }
        await reload();
      } finally {
        setScheduleSaving(false);
      }
    },
    [canEdit, issues, phases, project, projectId, reload, schedules],
  );

  const updateIssue = useCallback(
    async (
      issueId: string,
      patch: {
        title?: string;
        description?: string | null;
        priority?: Priority;
        status?: IssueStatus;
        assigneeId?: string | null;
        assigneeIds?: string[] | null;
        dueDate?: string | null;
        beginAt?: string | null;
        featureId?: string | null;
      },
    ) => {
      if (!supabase || !canEdit) return;
      const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (patch.featureId !== undefined) row.feature_id = patch.featureId;
      if (patch.title !== undefined) row.title = simplifyIssueText(patch.title.trim());
      if (patch.description !== undefined) row.description = patch.description === null ? "" : String(patch.description).trim();
      if (patch.priority !== undefined) row.priority = patch.priority;
      if (patch.status !== undefined) row.status = patch.status;
      if (patch.assigneeIds !== undefined) {
        const assignees = assigneeWriteFields(patch.assigneeIds);
        row.assignee_ids = assignees.assignee_ids;
        row.assignee_id = assignees.assignee_id;
        const issue = issues.find((item) => item.id === issueId);
        row.labels = withAssigneeLabels(issue?.labels ?? [], assignees.assignee_ids);
      } else if (patch.assigneeId !== undefined) {
        const assignees = assigneeWriteFields(patch.assigneeId ? [patch.assigneeId] : []);
        row.assignee_ids = assignees.assignee_ids;
        row.assignee_id = assignees.assignee_id;
        const issue = issues.find((item) => item.id === issueId);
        row.labels = withAssigneeLabels(issue?.labels ?? [], assignees.assignee_ids);
      }
      if (patch.dueDate !== undefined) row.due_date = patch.dueDate;
      // 始める前に日にちを自分で決めたら、大きさから数えるのをやめてその日を期限にする
      const target = issues.find((item) => item.id === issueId);
      const nextStatus = patch.status ?? target?.status;
      if (patch.dueDate && target && (nextStatus === "todo" || nextStatus === "backlog")) {
        const labels = (row.labels as string[] | undefined) ?? target.labels;
        if (missionSizeFromLabels(labels) !== null) row.labels = withMissionSizeLabel(labels, null);
      }
      if (patch.beginAt !== undefined) row.begin_at = patch.beginAt;
      let { error: err } = await supabase.from("project_issues").update(row).eq("id", issueId);
      if (err && /assignee_ids|schema cache|42703/i.test(err.message)) {
        delete row.assignee_ids;
        ({ error: err } = await supabase.from("project_issues").update(row).eq("id", issueId));
      }
      if (err && patch.featureId !== undefined && /feature_id|schema cache|42703/i.test(err.message)) {
        delete row.feature_id;
        ({ error: err } = await supabase.from("project_issues").update(row).eq("id", issueId));
      }
      if (err && patch.beginAt !== undefined && /begin_at|schema cache|42703/i.test(err.message)) {
        delete row.begin_at;
        const issue = issues.find((item) => item.id === issueId);
        const baseLabels = (Array.isArray(row.labels) ? (row.labels as string[]) : null) ?? issue?.labels ?? [];
        row.labels = withBeginLabel(baseLabels, patch.beginAt);
        ({ error: err } = await supabase.from("project_issues").update(row).eq("id", issueId));
      }
      if (err) throw new Error(err.message);
      await reload();
    },
    [canEdit, issues, reload],
  );

  const setProjectCompletionDate = useCallback(
    async (targetDateYmd: string, options?: { startDateYmd?: string }) => {
      if (!supabase || !canEdit || !project) return { issuesUpdated: 0 };
      const targetKey = targetDateYmd.trim().slice(0, 10);
      if (!targetKey) return { issuesUpdated: 0 };
      const targetIso = `${targetKey}T00:00:00.000Z`;
      const startKey = (options?.startDateYmd?.trim() || project.startDate.slice(0, 10)).slice(0, 10);
      const startIso = `${startKey}T00:00:00.000Z`;
      const { error: err } = await supabase
        .from("projects")
        .update({
          target_date: targetIso,
          start_date: startIso,
          updated_at: new Date().toISOString(),
        })
        .eq("id", projectId);
      if (err) throw new Error(err.message);

      const issuesUpdated = await applyIssueDueDatesForProject({
        projectId,
        projectStart: startIso,
        projectTarget: targetIso,
        phases,
        issues,
        blockedDateKeys: busyDateKeysFromSchedules(schedules),
      });
      await reload();
      return { issuesUpdated };
    },
    [canEdit, issues, phases, project, projectId, reload, schedules],
  );

  const completeIssue = useCallback(
    async (issueId: string, completionAnswer: string) => {
      if (!supabase || !canEdit) return;
      const issue = issues.find((i) => i.id === issueId);
      if (!issue) return;
      const phase = issue.phaseId ? phases.find((p) => p.id === issue.phaseId) : undefined;
      const base = defaultWorkflowIfMissing(issue, phase?.title, phase?.description);
      const trimmed = completionAnswer.trim();
      const steps = base.steps.map((s) =>
        s.id === "complete" ? { ...s, done: true, note: s.note || trimmed.slice(0, 200) } : s,
      );
      const workflow: IssueWorkflow = {
        ...base,
        steps,
        currentStepId: "complete",
        completionAnswer: trimmed,
      };
      const row: Record<string, unknown> = {
        status: "done",
        updated_at: new Date().toISOString(),
        workflow_json: workflow,
      };
      let { error: err } = await supabase.from("project_issues").update(row).eq("id", issueId);
      if (err?.message?.toLowerCase().includes("workflow_json")) {
        const desc = embedWorkflowInDescription(issue.description ?? "", workflow);
        ({ error: err } = await supabase
          .from("project_issues")
          .update({ ...row, description: desc, workflow_json: undefined })
          .eq("id", issueId));
      }
      if (err) throw new Error(err.message);
      if (uid) {
        void logProjectActivity(supabase, {
          projectId,
          userId: uid,
          kind: "issue_done",
          body: `ミッションを完了: ${issue.title}`,
        });
        void recordUserActivity(supabase, uid).catch(() => undefined);
        void awardOfficePoints(supabase, projectId, OFFICE_POINTS_ISSUE_DONE).catch(() => undefined);
      }
      await reload();
    },
    [canEdit, issues, phases, projectId, reload, uid],
  );

  const deleteProject = useCallback(async () => {
    if (!supabase || !isOwner || !project) return;
    const { error: err } = await supabase.from("projects").delete().eq("id", projectId);
    if (err) throw new Error(err.message);
    clearLastProjectIfMatches(projectId);
    router.push(HOME_PROJECTS_HREF);
  }, [isOwner, project, projectId, router]);

  const leaveProject = useCallback(async () => {
    if (!project || isOwner) {
      throw new Error(
        tx(
          "オーナーはメンバータブから権限を引き継いで脱退してください。",
          "Owners must transfer ownership from the Members tab before leaving.",
        ),
      );
    }
    const result = await leaveProjectApi(projectId);
    if (!result.ok) throw new Error(result.error);
    clearLastProjectIfMatches(projectId);
    router.push(HOME_PROJECTS_HREF);
  }, [isOwner, project, projectId, router, tx]);

  const confirmLeaveProject = useCallback(async () => {
    setLeavingProject(true);
    try {
      await leaveProject();
      setActionMenuOpen(false);
    } catch (e) {
      setHeaderNotice(e instanceof Error ? e.message : tx("脱退に失敗しました", "Failed to leave project"));
      window.setTimeout(() => setHeaderNotice(""), 4000);
    } finally {
      setLeavingProject(false);
    }
  }, [leaveProject, tx]);

  const confirmDeleteProject = useCallback(async () => {
    setDeletingProject(true);
    try {
      await deleteProject();
      setDeleteProjectConfirmOpen(false);
    } catch (e) {
      setHeaderNotice(e instanceof Error ? e.message : "プロジェクトの削除に失敗しました");
      window.setTimeout(() => setHeaderNotice(""), 4000);
    } finally {
      setDeletingProject(false);
    }
  }, [deleteProject]);

  const notifyDeletionVoteChanged = useCallback(() => {
    setDeletionVoteRevision((n) => n + 1);
  }, []);

  /** 進行中の提案があれば概要の詳細〜ロードマップ間バナーへ。なければ提案モーダルを開く。 */
  const openDeletionVoteFlow = useCallback(async () => {
    const overviewHref = `/projects/${projectId}/overview`;
    try {
      const state = await fetchDeletionState(projectId, uid);
      if (state.proposal) {
        notifyDeletionVoteChanged();
        setDeleteProjectConfirmOpen(false);
        if (pathname !== overviewHref) {
          router.push(overviewHref);
          window.setTimeout(scrollToDeletionVoteBanner, 350);
        } else {
          scrollToDeletionVoteBanner();
        }
        setHeaderNotice(
          tx(
            "削除の投票は、プロジェクト詳細とロードマップの間に表示されています。",
            "The deletion vote is shown between project details and the roadmap.",
          ),
        );
        window.setTimeout(() => setHeaderNotice(""), 5000);
        return;
      }
    } catch {
      // 取得失敗時は従来どおりモーダルで提案できる
    }
    setDeleteProjectConfirmOpen(true);
  }, [notifyDeletionVoteChanged, pathname, projectId, router, tx, uid]);

  const revealDeletionVoteOnOverview = useCallback(() => {
    const overviewHref = `/projects/${projectId}/overview`;
    notifyDeletionVoteChanged();
    setDeleteProjectConfirmOpen(false);
    setHeaderNotice(
      tx(
        "削除が提案されました。プロジェクト詳細とロードマップの間で賛否を確認できます。",
        "Deletion proposed. Approve or oppose between project details and the roadmap.",
      ),
    );
    window.setTimeout(() => setHeaderNotice(""), 5000);
    if (pathname !== overviewHref) {
      router.push(overviewHref);
      window.setTimeout(scrollToDeletionVoteBanner, 350);
      return;
    }
    scrollToDeletionVoteBanner();
  }, [notifyDeletionVoteChanged, pathname, projectId, router, tx]);

  const saveIssueWork = useCallback(
    async (issueId: string, patch: Partial<IssueWork>) => {
      if (!supabase || !canEdit) return;
      const issue = issues.find((i) => i.id === issueId);
      if (!issue) return;
      const next = mergeWorkPatch(
        {
          genre: issue.genre,
          workspaceText: issue.workspaceText,
          workspaceBoard: issue.workspaceBoard ?? null,
          workFiles: issue.workFiles ?? [],
          attachments: issue.attachments,
          submittedAt: issue.submittedAt ?? null,
          pinnedAt: issue.pinnedAt ?? null,
        },
        patch,
      );
      const updatedAt = new Date().toISOString();
      const status = next.submittedAt ? "done" : issue.status === "done" ? "todo" : issue.status;
      const nextLabels = withPinnedLabel(withGenreLabel(issue.labels, next.genre), next.pinnedAt);
      const row: Record<string, unknown> = {
        description: next.workspaceText,
        labels: nextLabels,
        genre: next.genre,
        workspace_text: next.workspaceText,
        workspace_board_json: next.workspaceBoard,
        work_files_json: next.workFiles,
        attachment_urls: next.attachments,
        submitted_at: next.submittedAt,
        status,
        workflow_json: null,
        updated_at: updatedAt,
      };
      let { error: err } = await supabase.from("project_issues").update(row).eq("id", issueId);
      if (err && /work_files_json|schema cache|42703/i.test(err.message)) {
        delete row.work_files_json;
        row.description = packWorkDescription(next);
        ({ error: err } = await supabase.from("project_issues").update(row).eq("id", issueId));
      }
      if (err && /workspace_board_json|schema cache|42703/i.test(err.message)) {
        delete row.workspace_board_json;
        // 列が無い環境では description の packed JSON にボードを残す
        row.description = packWorkDescription(next);
        ({ error: err } = await supabase.from("project_issues").update(row).eq("id", issueId));
      }
      if (err && /genre|workspace_text|attachment_urls|submitted_at|schema cache|42703/i.test(err.message)) {
        ({ error: err } = await supabase
          .from("project_issues")
          .update({
            description: packWorkDescription(next),
            labels: nextLabels,
            status,
            workflow_json: null,
            updated_at: updatedAt,
          })
          .eq("id", issueId));
      }
      if (err) throw new Error(err.message);
      const newlySubmitted = Boolean(next.submittedAt) && !issue.submittedAt;
      if (newlySubmitted && uid) {
        void notifyProjectMembers(supabase, {
          projectId,
          type: "issue_submitted",
          body: `ミッション「${issue.title}」が提出されました。`,
          excludeUserId: uid,
        });
      }
      setIssues((prev) =>
        prev.map((item) =>
          item.id === issueId
            ? {
                ...item,
                ...next,
                workFiles: next.workFiles,
                submittedAt: next.submittedAt ?? undefined,
                pinnedAt: next.pinnedAt ?? undefined,
                status,
                labels: nextLabels,
                description: next.workspaceText,
                workflow: undefined,
                legacyWorkflow: false,
                updatedAt,
              }
            : item,
        ),
      );
    },
    [canEdit, issues, projectId, uid],
  );

  const deleteIssue = useCallback(
    async (issueId: string) => {
      if (!supabase || !canEdit) return;
      const { error: err } = await supabase.from("project_issues").delete().eq("id", issueId);
      if (err) throw new Error(err.message);
      setIssues((prev) => prev.filter((item) => item.id !== issueId));
    },
    [canEdit],
  );

  const migratedIssueIds = useRef(new Set<string>());
  useEffect(() => {
    if (!canEdit || loading) return;
    const pending = issues.filter((issue) => issue.legacyWorkflow && !migratedIssueIds.current.has(issue.id));
    if (pending.length === 0) return;
    for (const issue of pending) migratedIssueIds.current.add(issue.id);
    void (async () => {
      for (const issue of pending) {
        try {
          await saveIssueWork(issue.id, {
            genre: issue.genre,
            workspaceText: issue.workspaceText,
            attachments: issue.attachments,
            submittedAt: issue.submittedAt ?? null,
          });
        } catch {
          migratedIssueIds.current.delete(issue.id);
        }
      }
    })();
  }, [canEdit, issues, loading, saveIssueWork]);

  const updateIssueWorkflow = useCallback(
    async (issueId: string, workflow: IssueWorkflow) => {
      if (!supabase || !canEdit) return;
      const issue = issues.find((i) => i.id === issueId);
      const baseDesc = issue?.description ?? "";
      const updatedAt = new Date().toISOString();
      const row: Record<string, unknown> = {
        updated_at: updatedAt,
        workflow_json: workflow,
      };
      let nextDescription = baseDesc;
      let { error: err } = await supabase.from("project_issues").update(row).eq("id", issueId);
      if (err?.message?.toLowerCase().includes("workflow_json")) {
        nextDescription = embedWorkflowInDescription(baseDesc, workflow);
        row.description = nextDescription;
        delete row.workflow_json;
        ({ error: err } = await supabase.from("project_issues").update(row).eq("id", issueId));
      }
      if (err) throw new Error(err.message);
      // Avoid full reload — it remounts the sheet and makes typing shake.
      setIssues((prev) =>
        prev.map((i) =>
          i.id === issueId
            ? {
                ...i,
                workflow,
                description: nextDescription,
                updatedAt,
              }
            : i,
        ),
      );
    },
    [canEdit, issues],
  );

  const refreshFeatures = useCallback(async () => {
    if (!supabase) return;
    const loaded = await loadProjectFeatures(supabase, projectId);
    setFeaturesAvailable(loaded.available);
    setFeatures(loaded.features);
    setFeatureLogs(loaded.logs);
  }, [projectId]);

  const syncOverviewFeatureText = useCallback(
    async (nextFeatures: ProjectFeature[]) => {
      if (!supabase || !canEdit) return;
      const genre = overviewGenreFromBusinessType(projectMeta?.business_type);
      const current = parseProjectOverview(projectId, genre, coachingContext.projectOverview ?? null);
      const text = overviewTextFromFeatures(nextFeatures);
      if ((current.fields.features ?? "") === text) return;
      await saveCoachingContext({
        projectOverview: {
          ...current,
          fields: { ...current.fields, features: text },
          updatedAt: new Date().toISOString(),
        },
      });
    },
    [canEdit, coachingContext.projectOverview, projectId, projectMeta?.business_type, saveCoachingContext],
  );

  const addFeature = useCallback(
    async (name: string) => {
      if (!supabase || !canEdit) return;
      if (!canAddActiveFeature(features)) throw new Error("作る予定・作成中・完成は10個までです");
      const order = features.reduce((max, feature) => Math.max(max, feature.order), -1) + 1;
      await insertProjectFeature(supabase, { projectId, name, order });
      await refreshFeatures();
      const loaded = await loadProjectFeatures(supabase, projectId);
      await syncOverviewFeatureText(loaded.features);
    },
    [canEdit, features, projectId, refreshFeatures, syncOverviewFeatureText],
  );

  const editFeature = useCallback(
    async (featureId: string, patch: { name?: string; memo?: string }) => {
      if (!supabase || !canEdit) return;
      const feature = features.find((item) => item.id === featureId);
      if (!feature) return;
      await updateProjectFeature(supabase, feature, patch);
      await refreshFeatures();
      if (patch.name !== undefined) {
        const loaded = await loadProjectFeatures(supabase, projectId);
        await syncOverviewFeatureText(loaded.features);
      }
    },
    [canEdit, features, projectId, refreshFeatures, syncOverviewFeatureText],
  );

  const setFeatureStatus = useCallback(
    async (featureId: string, status: FeatureStatus) => {
      if (!supabase || !canEdit) return;
      const feature = features.find((item) => item.id === featureId);
      if (!feature || feature.status === status) return;
      if (isActiveFeature({ status }) && !isActiveFeature(feature) && !canAddActiveFeature(features)) {
        throw new Error("作る予定・作成中・完成は10個までです");
      }
      await updateProjectFeature(supabase, feature, { status });
      await refreshFeatures();
      const loaded = await loadProjectFeatures(supabase, projectId);
      await syncOverviewFeatureText(loaded.features);
    },
    [canEdit, features, projectId, refreshFeatures, syncOverviewFeatureText],
  );

  const reorderFeatures = useCallback(
    async (orderedIds: string[]) => {
      if (!supabase || !canEdit) return;
      await reorderProjectFeatures(supabase, projectId, orderedIds);
      await refreshFeatures();
    },
    [canEdit, projectId, refreshFeatures],
  );

  const changeFeatureRoute = useCallback(
    async (input: {
      action: "pause" | "drop" | "replace";
      featureId: string;
      reason: string;
      newName?: string;
      existingFeatureId?: string | null;
      choices: Record<string, IssueChoice>;
    }) => {
      if (!supabase || !canEdit) return;
      await applyFeatureRouteChangeRemote(supabase, { projectId, ...input });
      await reload();
    },
    [canEdit, projectId, reload],
  );

  const restorePausedIssue = useCallback(
    async (issueId: string, restoreFeature: boolean) => {
      if (!supabase || !canEdit) return;
      await restorePausedIssueRemote(supabase, projectId, issueId, restoreFeature);
      await reload();
    },
    [canEdit, projectId, reload],
  );

  const value = useMemo(
    () =>
      ({
        projectId,
        loading,
        error,
        project,
        projectMeta,
        projectContext,
        coachingContext,
        phases,
        issues,
        features,
        featureLogs,
        featuresAvailable,
        schedules,
        scheduleSaving,
        uid,
        canEdit,
        isOwner,
        pendingJoinRequestCount,
        refreshPendingJoinRequests,
        deleteProject,
        leaveProject,
        deletionVoteRevision,
        notifyDeletionVoteChanged,
        reload,
        createPhase,
        movePhase,
        resizePhase,
        updateIssueStatus,
        createIssue,
        refreshIssues,
        saveIssueWork,
        deleteIssue,
        saveCoachingContext,
        seedPhasesFromSituation,
        updateIssue,
        addFeature,
        editFeature,
        setFeatureStatus,
        reorderFeatures,
        changeFeatureRoute,
        restorePausedIssue,
        updateIssueWorkflow,
        completeIssue,
        setProjectCompletionDate,
        createSchedule,
        deleteSchedule,
        registerBackHandler,
        goBack,
      }) satisfies Ctx,
    [
      projectId,
      loading,
      error,
      project,
      projectMeta,
      projectContext,
      coachingContext,
      phases,
      issues,
      features,
      featureLogs,
      featuresAvailable,
      schedules,
      scheduleSaving,
      uid,
      canEdit,
      isOwner,
      pendingJoinRequestCount,
      refreshPendingJoinRequests,
      deleteProject,
      leaveProject,
      deletionVoteRevision,
      notifyDeletionVoteChanged,
      reload,
      createPhase,
      movePhase,
      resizePhase,
      updateIssueStatus,
      createIssue,
      refreshIssues,
      saveIssueWork,
      deleteIssue,
      saveCoachingContext,
      seedPhasesFromSituation,
      updateIssue,
      addFeature,
      editFeature,
      setFeatureStatus,
      reorderFeatures,
      changeFeatureRoute,
      restorePausedIssue,
      updateIssueWorkflow,
      completeIssue,
      setProjectCompletionDate,
      createSchedule,
      deleteSchedule,
      registerBackHandler,
      goBack,
    ],
  );

  const isCoachChat = pathname === `/projects/${projectId}/coach` || pathname?.startsWith(`/projects/${projectId}/coach/`);
  const isRecruitPage =
    pathname === `/projects/${projectId}/recruit` || pathname?.startsWith(`/projects/${projectId}/recruit/`);
  /** ロードマップ編集（/roadmap/templates は除く）はヘッダー・タブなし */
  const isRoadmapEditPage = Boolean(pathname?.match(/^\/projects\/[^/]+\/roadmap\/?$/));
  /** 投票（作成・詳細）はヘッダーなし（戻るは画面側の固定ボタン） */
  const isVotePage = Boolean(pathname?.match(/^\/projects\/[^/]+\/ideas(?:\/|$)/));
  const isVoteCreatePage = Boolean(pathname?.match(/^\/projects\/[^/]+\/ideas\/new\/?$/));
  /** 課題タブはヘッダーなし */
  const isIssuesPage = Boolean(pathname?.match(/^\/projects\/[^/]+\/issues(?:\/|$)/));
  /**
   * 概要とミッションは、保存後の再読み込み中も画面を残す。
   * 消して作り直すと、達成のお祝いや「次のステップを決める」などのシートが出る前に消えてしまう。
   */
  const keepWhileReloading =
    project?.id === projectId &&
    (isIssuesPage || Boolean(pathname?.match(/^\/projects\/[^/]+(?:\/overview)?\/?$/)));
  /** 活動（オーバーフローメニュー）はヘッダー・タブなし（戻るは画面側） */
  const isActivityPage = Boolean(pathname?.match(/^\/projects\/[^/]+\/activity\/?$/));
  const isMembersPage = Boolean(pathname?.match(/^\/projects\/[^/]+\/members\/?$/));
  const isSchedulePage = Boolean(pathname?.match(/^\/projects\/[^/]+\/schedule\/?$/));
  const isSettingsPage = Boolean(pathname?.match(/^\/projects\/[^/]+\/settings\/?$/));
  const isInvitePage = Boolean(pathname?.match(/^\/projects\/[^/]+\/invite\/?$/));
  const isOverflowPanelPage =
    isActivityPage || isMembersPage || isSchedulePage || isSettingsPage || isInvitePage;
  const isImmersivePage =
    isCoachChat ||
    isRecruitPage ||
    isRoadmapEditPage ||
    isVotePage ||
    isIssuesPage ||
    isOverflowPanelPage;

  useEffect(() => {
    if (project?.id && project.name) rememberLastProject(project.id, project.name);
  }, [project?.id, project?.name]);

  /** ゴール sticky の top 用にヘッダー実高さを CSS 変数へ */
  useLayoutEffect(() => {
    if (isImmersivePage) return;
    const header = workspaceHeaderRef.current;
    if (!header) return;
    const sync = () => {
      // transform で退避中でもレイアウト高さを使う
      document.documentElement.style.setProperty(
        "--project-workspace-header-offset",
        `${Math.ceil(header.offsetHeight)}px`,
      );
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(header);
    window.addEventListener("resize", sync);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", sync);
    };
  }, [isImmersivePage]);

  return (
    <WorkspaceCtx.Provider value={value}>
      <CubeExpandArrivalVeil />
      <div
        className={`min-h-[100dvh] text-[#1A1A1A] ${
          isIssuesPage
            ? "bg-[#FAFAFA]"
            : isImmersivePage
              ? "bg-white"
              : "bg-[#FAFAFA]"
        }`}
      >
        {isCoachChat || isRoadmapEditPage || isVotePage || isIssuesPage || isRecruitPage || isOverflowPanelPage ? null : (
        <header
          ref={workspaceHeaderRef}
          className="project-workspace-header sticky top-0 z-[100] isolate bg-transparent px-3 py-1.5 transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-4"
        >
          <div className="mx-auto max-w-3xl">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                {loading && !project ? (
                  <div className="flex items-center gap-2 px-1 py-1" aria-busy="true" aria-label="Loading">
                    <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                    <Skeleton className="h-4 w-28" />
                  </div>
                ) : (
                  <ProjectWorkspaceSwitcher
                    projectId={projectId}
                    projectName={project?.name ?? tx("プロジェクト", "Project")}
                    thumbnailUrl={projectMeta?.thumbnail_url}
                    icon={project?.icon}
                  />
                )}
              </div>
              <div className="pointer-events-auto relative z-[110] flex shrink-0 items-center gap-0.5">
                <ProjectWorkspaceNoticeBell userId={uid} projectId={projectId} disabled={!project} />
                <div className="relative" ref={actionMenuRef}>
                <button
                  type="button"
                  disabled={!project}
                  className={`relative inline-flex h-9 w-9 items-center justify-center rounded-full shadow-sm ring-1 ring-zinc-200/70 transition disabled:opacity-50 ${
                    actionMenuOpen
                      ? "bg-[#EEF0FF] text-[#5E6AD2] ring-[#C7CBFF]"
                      : "bg-white/95 text-[#374151] hover:bg-zinc-50"
                  }`}
                  aria-label={
                    pendingJoinRequestCount > 0
                      ? tx(
                          `その他のメニュー（参加申請 ${pendingJoinRequestCount}件）`,
                          `More (${pendingJoinRequestCount} join requests)`,
                        )
                      : tx("その他のメニュー", "More")
                  }
                  aria-haspopup="menu"
                  aria-expanded={actionMenuOpen}
                  onClick={() => {
                    setActionMenuOpen((v) => {
                      const next = !v;
                      if (next) void refreshPendingJoinRequests();
                      return next;
                    });
                  }}
                >
                  <MoreHorizontal className="h-5 w-5" aria-hidden />
                  {pendingJoinRequestCount > 0 ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
                      {pendingJoinRequestCount > 9 ? "9+" : pendingJoinRequestCount}
                    </span>
                  ) : null}
                </button>
                {actionMenuOpen ? (
                  <div
                    role="menu"
                    className="absolute right-0 top-[calc(100%+6px)] z-[120] w-56 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white py-1 shadow-lg"
                  >
                    <button type="button" role="menuitem" className="flex w-full items-center gap-3 px-4 py-3 text-left text-[14px] font-medium text-[#1A1A1A] transition hover:bg-[#F7F8F8]" onClick={() => {
                      setActionMenuOpen(false);
                      router.push(`/projects/${projectId}/schedule`);
                    }}>
                      <Calendar className="h-4 w-4 text-[#6B7280]" aria-hidden />
                      {tx("カレンダー", "Calendar")}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="flex w-full items-center gap-3 px-4 py-3 text-left text-[14px] font-medium text-[#1A1A1A] transition hover:bg-[#F7F8F8]"
                      onClick={() => {
                        setActionMenuOpen(false);
                        router.push(`/projects/${projectId}/members`);
                      }}
                    >
                      <Users className="h-4 w-4 shrink-0 text-[#6B7280]" aria-hidden />
                      <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                        {tx("メンバー", "Members")}
                        {pendingJoinRequestCount > 0 ? (
                          <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
                            {pendingJoinRequestCount > 9 ? "9+" : pendingJoinRequestCount}
                          </span>
                        ) : null}
                      </span>
                    </button>
                    {canEdit ? (
                      <button
                        type="button"
                        role="menuitem"
                        className="flex w-full items-center gap-3 px-4 py-3 text-left text-[14px] font-medium text-[#1A1A1A] transition hover:bg-[#F7F8F8]"
                        onClick={() => {
                          setActionMenuOpen(false);
                          router.push(`/projects/${projectId}/invite`);
                        }}
                      >
                        <UserPlus className="h-4 w-4 text-[#6B7280]" aria-hidden />
                        {tx("メンバーを招待", "Invite members")}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      role="menuitem"
                      className="flex w-full items-center gap-3 px-4 py-3 text-left text-[14px] font-medium text-[#1A1A1A] transition hover:bg-[#F7F8F8]"
                      onClick={() => {
                        setActionMenuOpen(false);
                        router.push(`/projects/${projectId}/recruit`);
                      }}
                    >
                      <Megaphone className="h-4 w-4 text-[#6B7280]" aria-hidden />
                      {tx("募集", "Recruit")}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="flex w-full items-center gap-3 px-4 py-3 text-left text-[13px] font-medium text-[#1A1A1A] transition hover:bg-[#F7F8F8]"
                      onClick={() => {
                        setActionMenuOpen(false);
                        router.push(`/projects/${projectId}/activity`);
                      }}
                    >
                      <Radio className="h-4 w-4 text-[#6B7280]" aria-hidden />
                      {tx("活動", "Activity")}
                    </button>
                    <div className="my-1 border-t border-[#F1F3F5]" aria-hidden />
                    <button
                      type="button"
                      role="menuitem"
                      className="flex w-full items-center gap-3 px-4 py-3 text-left text-[13px] font-medium text-[#1A1A1A] transition hover:bg-[#F7F8F8]"
                      onClick={() => {
                        setActionMenuOpen(false);
                        router.push(`/projects/${projectId}/settings`);
                      }}
                    >
                      <Settings className="h-4 w-4 text-[#6B7280]" aria-hidden />
                      {tx("プロジェクト設定", "Project settings")}
                    </button>
                    {project ? (
                      <>
                        <div className="my-1 border-t border-[#F1F3F5]" aria-hidden />
                        <button
                          type="button"
                          role="menuitem"
                          className="flex w-full items-center gap-3 px-4 py-3 text-left text-[13px] font-semibold text-rose-700 transition hover:bg-rose-50"
                          onClick={() => {
                            setActionMenuOpen(false);
                            setLeaveDialogOpen(true);
                          }}
                        >
                          <LogOut className="h-4 w-4" aria-hidden />
                          {tx("プロジェクトを脱退", "Leave project")}
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          disabled={deletingProject}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left text-[13px] font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                          onClick={() => {
                            setActionMenuOpen(false);
                            void openDeletionVoteFlow();
                          }}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                          {tx("プロジェクト削除…", "Delete project…")}
                        </button>
                      </>
                    ) : null}
                  </div>
                ) : null}
                </div>
              </div>
            </div>
          </div>
          {headerNotice ? (
            <p className="mx-auto mt-2 max-w-6xl text-center text-[12px] font-medium text-[#5E6AD2]" role="status">
              {headerNotice}
            </p>
          ) : null}
        </header>
        )}
        <div
          className={
            isCoachChat || isRoadmapEditPage || isVotePage || isIssuesPage || isRecruitPage || isOverflowPanelPage
              ? "min-h-[100dvh]"
              : "min-h-[calc(100dvh-3.75rem)]"
          }
        >
          <main
            className={`project-workspace-main min-w-0 ${
              isIssuesPage
                ? "bg-[#FAFAFA]"
                : "bg-white"
            } ${
              isCoachChat
                ? "h-[calc(100dvh-var(--bottom-nav-clearance))]"
                : isRoadmapEditPage || isVotePage || isIssuesPage || isRecruitPage || isOverflowPanelPage
                  ? "min-h-[100dvh]"
                  : ""
            }`}
          >
            <div
              className={
                isCoachChat
                  ? "h-full"
                  : isOverflowPanelPage
                    ? "min-h-[100dvh] w-full"
                    : isVoteCreatePage
                      ? "mx-auto max-w-lg px-4 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))]"
                      : isVotePage
                        ? "mx-auto max-w-2xl px-4 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))]"
                        : isIssuesPage || isRecruitPage
                          ? "mx-auto max-w-3xl px-4 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))]"
                          : isRoadmapEditPage
                            ? "mx-auto max-w-6xl px-4 pb-4 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-6"
                            : "mx-auto max-w-6xl px-4 py-4 md:px-6 md:py-5"
              }
            >
              {error && !isCoachChat && !isOverflowPanelPage ? (
                <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  {error}
                </div>
              ) : null}
              {loading && !error && !isCoachChat && !isOverflowPanelPage && !keepWhileReloading ? <WorkspacePageSkeleton /> : null}
              {!loading || isCoachChat || isOverflowPanelPage || keepWhileReloading || error ? children : null}
            </div>
          </main>
        </div>

        <LeaveProjectDialog
          open={leaveDialogOpen}
          projectId={projectId}
          isOwner={isOwner}
          members={project?.members ?? []}
          currentUserId={uid}
          onClose={() => setLeaveDialogOpen(false)}
        />

        <ProjectDeleteVotePanel
          open={deleteProjectConfirmOpen && Boolean(project)}
          projectId={projectId}
          projectName={project?.name ?? ""}
          uid={uid}
          isOwner={isOwner}
          deleting={deletingProject}
          onClose={() => setDeleteProjectConfirmOpen(false)}
          onProposed={revealDeletionVoteOnOverview}
          onVoteChanged={notifyDeletionVoteChanged}
          onFinalizeDelete={async () => {
            await confirmDeleteProject();
          }}
        />
      </div>
    </WorkspaceCtx.Provider>
  );
}
