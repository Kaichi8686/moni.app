import type { SupabaseClient } from "@supabase/supabase-js";
import {
  buildRoadmapSummaryHtml,
  ROADMAP_SUMMARY_TITLE,
  type RoadmapSummaryInput,
} from "@/lib/roadmap/roadmapSummary";
import { ensureMemoDocument } from "@/lib/workspace/ensureMemoDocument";
import type { GenreMemoEntry } from "@/lib/workspace/genreMemos";

/** まとめのドキュメントを用意する。すでにあればそれを開き、なければやってきたことを入れて作る */
export function ensureRoadmapSummaryDocument(input: {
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
  return ensureMemoDocument({
    client: input.client,
    projectId: input.projectId,
    uid: input.uid,
    existingId: input.existingId,
    title: ROADMAP_SUMMARY_TITLE,
    buildContent: () => buildRoadmapSummaryHtml(input.summary),
    memos: input.memos,
    remember: ({ documentId, genreMemos }) =>
      input.saveCoachingContext({ roadmapSummaryDocumentId: documentId, genreMemos }),
  });
}
