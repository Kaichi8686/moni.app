import type { Metadata } from "next";
import { ProjectsHomeView } from "@/components/projects/ProjectsHomeView";

export const metadata: Metadata = {
  title: "プロジェクト | moni",
  description: "プロジェクトの一覧・進捗・ロードマップ・ミッションをまとめて管理します。",
};

/** Glide風プロジェクトホーム */
export default function ProjectsPage() {
  return <ProjectsHomeView />;
}
