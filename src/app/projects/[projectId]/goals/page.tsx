import type { Metadata } from "next";
import WorkspaceGoalJourney from "@/components/projects/workspace/WorkspaceGoalJourney";

export const metadata: Metadata = {
  title: "目標と課題 | moni",
};

export default function GoalsPage() {
  return <WorkspaceGoalJourney />;
}
