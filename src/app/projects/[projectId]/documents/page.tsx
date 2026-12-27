import type { Metadata } from "next";
import { Suspense } from "react";
import WorkspaceDocuments from "@/components/projects/workspace/WorkspaceDocuments";
import { WorkspacePageSkeleton } from "@/components/ui/Skeleton";

export const metadata: Metadata = {
  title: "ドキュメント | moni",
};

export default function DocumentsPage() {
  return (
    <Suspense fallback={<WorkspacePageSkeleton className="p-6" />}>
      <WorkspaceDocuments />
    </Suspense>
  );
}
