/** Linear-style workspace domain (project_phases / project_issues / projects.linear_status) */

export type ProjectStatus = "backlog" | "planned" | "in_progress" | "paused" | "completed" | "cancelled";
export type IssueStatus = "backlog" | "todo" | "in_progress" | "in_review" | "done" | "cancelled" | "paused";
export type Priority = "no_priority" | "urgent" | "high" | "medium" | "low";

import type { IssueWorkflow } from "@/lib/workspace/issueWorkflow";
import type { IssueWorkFile } from "@/lib/workspace/issueWorkFiles";
import type { IssueWorkspaceBoard } from "@/lib/workspace/issueWorkspaceBoard";
export type { IssueWorkflow, IssueWorkflowStep } from "@/lib/workspace/issueWorkflow";
export type { IssueWorkFile, IssueWorkFileKind } from "@/lib/workspace/issueWorkFiles";
export type { IssueWorkspaceBoard } from "@/lib/workspace/issueWorkspaceBoard";

/** Built-in genres, or custom ids like `custom_ab12cd34` */
export type BuiltinTaskGenre = "think" | "make" | "talk" | "spread" | "run";
export type TaskGenre = BuiltinTaskGenre | (string & {});

export type CustomTaskGenreDef = {
  id: string;
  labelJa: string;
  labelEn?: string;
  hintJa?: string;
  hintEn?: string;
  /** Maps to icon background class, e.g. bg-rose-500 */
  colorKey?: string;
  /** lucide アイコンキー（例: tag, pen, hammer） */
  iconKey?: string;
  /** ロードマップのどのステップ（project_phases.id）向けか。未設定は全体／未分類 */
  phaseId?: string;
};

export interface Member {
  id: string;
  name: string;
  avatarUrl?: string;
  role: "owner" | "member" | "viewer";
}

export interface Issue {
  id: string;
  title: string;
  status: IssueStatus;
  priority: Priority;
  /** @deprecated 互換用。assigneeIds[0] と同じ */
  assigneeId?: string;
  /** 担当メンバー（複数可） */
  assigneeIds: string[];
  projectId: string;
  phaseId?: string;
  dueDate?: string;
  beginAt?: string;
  createdAt: string;
  updatedAt: string;
  description?: string;
  labels: string[];
  genre: TaskGenre;
  workspaceText: string;
  /** 作業スペースのフリーキャンバス（用紙・写真・矢印） */
  workspaceBoard: IssueWorkspaceBoard | null;
  /** 課題内の作業ファイル（ドキュメント / ホワイトボード / 作業スペース） */
  workFiles: IssueWorkFile[];
  attachments: string[];
  submittedAt?: string;
  /** ピン留め時刻（ISO）。ジャンル一覧で先頭表示 */
  pinnedAt?: string;
  /** どの機能のためか。未設定は全体 */
  featureId?: string | null;
  /** 旧路線へ移した日時 */
  pausedAt?: string;
  pausedReason?: string;
  /** 旧路線へ移す直前の状態。戻すときに使う */
  pausedFromStatus?: string;
  /** 旧5ステップが残っていて、作業スペースへ移す必要がある */
  legacyWorkflow?: boolean;
  workflow?: IssueWorkflow;
  /** workflow.completionAnswer のショートカット */
  completionAnswer?: string;
}

export interface Phase {
  id: string;
  projectId: string;
  title: string;
  goal?: string;
  description?: string;
  status: ProjectStatus;
  startDate: string;
  endDate: string;
  color: string;
  /** ロードマップマスのアイコンキー */
  icon?: string;
  issues: Issue[];
  order: number;
  /** 横置きの親マス id（未設定 = 本線） */
  sideOf?: string;
  /** 本線からの左右: -1 左 / 0 本線 / 1 右 */
  lane?: number;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  status: ProjectStatus;
  startDate: string;
  targetDate: string;
  estimatedCompletionDate?: string;
  members: Member[];
  phases: Phase[];
  leadId?: string;
  createdAt: string;
  updatedAt: string;
}

export type TimelineZoom = "month" | "week" | "quarter";

export const PHASE_COLOR_PRESETS = [
  { key: "gray", className: "bg-zinc-400" },
  { key: "blue", className: "bg-sky-500" },
  { key: "purple", className: "bg-[#5E6AD2]" },
  { key: "green", className: "bg-emerald-500" },
  { key: "amber", className: "bg-amber-400" },
] as const;
