import { isIssueSubmitted } from "@/lib/workspace/issueWork";
import { boardImageUrls, boardPlainText } from "@/lib/workspace/issueWorkspaceBoard";
import {
  fileItems,
  normalizeExternalUrl,
  type IssueWorkFile,
  type IssueWorkFileItem,
} from "@/lib/workspace/issueWorkFiles";
import type { Issue } from "@/lib/workspace/types";

/** 提出したミッションの中身を絞りこむ種類 */
export type SubmittedKind = "photo" | "doc" | "link";

export type SubmittedLink = { id: string; url: string; title: string; host: string };

/** 提出したミッションと、その中に残っている成果物 */
export type SubmittedMission = {
  issue: Issue;
  submittedAt: string;
  photos: IssueWorkFileItem[];
  links: SubmittedLink[];
  /** ドキュメント・ホワイトボード・何か書いてある作業スペース */
  docs: IssueWorkFile[];
  /** 作業スペースに書いた文章（なければ空） */
  excerpt: string;
};

/** 作業スペースは空でも自動で1つ付くので、何も置いていないものは成果物に数えない */
function hasContent(file: IssueWorkFile): boolean {
  if (file.kind === "doc" || file.kind === "board") return true;
  return file.kind === "canvas" && (file.canvasBoard?.items.length ?? 0) > 0;
}

function collectPhotos(issue: Issue): IssueWorkFileItem[] {
  const boardPhotos = (urls: string[], addedAt: string) =>
    urls.map((url) => ({ id: `board:${url}`, url, addedAt }));
  const all = [
    ...issue.workFiles.filter((file) => file.kind === "photo").flatMap(fileItems),
    ...issue.workFiles.flatMap((file) => boardPhotos(boardImageUrls(file.canvasBoard), file.updatedAt)),
    ...boardPhotos(issue.attachments, issue.updatedAt),
  ];
  return [...new Map(all.map((item) => [item.url, item])).values()];
}

function collectLinks(issue: Issue): SubmittedLink[] {
  return issue.workFiles
    .filter((file) => file.kind === "link")
    .flatMap((file) =>
      fileItems(file).flatMap((item) => {
        const url = normalizeExternalUrl(item.url);
        if (!url) return [];
        const host = new URL(url).hostname.replace(/^www\./, "");
        return [{ id: item.id, url, title: item.title?.trim() || host, host }];
      }),
    );
}

export function toSubmittedMission(issue: Issue): SubmittedMission {
  const boardText = issue.workFiles
    .map((file) => boardPlainText(file.canvasBoard))
    .filter(Boolean)
    .join("\n");
  return {
    issue,
    submittedAt: issue.submittedAt ?? issue.updatedAt,
    photos: collectPhotos(issue),
    links: collectLinks(issue),
    docs: issue.workFiles.filter(hasContent),
    excerpt: boardText || issue.workspaceText.trim(),
  };
}

/** 提出したものを新しい順に */
export function listSubmittedMissions(issues: Issue[]): SubmittedMission[] {
  return issues
    .filter((issue) => isIssueSubmitted(issue))
    .map(toSubmittedMission)
    .sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt));
}

export function hasSubmittedKind(mission: SubmittedMission, kind: SubmittedKind): boolean {
  if (kind === "photo") return mission.photos.length > 0;
  if (kind === "link") return mission.links.length > 0;
  return mission.docs.length > 0;
}

function normalize(text: string): string {
  return text.normalize("NFKC").toLowerCase();
}

/** ことばを空白で区切ると、全部入っているものだけ残る。extra は人の名前・ジャンル・ステップなど */
export function matchesSubmittedQuery(mission: SubmittedMission, query: string, extra: string[]): boolean {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalize(
    [
      mission.issue.title,
      mission.excerpt,
      ...mission.issue.workFiles.map((file) => file.title),
      ...mission.links.flatMap((link) => [link.title, link.url]),
      ...extra,
    ].join("\n"),
  );
  return words.every((word) => haystack.includes(word));
}
