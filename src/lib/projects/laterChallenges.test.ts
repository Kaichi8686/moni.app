import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeCoachingContext, parseCoachingContext } from "./coachingContext";
import { groupChallenges, isChallengeDue, type ChallengeWhen, type LaterChallenge } from "./laterChallenges";
import { buildStepJourney } from "@/lib/roadmap/stepJourney";

const phase = (id: string, order: number, status: string) => ({ id, title: id, order, status });
const journeyOf = (...phases: ReturnType<typeof phase>[]) => buildStepJourney(phases, [], undefined);
const now = new Date("2027-01-10T03:00:00Z");

const challenge = (id: string, when: ChallengeWhen, status: LaterChallenge["status"] = "later"): LaterChallenge => ({
  id,
  title: id,
  when,
  status,
  createdAt: `2027-01-01T00:00:0${id.length}Z`,
  updatedAt: "2027-01-01T00:00:00Z",
});

test("決めたステップが「いま」になったら知らせる", () => {
  const when: ChallengeWhen = { kind: "phase", phaseId: "b" };
  assert.equal(isChallengeDue(when, journeyOf(phase("a", 0, "in_progress"), phase("b", 1, "planned"))), false);
  assert.equal(isChallengeDue(when, journeyOf(phase("a", 0, "completed"), phase("b", 1, "in_progress"))), true);
  // 向き合わないまま通りすぎても、消えない
  assert.equal(
    isChallengeDue(when, journeyOf(phase("a", 0, "completed"), phase("b", 1, "completed"), phase("c", 2, "planned"))),
    true,
  );
});

test("次のステップがまだ無くても、いまのステップが終わったら知らせる", () => {
  const when: ChallengeWhen = { kind: "nextStep", fromStepId: "a" };
  assert.equal(isChallengeDue(when, journeyOf(phase("a", 0, "in_progress"))), false);
  assert.equal(isChallengeDue(when, journeyOf(phase("a", 0, "completed"))), true);
});

test("日付は、日本の日付でその日になったら知らせる", () => {
  const journey = journeyOf();
  assert.equal(isChallengeDue({ kind: "date", date: "2027-01-11" }, journey, now), false);
  assert.equal(isChallengeDue({ kind: "date", date: "2027-01-10" }, journey, now), true);
  assert.equal(isChallengeDue({ kind: "date", date: "2027-01-11" }, journey, new Date("2027-01-10T15:00:00Z")), true);
});

test("近い順に並べ、消えたステップのものは「決めていない」として残す", () => {
  const journey = journeyOf(phase("a", 0, "in_progress"), phase("b", 1, "planned"), phase("c", 2, "planned"));
  const list = [
    challenge("gone", { kind: "phase", phaseId: "deleted" }),
    challenge("date", { kind: "date", date: "2027-03-01" }),
    challenge("c", { kind: "phase", phaseId: "c" }),
    challenge("b", { kind: "phase", phaseId: "b" }),
    challenge("next", { kind: "nextStep", fromStepId: "a" }),
    challenge("now", { kind: "phase", phaseId: "a" }),
    challenge("facing", { kind: "undecided" }, "facing"),
  ];
  const groups = groupChallenges(Object.fromEntries(list.map((item) => [item.id, item])), journey, now);
  assert.deepEqual(groups.later.map((item) => item.id), ["next", "b", "c", "date", "gone"]);
  assert.deepEqual(groups.due.map((item) => item.id), ["now"]);
  assert.deepEqual(groups.facing.map((item) => item.id), ["facing"]);
  assert.equal(groups.later.at(-1)?.when.kind, "undecided");
});

test("保存は1件ずつ。ほかの人が足したものや、ほかの設定を消さない", () => {
  const mine = challenge("mine", { kind: "undecided" });
  const theirs = challenge("theirs", { kind: "date", date: "2027-03-01" });
  const stored = parseCoachingContext({ dreamStatement: "ゴール", laterChallenges: { theirs } });
  const added = mergeCoachingContext(stored, { laterChallenges: { mine } });
  assert.deepEqual(Object.keys(added.laterChallenges ?? {}).sort(), ["mine", "theirs"]);
  assert.equal(added.dreamStatement, "ゴール");
  const removed = mergeCoachingContext(added, { laterChallenges: { mine: null } });
  assert.deepEqual(Object.keys(removed.laterChallenges ?? {}), ["theirs"]);
  // 読み直しても同じ
  assert.deepEqual(parseCoachingContext(JSON.parse(JSON.stringify(removed))).laterChallenges, { theirs });
});
