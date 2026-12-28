import { isPhaseCompleted } from "@/lib/roadmap/nearHorizon";
import { isIssueSubmitted } from "@/lib/workspace/issueWork";

export const ROADMAP_SUMMARY_TITLE = "ここまでのまとめ";

export type RoadmapSummaryPhase = {
  id: string;
  title: string;
  order: number;
  status: string;
};

export type RoadmapSummaryIssue = {
  title: string;
  status: string;
  phaseId?: string | null;
  submittedAt?: string | null;
  completionAnswer?: string | null;
  workspaceText?: string | null;
  workFiles?: ReadonlyArray<{ title: string }>;
};

export type RoadmapSummaryInput = {
  projectName: string;
  goal: string;
  phases: readonly RoadmapSummaryPhase[];
  issues: readonly RoadmapSummaryIssue[];
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function plainExcerpt(text: string | null | undefined, max = 180): string {
  const value = (text ?? "").replace(/\s+/g, " ").trim();
  if (!value) return "";
  if (value.length <= max) return value;
  return `${value.slice(0, max)}…`;
}

function paragraph(text: string): string {
  return `<p>${escapeHtml(text)}</p>`;
}

function emptyLine(hint: string): string {
  return `<p data-doc-hint="${escapeHtml(hint)}"><br /></p>`;
}

function issueNote(issue: RoadmapSummaryIssue): string {
  const answer = plainExcerpt(issue.completionAnswer);
  if (answer) return answer;
  return plainExcerpt(issue.workspaceText);
}

function issueFiles(issue: RoadmapSummaryIssue): string[] {
  const titles = (issue.workFiles ?? [])
    .map((file) => file.title.trim())
    .filter(Boolean);
  return Array.from(new Set(titles)).slice(0, 6);
}

/** クリアしたミッションが1つでもある、またはステップを1つでも終えていればまとめられる */
export function canStartRoadmapSummary(input: Pick<RoadmapSummaryInput, "phases" | "issues">): boolean {
  if (input.issues.some((issue) => issue.status !== "cancelled" && isIssueSubmitted(issue))) return true;
  return input.phases.some((phase) => isPhaseCompleted(phase.status));
}

function clearedIssues(issues: readonly RoadmapSummaryIssue[]): RoadmapSummaryIssue[] {
  return issues.filter((issue) => issue.status !== "cancelled" && isIssueSubmitted(issue));
}

function openIssues(issues: readonly RoadmapSummaryIssue[]): RoadmapSummaryIssue[] {
  return issues.filter((issue) => issue.status !== "cancelled" && !isIssueSubmitted(issue));
}

function issueItem(issue: RoadmapSummaryIssue): string {
  const note = issueNote(issue);
  const files = issueFiles(issue);
  const bits = [`<li>${escapeHtml(issue.title.trim() || "無題のミッション")}`];
  if (note) bits.push(`<br />${escapeHtml(note)}`);
  if (files.length > 0) bits.push(`<br />作ったもの: ${escapeHtml(files.join("、"))}`);
  bits.push("</li>");
  return bits.join("");
}

/**
 * ロードマップでこなした課題を並べ、自分の言葉でまとめる欄を空けたドキュメント本文。
 * 事実は先に書き、わかったことなどは本人が書く。
 */
export function buildRoadmapSummaryHtml(input: RoadmapSummaryInput): string {
  const cleared = clearedIssues(input.issues);
  const open = openIssues(input.issues);
  const phases = [...input.phases].sort((a, b) => a.order - b.order);
  const used = new Set<string>();
  const sections: string[] = [];

  for (const phase of phases) {
    const mine = cleared.filter((issue) => issue.phaseId === phase.id);
    if (mine.length === 0 && !isPhaseCompleted(phase.status)) continue;
    used.add(phase.id);
    const heading = phase.title.trim() || "ステップ";
    if (mine.length === 0) {
      sections.push(`<h3>${escapeHtml(heading)}</h3>${paragraph("このステップを終えた")}`);
      continue;
    }
    sections.push(`<h3>${escapeHtml(heading)}</h3><ul>${mine.map(issueItem).join("")}</ul>`);
  }

  const leftover = cleared.filter((issue) => !issue.phaseId || !used.has(issue.phaseId));
  if (leftover.length > 0) {
    sections.push(`<h3>ステップの外</h3><ul>${leftover.map(issueItem).join("")}</ul>`);
  }

  const goal = input.goal.trim();
  const project = input.projectName.trim();
  const parts = [
    `<h1>${escapeHtml(ROADMAP_SUMMARY_TITLE)}</h1>`,
    project ? paragraph(project) : "",
    "<h2>ゴール</h2>",
    paragraph(goal || "まだゴールは書いていない"),
    "<h2>やってきたこと</h2>",
    sections.length > 0 ? sections.join("") : paragraph("まだクリアしたミッションはない"),
    "<h2>わかったこと</h2>",
    emptyLine("やってみてわかったことを書く"),
    emptyLine(""),
    "<h2>できるようになったこと</h2>",
    emptyLine("前よりできるようになったことを書く"),
    emptyLine(""),
    "<h2>これから</h2>",
  ];

  if (open.length > 0) {
    parts.push("<p>まだ残っていること</p>");
    parts.push(`<ul>${open.map((issue) => `<li>${escapeHtml(issue.title.trim() || "無題のミッション")}</li>`).join("")}</ul>`);
  }
  parts.push(emptyLine("次にやることを書く"));
  parts.push(emptyLine(""));
  return parts.filter(Boolean).join("");
}

export function roadmapSummaryHref(projectId: string, documentId: string): string {
  return `/projects/${projectId}/documents?doc=${encodeURIComponent(documentId)}`;
}
