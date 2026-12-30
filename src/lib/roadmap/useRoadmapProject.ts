"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { addDays } from "date-fns";
import { supabase } from "@/lib/supabase";
import { buildPhasesFromTemplate } from "@/lib/roadmap/phaseTemplates";
import {
  nestPhasesWithTasks,
  parseRoadmapBusinessType,
  type PhaseRowDb,
  type PhaseTaskRowDb,
} from "@/lib/roadmap/mapRows";
import type { PhaseStatus, PhaseTask, RoadmapBusinessType, RoadmapPhase, RoadmapProjectMeta } from "@/lib/roadmap/types";
import { phaseOrderChanges } from "@/lib/roadmap/reorderRoad";
import { logRoadmapPhaseAchievedActivity } from "@/lib/projects/projectActivity";
import { notifyProjectMembers } from "@/lib/projects/workspaceNotifications";
import { OFFICE_POINTS_ROADMAP_ACHIEVED } from "@/lib/project-office/constants";
import { recordUserActivity } from "@/lib/gamification/recordUserActivity";
import { awardOfficePoints } from "@/lib/project-office/store";

function isMissingTable(err: { message?: string } | null): boolean {
  const m = (err?.message ?? "").toLowerCase();
  return m.includes("does not exist") || m.includes("42p01") || m.includes("phase_tasks");
}

export function useRoadmapProject(projectId: string) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [project, setProject] = useState<RoadmapProjectMeta | null>(null);
  const [phases, setPhases] = useState<RoadmapPhase[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [uid, setUid] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);

  const reload = useCallback(async () => {
    if (!supabase) {
      setError("Supabase が未設定です。");
      setLoading(false);
      return;
    }
    // 初回以外は loading を立てず、達成直後に一覧が古い状態へ戻らないようにする
    if (!hasLoadedRef.current) setLoading(true);
    setError("");
    try {
      const client = supabase;
      const { data: session } = await client.auth.getSession();
      const userId = session?.session?.user.id ?? null;
      setUid(userId);

      const { data: prow, error: perr } = await client.from("projects").select("*").eq("id", projectId).single();
      if (perr || !prow) {
        setError(perr?.message ?? "プロジェクトを読み込めませんでした。");
        setProject(null);
        setPhases([]);
        return;
      }

      const row = prow as Record<string, unknown>;
      const ownerId = String(row.owner_id);
      const { data: mem } = await client.from("project_members").select("user_id,role").eq("project_id", projectId);
      const member = userId ? (mem ?? []).find((m) => m.user_id === userId) : undefined;
      setCanEdit(Boolean(userId && (ownerId === userId || member)));

      setProject({
        id: projectId,
        name: String(row.name),
        description: String(row.description ?? ""),
        roadmapBusinessType: parseRoadmapBusinessType(row.roadmap_business_type as string | undefined),
        startDate: (row.start_date as string) ?? undefined,
        targetDate: (row.target_date as string) ?? undefined,
      });

      const { data: ph, error: phErr } = await client
        .from("project_phases")
        .select("*")
        .eq("project_id", projectId)
        .order("order", { ascending: true });

      if (phErr) {
        if (isMissingTable(phErr)) {
          setError("ロードマップ用DBが未適用です。Supabase で apply_linear_workspace.sql と apply_roadmap_phase_tasks.sql を実行してください。");
        } else {
          setError(phErr.message);
        }
        setPhases([]);
        return;
      }

      const { data: tasks, error: tErr } = await client.from("phase_tasks").select("*").eq("project_id", projectId);
      if (tErr && isMissingTable(tErr)) {
        setPhases(nestPhasesWithTasks((ph ?? []) as PhaseRowDb[], []));
        return;
      }

      setPhases(nestPhasesWithTasks((ph ?? []) as PhaseRowDb[], (tasks ?? []) as PhaseTaskRowDb[]));
    } finally {
      hasLoadedRef.current = true;
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    hasLoadedRef.current = false;
    void reload();
  }, [reload]);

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
    [canEdit, phases, reload],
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
    [canEdit, phases, reload],
  );

  const updatePhase = useCallback(
    async (
      phaseId: string,
      patch: Partial<{
        title: string;
        goal: string;
        description: string;
        status: PhaseStatus;
        startDate: string;
        endDate: string;
        icon: string;
      }>,
    ) => {
      if (!supabase) throw new Error("Supabase に接続できません");
      if (!canEdit) throw new Error("編集権限がありません");
      const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (patch.title !== undefined) row.title = patch.title.trim();
      if (patch.goal !== undefined) row.goal = patch.goal.trim();
      if (patch.description !== undefined) row.description = patch.description.trim();
      if (patch.status !== undefined) row.status = patch.status;
      if (patch.startDate !== undefined) row.start_date = new Date(patch.startDate).toISOString();
      if (patch.endDate !== undefined) row.end_date = new Date(patch.endDate).toISOString();
      if (patch.icon !== undefined) row.icon = patch.icon.trim() || "star";
      const { error: err } = await supabase.from("project_phases").update(row).eq("id", phaseId);
      if (err) {
        // icon 列未適用でも黙って捨てると「編集したのに戻る」ように見えるので明示エラーにする
        if (patch.icon !== undefined && /icon|column|schema cache|42703/i.test(err.message)) {
          throw new Error(
            "ステップの絵を保存できません。Supabase で apply_roadmap_phase_icon.sql を実行してください。",
          );
        }
        throw new Error(err.message);
      }
      const prevPhase = phases.find((phase) => phase.id === phaseId);
      if (patch.status === "completed" && prevPhase && prevPhase.status !== "completed") {
        const title = (patch.title !== undefined ? patch.title.trim() : prevPhase.title) || "ロードマップ";
        if (uid) {
          void logRoadmapPhaseAchievedActivity(supabase, {
            projectId,
            userId: uid,
            phaseTitle: title,
          });
          void recordUserActivity(supabase, uid).catch(() => undefined);
        }
        void notifyProjectMembers(supabase, {
          projectId,
          type: "roadmap_achieved",
          body: `ロードマップ「${title}」が達成されました。`,
          excludeUserId: uid,
        });
        void awardOfficePoints(supabase, projectId, OFFICE_POINTS_ROADMAP_ACHIEVED).catch(
          () => undefined,
        );
      }
      // reload 前にローカルへ反映（シートが一瞬閉じたりアイコンが戻って見えないのを防ぐ）
      setPhases((prev) =>
        prev.map((phase) => {
          if (phase.id !== phaseId) return phase;
          return {
            ...phase,
            title: patch.title !== undefined ? patch.title.trim() : phase.title,
            goal: patch.goal !== undefined ? patch.goal.trim() : phase.goal,
            description:
              patch.description !== undefined ? patch.description.trim() : phase.description,
            status: patch.status !== undefined ? patch.status : phase.status,
            startDate: patch.startDate !== undefined ? patch.startDate : phase.startDate,
            endDate: patch.endDate !== undefined ? patch.endDate : phase.endDate,
            icon: patch.icon !== undefined ? patch.icon.trim() || "star" : phase.icon,
          };
        }),
      );
      await reload();
    },
    [canEdit, phases, projectId, reload, uid],
  );

  /** 渡したステップだけを、その順に並べ替える（ほかの位置は変えない） */
  const reorderPhases = useCallback(
    async (nextIds: string[]) => {
      if (!supabase) throw new Error("Supabase に接続できません");
      if (!canEdit) throw new Error("編集権限がありません");
      const client = supabase;
      const changes = phaseOrderChanges(phases, nextIds);
      if (changes.length === 0) return;
      const orderOf = new Map(changes.map((change) => [change.id, change.order]));
      setPhases((prev) => prev.map((phase) => ({ ...phase, order: orderOf.get(phase.id) ?? phase.order })));
      const updatedAt = new Date().toISOString();
      const results = await Promise.all(
        changes.map(({ id, order }) =>
          client.from("project_phases").update({ order, updated_at: updatedAt }).eq("id", id),
        ),
      );
      await reload();
      const failed = results.find((result) => result.error)?.error;
      if (failed) throw new Error(failed.message);
    },
    [canEdit, phases, reload],
  );

  const deletePhase = useCallback(
    async (phaseId: string) => {
      if (!supabase || !canEdit) return;
      const { error: err } = await supabase.from("project_phases").delete().eq("id", phaseId);
      if (err) throw new Error(err.message);
      await reload();
    },
    [canEdit, reload],
  );

  const createPhase = useCallback(
    async (input: {
      title: string;
      goal?: string;
      description?: string;
      startDate: string;
      endDate: string;
      status?: PhaseStatus;
      icon?: string;
      /** 横置きの親マス */
      sideOf?: string | null;
      /** -1 左 / 1 右（sideOf があるとき） */
      lane?: number | null;
    }) => {
      if (!supabase) throw new Error("Supabase に接続できません");
      if (!canEdit) throw new Error("編集権限がありません");
      const maxOrder = phases.reduce((m, p) => Math.max(m, p.order), -1);
      const base: Record<string, unknown> = {
        project_id: projectId,
        title: input.title.trim(),
        goal: (input.goal ?? "").trim(),
        description: (input.description ?? "").trim(),
        start_date: input.startDate,
        end_date: input.endDate,
        status: input.status ?? "planned",
        color: "amber",
        order: maxOrder + 1,
      };
      if (input.sideOf) {
        base.side_of = input.sideOf;
        base.lane = input.lane === -1 || input.lane === 1 ? input.lane : 1;
      }
      const withIcon = { ...base, icon: (input.icon ?? "star").trim() || "star" };
      let insertedId: string | null = null;
      {
        const { data, error: err } = await supabase
          .from("project_phases")
          .insert(withIcon)
          .select("id")
          .single();
        if (err && /icon/i.test(err.message)) {
          const fallback = await supabase.from("project_phases").insert(base).select("id").single();
          if (fallback.error && input.sideOf && /side_of|lane|column|schema cache|42703/i.test(fallback.error.message)) {
            throw new Error(
              "横のステップを保存できません。Supabase で apply_roadmap_phase_side.sql を実行してください。",
            );
          }
          if (fallback.error) throw new Error(fallback.error.message);
          insertedId = typeof fallback.data?.id === "string" ? fallback.data.id : null;
        } else if (err && input.sideOf && /side_of|lane|column|schema cache|42703/i.test(err.message)) {
          throw new Error(
            "横のステップを保存できません。Supabase で apply_roadmap_phase_side.sql を実行してください。",
          );
        } else if (err) {
          throw new Error(err.message);
        } else {
          insertedId = typeof data?.id === "string" ? data.id : null;
        }
      }
      await reload();
      return insertedId;
    },
    [canEdit, phases, projectId, reload],
  );

  const bulkCreateFromTemplate = useCallback(
    async (businessType: RoadmapBusinessType) => {
      if (!supabase || !canEdit) return;
      const start = project?.startDate ? new Date(project.startDate) : new Date();
      const maxOrder = phases.reduce((m, p) => Math.max(m, p.order), -1);
      const rows = buildPhasesFromTemplate(projectId, businessType, start).map((row, i) => ({
        ...row,
        order: maxOrder + 1 + i,
        status: phases.length === 0 && i === 0 ? row.status : "planned",
      }));
      const { error: err } = await supabase.from("project_phases").insert(rows);
      if (err) throw new Error(err.message);
      await supabase.from("projects").update({ roadmap_business_type: businessType }).eq("id", projectId);
      await reload();
    },
    [canEdit, project, projectId, phases, reload],
  );

  const bulkCreatePhases = useCallback(
    async (
      items: Array<{ title: string; goal?: string; description?: string; startDate: string; endDate: string }>,
      businessType?: RoadmapBusinessType,
    ) => {
      if (!supabase || !canEdit || items.length === 0) return;
      const maxOrder = phases.reduce((m, p) => Math.max(m, p.order), -1);
      const COLORS = ["purple", "blue", "green", "amber", "red"];
      const rows = items.map((item, i) => ({
        project_id: projectId,
        title: item.title.trim(),
        goal: (item.goal ?? "").trim(),
        description: (item.description ?? "").trim(),
        status: phases.length === 0 && i === 0 ? "in_progress" : "planned",
        start_date: new Date(item.startDate).toISOString(),
        end_date: new Date(item.endDate).toISOString(),
        color: COLORS[(maxOrder + 1 + i) % COLORS.length],
        order: maxOrder + 1 + i,
      }));
      const { error: err } = await supabase.from("project_phases").insert(rows);
      if (err) throw new Error(err.message);
      if (businessType) {
        await supabase.from("projects").update({ roadmap_business_type: businessType }).eq("id", projectId);
      }
      await reload();
    },
    [canEdit, phases, projectId, reload],
  );

  const createTask = useCallback(
    async (phaseId: string, title: string) => {
      if (!supabase || !canEdit) return;
      const { error: err } = await supabase.from("phase_tasks").insert({
        project_id: projectId,
        phase_id: phaseId,
        title: title.trim(),
        status: "todo",
        priority: "medium",
        is_today: false,
      });
      if (err) throw new Error(err.message);
      await reload();
    },
    [canEdit, projectId, reload],
  );

  const updateTask = useCallback(
    async (taskId: string, patch: Partial<{ title: string; status: PhaseTask["status"]; isToday: boolean; priority: PhaseTask["priority"] }>) => {
      if (!supabase || !canEdit) return;
      const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (patch.title !== undefined) row.title = patch.title.trim();
      if (patch.status !== undefined) row.status = patch.status;
      if (patch.isToday !== undefined) row.is_today = patch.isToday;
      if (patch.priority !== undefined) row.priority = patch.priority;
      const { error: err } = await supabase.from("phase_tasks").update(row).eq("id", taskId);
      if (err) throw new Error(err.message);
      await reload();
    },
    [canEdit, reload],
  );

  const toggleTaskToday = useCallback(
    async (taskId: string, next: boolean) => {
      if (!supabase || !canEdit) return;
      if (next) {
        await supabase.from("phase_tasks").update({ is_today: false }).eq("project_id", projectId).eq("is_today", true);
      }
      const { error: err } = await supabase.from("phase_tasks").update({ is_today: next, updated_at: new Date().toISOString() }).eq("id", taskId);
      if (err) throw new Error(err.message);
      await reload();
    },
    [canEdit, projectId, reload],
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (!supabase || !canEdit) return;
      const { error: err } = await supabase.from("phase_tasks").delete().eq("id", taskId);
      if (err) throw new Error(err.message);
      await reload();
    },
    [canEdit, reload],
  );

  return {
    loading,
    error,
    project,
    phases,
    canEdit,
    uid,
    reload,
    movePhase,
    resizePhase,
    updatePhase,
    reorderPhases,
    deletePhase,
    createPhase,
    bulkCreateFromTemplate,
    bulkCreatePhases,
    createTask,
    updateTask,
    toggleTaskToday,
    deleteTask,
  };
}
