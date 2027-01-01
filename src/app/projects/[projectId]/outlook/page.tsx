import type { Metadata } from "next";
import WorkspaceOutlook from "@/components/projects/workspace/outlook/WorkspaceOutlook";

export const metadata: Metadata = {
  title: "見通し | moni",
};

export default function OutlookPage() {
  return <WorkspaceOutlook />;
}
