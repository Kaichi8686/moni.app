import type { Metadata } from "next";
import { Suspense } from "react";
import WorkspaceIssues from "@/components/projects/workspace/WorkspaceIssues";

export const metadata: Metadata = {
  title: "ミッション | moni",
};

export default function IssuesPage() {
  return (
    <Suspense fallback={null}>
      <WorkspaceIssues />
    </Suspense>
  );
}
