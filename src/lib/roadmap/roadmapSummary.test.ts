import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergeCoachingContext, parseCoachingContext } from "@/lib/projects/coachingContext";
import {
  buildRoadmapSummaryHtml,
  canStartRoadmapSummary,
  ROADMAP_SUMMARY_TITLE,
  roadmapSummaryHref,
} from "./roadmapSummary";

const phases = [
  { id: "b", title: "試作する", order: 2, status: "planned" },
  { id: "a", title: "調べる", order: 1, status: "completed" },
];

describe("roadmap summary document", () => {
  it("starts once a mission is cleared or a step is finished", () => {
    assert.equal(canStartRoadmapSummary({ phases: [], issues: [] }), false);
    assert.equal(
      canStartRoadmapSummary({
        phases: [{ id: "a", title: "調べる", order: 1, status: "in_progress" }],
        issues: [{ title: "聞く", status: "todo", phaseId: "a" }],
      }),
      false,
    );
    assert.equal(
      canStartRoadmapSummary({
        phases,
        issues: [{ title: "聞く", status: "done", phaseId: "a" }],
      }),
      true,
    );
    assert.equal(canStartRoadmapSummary({ phases, issues: [] }), true);
  });

  it("lists cleared missions by step and leaves room to write", () => {
    const html = buildRoadmapSummaryHtml({
      projectName: "文化祭",
      goal: "来場者が迷わない",
      phases,
      issues: [
        {
          title: "3人に聞く",
          status: "done",
          phaseId: "a",
          completionAnswer: "案内が足りないとわかった",
          workFiles: [{ title: "聞き取りメモ" }],
        },
        { title: "看板を作る", status: "todo", phaseId: "b" },
        { title: "やめた案", status: "cancelled", phaseId: "a" },
        { title: "<script>", status: "done", phaseId: null, workspaceText: "メモした" },
      ],
    });

    assert.match(html, new RegExp(`<h1>${ROADMAP_SUMMARY_TITLE}</h1>`));
    assert.match(html, /文化祭/);
    assert.match(html, /来場者が迷わない/);
    assert.ok(html.indexOf("調べる") < html.indexOf("試作する") || !html.includes("試作する"));
    assert.match(html, /3人に聞く/);
    assert.match(html, /案内が足りないとわかった/);
    assert.match(html, /聞き取りメモ/);
    assert.match(html, /&lt;script&gt;/);
    assert.doesNotMatch(html, /やめた案/);
    assert.match(html, /看板を作る/);
    assert.match(html, /わかったこと/);
    assert.match(html, /data-doc-hint="やってみてわかったことを書く"/);
    assert.equal(roadmapSummaryHref("p1", "d1"), "/projects/p1/documents?doc=d1");
  });

  it("keeps the summary document id after saving the project notes", () => {
    const saved = mergeCoachingContext({}, { roadmapSummaryDocumentId: "doc-1" });
    assert.equal(parseCoachingContext(JSON.parse(JSON.stringify(saved))).roadmapSummaryDocumentId, "doc-1");
  });
});
