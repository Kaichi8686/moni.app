import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildStepJourney, defaultJourneyPhaseId, journeyStops, roadmapProgressPct } from "@/lib/roadmap/stepJourney";

const phase = (id: string, order: number, status = "planned", sideOf?: string) => ({ id, title: id, order, status, sideOf });

describe("buildStepJourney", () => {
  // 中間地点は先に作られるので、order はステップより小さい
  const phases = [
    phase("wp1", 0),
    phase("wp2", 1),
    phase("a", 2, "completed"),
    phase("b", 3, "in_progress"),
    phase("c", 4),
    phase("b-side", 5, "planned", "b"),
  ];

  it("numbers only the steps, and puts flags after the steps that lead to them", () => {
    const { nodes, currentStepId } = buildStepJourney(phases, ["wp1", "wp2"], undefined);
    assert.deepEqual(
      nodes.map((node) => `${node.kind}:${node.phase.id}${node.kind === "step" ? node.number : ""}`),
      ["step:a1", "step:b2", "side:b-side", "step:c3", "waypoint:wp1", "waypoint:wp2"],
    );
    assert.equal(currentStepId, "b");
  });

  it("moves between steps with the arrows, stopping at flags only when they hold missions", () => {
    const journey = buildStepJourney(phases, ["wp1", "wp2"], undefined);
    const base = { hasMissions: () => false, activeId: "b", hasUnassigned: false };
    assert.deepEqual(journeyStops(journey, base), ["a", "b", "c"]);
    assert.deepEqual(journeyStops(journey, { ...base, hasMissions: (id) => id === "wp1", hasUnassigned: true }), [
      "a",
      "b",
      "c",
      "wp1",
      null,
    ]);
    assert.deepEqual(journeyStops(journey, { ...base, activeId: "b-side" }), ["a", "b", "b-side", "c"]);
  });

  it("never treats a flag as the current step", () => {
    const onlyFlagOpen = [phase("wp1", 0), phase("a", 1, "completed")];
    const journey = buildStepJourney(onlyFlagOpen, ["wp1"], undefined);
    assert.equal(journey.currentStepId, null);
    assert.equal(defaultJourneyPhaseId(journey), "a");
  });

  it("keeps reached steps in their own section", () => {
    const list = [phase("wp1", 0, "completed"), phase("a", 1, "completed"), phase("b", 2)];
    const { nodes } = buildStepJourney(list, ["wp1"], { wp1: ["a"] });
    assert.deepEqual(nodes.map((node) => node.phase.id), ["a", "wp1", "b"]);
  });

  it("handles an empty roadmap", () => {
    assert.equal(defaultJourneyPhaseId(buildStepJourney([], undefined, undefined)), null);
  });
});

describe("roadmapProgressPct", () => {
  it("counts the roadmap first, and missions only without a roadmap", () => {
    assert.equal(roadmapProgressPct([{ status: "completed" }, { status: "planned" }], [{ status: "done" }]), 50);
    assert.equal(roadmapProgressPct([], [{ status: "done" }, { status: "todo" }, { status: "todo" }]), 33);
    assert.equal(roadmapProgressPct([], []), 0);
  });
});
