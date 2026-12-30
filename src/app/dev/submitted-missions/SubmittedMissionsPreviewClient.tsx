"use client";

import { useMemo, useState } from "react";
import {
  SubmittedMissionsEntry,
  SubmittedMissionsView,
} from "@/components/projects/workspace/missions/SubmittedMissions";
import { issueAssigneeIds } from "@/lib/workspace/issueAssignees";
import { boardFromPlainText, createEmptyBoard } from "@/lib/workspace/issueWorkspaceBoard";
import type { IssueWorkFile } from "@/lib/workspace/issueWorkFiles";
import { listSubmittedMissions } from "@/lib/workspace/submittedMissions";
import { resolveGenreMeta } from "@/lib/workspace/taskGenres";
import type { Issue, Member } from "@/lib/workspace/types";

const MEMBERS: Member[] = [
  { id: "m1", name: "さくら", role: "owner" },
  { id: "m2", name: "たろう", role: "member" },
  { id: "m3", name: "みお", role: "member" },
];

const STEPS = [
  { id: "p1", label: "ステップ1 ・ 困りごとを確かめる" },
  { id: "p2", label: "ステップ2 ・ 試作品をつくる" },
];

const AT = "2026-12-01T03:00:00.000Z";

function photo(index: number, color: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="${color}"/><circle cx="100" cy="100" r="52" fill="white" opacity=".6"/></svg>`;
  return { id: `ph${index}`, url: `data:image/svg+xml,${encodeURIComponent(svg)}`, addedAt: AT };
}

function file(id: string, kind: IssueWorkFile["kind"], title: string, rest: Partial<IssueWorkFile> = {}): IssueWorkFile {
  return { id, kind, title, refId: id, updatedAt: AT, ...rest };
}

function mission(id: string, title: string, rest: Partial<Issue>): Issue {
  return {
    id,
    title,
    status: "done",
    priority: "medium",
    assigneeIds: ["m1"],
    projectId: "demo",
    phaseId: "p1",
    createdAt: AT,
    updatedAt: AT,
    labels: [],
    genre: "think",
    workspaceText: "",
    workspaceBoard: null,
    workFiles: [],
    attachments: [],
    submittedAt: AT,
    ...rest,
  };
}

const EMPTY_CANVAS = file("empty", "canvas", "作業スペース", { canvasBoard: createEmptyBoard() });

const DEMO: Issue[] = [
  mission("1", "クラスの10人に、朝の支度で困ることを聞く", {
    genre: "talk",
    assigneeIds: ["m1", "m2"],
    submittedAt: "2026-12-04T03:00:00.000Z",
    pinnedAt: AT,
    workFiles: [
      file("d1", "doc", "インタビューのまとめ"),
      file("l1", "link", "アンケート", {
        items: [{ id: "li1", url: "https://example.com/form", title: "朝の支度アンケートの結果", addedAt: AT }],
      }),
    ],
  }),
  mission("2", "ポスターの下がきを3案つくる", {
    genre: "make",
    phaseId: "p2",
    assigneeIds: ["m3"],
    submittedAt: "2026-12-20T03:00:00.000Z",
    workFiles: [
      file("p", "photo", "写真を送る", {
        items: ["#F6B26B", "#93C47D", "#6FA8DC", "#C27BA0", "#8E7CC3", "#E06666"].map((color, i) => photo(i, color)),
      }),
    ],
  }),
  mission("3", "似ているアプリを調べて、ちがうところを書き出す", {
    submittedAt: "2026-12-02T03:00:00.000Z",
    workFiles: [
      file("c3", "canvas", "調べたこと", {
        canvasBoard: boardFromPlainText("持ち物リストのアプリは多いけれど、家族と一緒に使えるものは少ない。\n通知が多すぎて消した人が4人いた。"),
      }),
      file("b3", "board", "くらべた表"),
      file("l3", "link", "参考", {
        items: [1, 2, 3].map((n) => ({ id: `r${n}`, url: `https://www.example.com/app-${n}`, addedAt: AT })),
      }),
    ],
  }),
  mission("4", "試作品に使う材料を買いに行く", {
    genre: "run",
    phaseId: undefined,
    assigneeIds: [],
    submittedAt: "2025-12-28T03:00:00.000Z",
    workFiles: [EMPTY_CANVAS],
  }),
];

export function SubmittedMissionsPreviewClient() {
  const [issues, setIssues] = useState(DEMO);
  const [open, setOpen] = useState(true);
  const [opened, setOpened] = useState("");
  const missions = useMemo(() => listSubmittedMissions(issues), [issues]);

  return (
    <main className="min-h-dvh bg-[#FAFAFA] px-4 py-3">
      <div className="mx-auto w-full max-w-3xl">
        {open ? (
          <SubmittedMissionsView
            missions={missions}
            steps={STEPS}
            genreOf={(issue) => resolveGenreMeta(issue.genre, [])}
            genreLabelOf={(issue) => resolveGenreMeta(issue.genre, []).ja}
            peopleOf={(issue) => MEMBERS.filter((member) => issueAssigneeIds(issue).includes(member.id))}
            error=""
            onBack={() => setOpen(false)}
            onOpen={(issue, fileId) => setOpened(`${issue.id}:${fileId ?? ""}`)}
            onTogglePin={async (issue) =>
              setIssues((prev) =>
                prev.map((item) =>
                  item.id === issue.id ? { ...item, pinnedAt: item.pinnedAt ? undefined : AT } : item,
                ),
              )
            }
          />
        ) : (
          <SubmittedMissionsEntry count={missions.length} onOpen={() => setOpen(true)} />
        )}
        <output className="sr-only" data-testid="opened">
          {opened}
        </output>
      </div>
    </main>
  );
}
