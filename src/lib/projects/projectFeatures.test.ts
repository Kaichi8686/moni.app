import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  applyFeatureRouteChange,
  canAddActiveFeature,
  displayFeaturesFromOverview,
  featureIssueCounts,
  featureLinesFromOverview,
  openIssuesForFeature,
  restorePausedIssue,
  type ProjectFeature,
  type RouteIssue,
} from "@/lib/projects/projectFeatures";
import { countRequiredProgress } from "@/lib/projects/projectOverview";
import { roadmapProgressPct } from "@/lib/roadmap/stepJourney";

function feature(partial: Partial<ProjectFeature> & Pick<ProjectFeature, "id" | "name">): ProjectFeature {
  return {
    projectId: "p1",
    memo: "",
    status: "planned",
    order: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

describe("featureLinesFromOverview", () => {
  it("turns each line into a planned feature name and stays idempotent by name", () => {
    assert.deepEqual(featureLinesFromOverview("相談する\n\n相談する\n記録する"), ["相談する", "記録する"]);
    assert.deepEqual(featureLinesFromOverview("相談する\n記録する"), ["相談する", "記録する"]);
    assert.deepEqual(
      displayFeaturesFromOverview("p1", "相談する\n記録する").map((feature) => feature.name),
      ["相談する", "記録する"],
    );
  });
});

describe("countRequiredProgress", () => {
  it("counts features as filled only when at least one feature exists", () => {
    const fields = { name: "moni", target: "人", goal: "届ける", dueDate: "2026-12-31", features: "" };
    assert.deepEqual(countRequiredProgress("app", fields, 0), { filled: 4, required: 5 });
    assert.deepEqual(countRequiredProgress("app", fields, 1), { filled: 5, required: 5 });
  });
});

describe("applyFeatureRouteChange", () => {
  const features = [feature({ id: "a", name: "相談", order: 0 }), feature({ id: "b", name: "記録", order: 1 })];
  const issues: RouteIssue[] = [
    { id: "open", title: "聞く", status: "todo", featureId: "a" },
    { id: "done", title: "済", status: "done", featureId: "a" },
    { id: "other", title: "別", status: "todo", featureId: "b" },
  ];

  it("pauses only open linked issues and leaves done issues alone", () => {
    const result = applyFeatureRouteChange("p1", features, issues, {
      action: "pause",
      featureId: "a",
      reason: "今は後回し",
      choices: { open: "pause" },
    });
    assert.equal(result.features.find((item) => item.id === "a")?.status, "paused");
    assert.equal(result.issues.find((item) => item.id === "open")?.status, "paused");
    assert.equal(result.issues.find((item) => item.id === "done")?.status, "done");
    assert.equal(result.issues.find((item) => item.id === "other")?.featureId, "b");
    assert.deepEqual(result.log.taskSummary, { carried: 0, paused: 1, deleted: 0 });
    assert.equal(result.log.reason, "今は後回し");
  });

  it("carries open issues to the replacement feature", () => {
    const result = applyFeatureRouteChange("p1", features, issues, {
      action: "replace",
      featureId: "a",
      reason: "",
      newName: "予約",
      choices: { open: "carry" },
    });
    const created = result.features.find((item) => item.name === "予約");
    assert.ok(created);
    assert.equal(result.features.find((item) => item.id === "a")?.status, "dropped");
    assert.equal(result.issues.find((item) => item.id === "open")?.featureId, created?.id);
    assert.equal(result.issues.find((item) => item.id === "done")?.featureId, "a");
    assert.equal(result.log.type, "replaced");
  });

  it("defaults a missing choice to pause", () => {
    const result = applyFeatureRouteChange("p1", features, issues, {
      action: "drop",
      featureId: "a",
      reason: "",
      choices: {},
    });
    assert.equal(result.issues.find((item) => item.id === "open")?.status, "paused");
  });
});

describe("restorePausedIssue", () => {
  it("returns the issue to its previous open status", () => {
    const restored = restorePausedIssue(
      { id: "open", title: "聞く", status: "paused", featureId: "a", pausedFromStatus: "in_progress" },
      [feature({ id: "a", name: "相談", status: "dropped" })],
      true,
    );
    assert.equal(restored.issue.status, "in_progress");
    assert.equal(restored.features[0]?.status, "planned");
  });
});

describe("featureIssueCounts", () => {
  it("ignores paused and cancelled issues", () => {
    assert.deepEqual(
      featureIssueCounts(
        [
          { featureId: "a", status: "todo" },
          { featureId: "a", status: "done" },
          { featureId: "a", status: "paused" },
          { featureId: "a", status: "cancelled" },
        ],
        "a",
      ),
      { open: 1, total: 2 },
    );
  });
});

describe("openIssuesForFeature", () => {
  it("selects only unfinished issues on that feature", () => {
    const open = openIssuesForFeature(
      [
        { id: "1", title: "a", status: "todo", featureId: "f" },
        { id: "2", title: "b", status: "done", featureId: "f" },
        { id: "3", title: "c", status: "todo", featureId: null },
      ],
      "f",
    );
    assert.deepEqual(open.map((issue) => issue.id), ["1"]);
  });
});

describe("canAddActiveFeature", () => {
  it("does not count paused or dropped features toward the limit", () => {
    const many = Array.from({ length: 10 }, (_, index) => feature({ id: `f${index}`, name: `機能${index}`, order: index }));
    assert.equal(canAddActiveFeature(many), false);
    assert.equal(canAddActiveFeature([...many, feature({ id: "p", name: "保留", status: "paused" })]), false);
    assert.equal(
      canAddActiveFeature(many.map((item, index) => (index === 0 ? { ...item, status: "dropped" as const } : item))),
      true,
    );
  });
});

describe("roadmapProgressPct paused issues", () => {
  it("leaves paused issues out of the mission ratio when there is no roadmap", () => {
    assert.equal(
      roadmapProgressPct([], [{ status: "done" }, { status: "todo" }, { status: "paused" }]),
      50,
    );
  });
});
