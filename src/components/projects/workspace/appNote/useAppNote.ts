"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { resolveProjectBrief } from "@/lib/projects/projectBrief";
import { APP_NOTE_TITLE, buildAppNoteHtml } from "@/lib/appNote/appNote";
import { roadmapSummaryHref } from "@/lib/roadmap/roadmapSummary";
import { ensureMemoDocument } from "@/lib/workspace/ensureMemoDocument";
import { supabase } from "@/lib/supabase";

/** アプリについて自分でまとめるドキュメントを開く（なければ作る） */
export function useAppNote() {
  const { tx } = useI18n();
  const router = useRouter();
  const { project, projectId, uid, canEdit, coachingContext, saveCoachingContext } = useProjectWorkspace();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const noteId = coachingContext.appNoteDocumentId;
  const brief = resolveProjectBrief({ coachingContext, description: project?.description });

  async function openNote() {
    if (busy) return;
    setError("");
    if (!canEdit) {
      if (noteId) router.push(roadmapSummaryHref(projectId, noteId));
      return;
    }
    if (!supabase || !uid) {
      setError(tx("ドキュメントを作るにはログインが必要です", "Sign in to write the document"));
      return;
    }
    setBusy(true);
    try {
      const id = await ensureMemoDocument({
        client: supabase,
        projectId,
        uid,
        existingId: noteId,
        title: APP_NOTE_TITLE,
        buildContent: () => buildAppNoteHtml({ projectName: project?.name ?? "", goal: brief.projectGoal }),
        memos: coachingContext.genreMemos,
        remember: ({ documentId, genreMemos }) =>
          saveCoachingContext({ appNoteDocumentId: documentId, genreMemos }),
      });
      router.push(roadmapSummaryHref(projectId, id));
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("まとめを開けませんでした", "Couldn’t open the note"));
    } finally {
      setBusy(false);
    }
  }

  return { visible: canEdit || Boolean(noteId), exists: Boolean(noteId), busy, error, openNote };
}
