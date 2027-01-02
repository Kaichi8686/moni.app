import type { SupabaseClient } from "@supabase/supabase-js";
import { createWorkFileId } from "@/lib/workspace/issueWorkFiles";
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

/**
 * メモのファイルに並ぶドキュメントを1つ用意する。すでにあればそれを返し、なければ作る。
 * 作ったら id を覚えさせ（remember）、メモのファイルにも載せる。
 */
export async function ensureMemoDocument(input: {
  client: SupabaseClient;
  projectId: string;
  uid: string;
  existingId?: string;
  title: string;
  buildContent: () => string;
  memos?: Record<string, GenreMemoEntry>;
  remember: (patch: { documentId?: string; genreMemos?: Record<string, GenreMemoEntry> }) => Promise<void>;
}): Promise<string> {
  let id = "";
  if (input.existingId && (await documentExists(input.client, input.projectId, input.existingId))) {
    id = input.existingId;
  } else {
    const { data, error } = await input.client
      .from("project_documents")
      .insert({
        project_id: input.projectId,
        title: input.title,
        content: input.buildContent(),
        updated_by: input.uid,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    id = typeof data?.id === "string" ? data.id : "";
    if (!id) throw new Error("ドキュメントを作れませんでした");
  }

  const files = getProjectMemoFiles(input.memos);
  const listed = files.some((file) => file.kind === "doc" && file.refId === id);
  const patch: { documentId?: string; genreMemos?: Record<string, GenreMemoEntry> } = {};
  if (input.existingId !== id) patch.documentId = id;
  if (!listed) {
    patch.genreMemos = upsertProjectMemoFiles(input.memos, [
      ...files,
      { id: createWorkFileId(), kind: "doc", title: input.title, refId: id, updatedAt: new Date().toISOString() },
    ]);
  }
  if (patch.documentId || patch.genreMemos) await input.remember(patch);
  return id;
}
