"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { resolveProjectBrief } from "@/lib/projects/projectBrief";
import { ensureRoadmapSummaryDocument } from "@/lib/roadmap/ensureRoadmapSummary";
import { canStartRoadmapSummary, roadmapSummaryHref } from "@/lib/roadmap/roadmapSummary";
import { supabase } from "@/lib/supabase";

/** ロードマップの最後に、こなした課題をドキュメントへまとめる */
export function useRoadmapSummary() {
  const { tx } = useI18n();
  const router = useRouter();
  const { project, projectId, issues, phases, uid, canEdit, coachingContext, saveCoachingContext } =
    useProjectWorkspace();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const brief = resolveProjectBrief({ coachingContext, description: project?.description });
  const summaryId = coachingContext.roadmapSummaryDocumentId;
  const ready = useMemo(() => canStartRoadmapSummary({ phases, issues }), [issues, phases]);
  const visible = Boolean(summaryId) || (canEdit && ready);

  async function openSummary(): Promise<boolean> {
    if (busy) return false;
    setError("");
    if (!canEdit) {
      if (!summaryId) return false;
      router.push(roadmapSummaryHref(projectId, summaryId));
      return true;
    }
    if (!supabase || !uid) {
      setError(tx("ドキュメントを作るにはログインが必要です", "Sign in to write the document"));
      return false;
    }
    setBusy(true);
    try {
      const id = await ensureRoadmapSummaryDocument({
        client: supabase,
        projectId,
        uid,
        existingId: summaryId,
        summary: {
          projectName: project?.name ?? "",
          goal: brief.projectGoal,
          phases,
          issues,
        },
        memos: coachingContext.genreMemos,
        saveCoachingContext,
      });
      router.push(roadmapSummaryHref(projectId, id));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("まとめを開けませんでした", "Couldn’t open the summary"));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return {
    visible,
    exists: Boolean(summaryId),
    busy,
    error,
    canEdit,
    openSummary,
  };
}
