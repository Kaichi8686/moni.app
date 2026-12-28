import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildRoadmapSummaryHtml,
  ROADMAP_SUMMARY_TITLE,
  type RoadmapSummaryInput,
} from "@/lib/roadmap/roadmapSummary";
import {
  createWorkFileId,
} from "@/lib/workspace/issueWorkFiles";
import {
  getProjectMemoFiles,
  upsertProjectMemoFiles,
  type GenreMemoEntry,
} from "@/lib/workspace/genreMemos";

async function documentExists(client: SupabaseClient, projectId: string, documentId: string): Promise<boolean> {
  const { data, error } = await client
    .from("project_documents")
    .select("id")
    .eq("project_id", projectId)
    .eq("id", documentId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data?.id);
}

async function rememberSummary(
  documentId: string,
  existingId: string | undefined,
  memos: Record<string, GenreMemoEntry> | undefined,
  saveCoachingContext: (patch: {
    roadmapSummaryDocumentId?: string;
    genreMemos?: Record<string, GenreMemoEntry>;
  }) => Promise<void>,
) {
  const files = getProjectMemoFiles(memos);
  const already = files.some((file) => file.kind === "doc" && file.refId === documentId);
  const patch: {
    roadmapSummaryDocumentId?: string;
    genreMemos?: Record<string, GenreMemoEntry>;
  } = {};
  if (existingId !== documentId) patch.roadmapSummaryDocumentId = documentId;
  if (!already) {
    patch.genreMemos = upsertProjectMemoFiles(memos, [
      ...files,
      {
        id: createWorkFileId(),
        kind: "doc",
        title: ROADMAP_SUMMARY_TITLE,
        refId: documentId,
        updatedAt: new Date().toISOString(),
      },
    ]);
  }
  if (patch.roadmapSummaryDocumentId || patch.genreMemos) await saveCoachingContext(patch);
}

/** まとめのドキュメントを用意する。すでにあればそれを開き、なければやってきたことを入れて作る */
export async function ensureRoadmapSummaryDocument(input: {
  client: SupabaseClient;
  projectId: string;
  uid: string;
  existingId?: string;
  summary: RoadmapSummaryInput;
  memos?: Record<string, GenreMemoEntry>;
  saveCoachingContext: (patch: {
    roadmapSummaryDocumentId?: string;
    genreMemos?: Record<string, GenreMemoEntry>;
  }) => Promise<void>;
}): Promise<string> {
  if (input.existingId && (await documentExists(input.client, input.projectId, input.existingId))) {
    await rememberSummary(input.existingId, input.existingId, input.memos, input.saveCoachingContext);
    return input.existingId;
  }

  const { data, error } = await input.client
    .from("project_documents")
    .insert({
      project_id: input.projectId,
      title: ROADMAP_SUMMARY_TITLE,
      content: buildRoadmapSummaryHtml(input.summary),
      updated_by: input.uid,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  const id = typeof data?.id === "string" ? data.id : "";
  if (!id) throw new Error("まとめのドキュメントを作れませんでした");
  await rememberSummary(id, input.existingId, input.memos, input.saveCoachingContext);
  return id;
}
