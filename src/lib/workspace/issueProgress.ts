import type { Issue } from "@/lib/workspace/types";

/** 旧路線。完了でも未完了でもなく、進捗とロードマップの判定から外す。 */
export function isIssuePaused(issue: Pick<Issue, "status"> | { status: string }): boolean {
  return issue.status === "paused";
}

/** 進捗の分母に入れる課題。中止と保留は含めない。 */
export function isIssueCounted(issue: Pick<Issue, "status"> | { status: string }): boolean {
  return issue.status !== "cancelled" && issue.status !== "paused";
}

export function isIssueOpen(issue: Pick<Issue, "status"> | { status: string }): boolean {
  return isIssueCounted(issue) && issue.status !== "done";
}
