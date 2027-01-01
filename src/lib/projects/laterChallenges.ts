import { diffCalendarDaysFromTodayJapan } from "@/lib/projects/teamActivityStreak";
import { isPhaseCompleted, type NearHorizonPhase } from "@/lib/roadmap/nearHorizon";
import type { StepJourney } from "@/lib/roadmap/stepJourney";

/** いつ向き合うか */
export type ChallengeWhen =
  /** いまのステップが終わったら。fromStepId は、決めたときの「いまのステップ」 */
  | { kind: "nextStep"; fromStepId: string | null }
  /** そのステップが「いま」になったら。中間地点なら、着いたら */
  | { kind: "phase"; phaseId: string }
  /** YYYY-MM-DD */
  | { kind: "date"; date: string }
  | { kind: "undecided" };

/** later: あとにまわしている / facing: いま向き合っている / solved: 解決した */
export type ChallengeStatus = "later" | "facing" | "solved";

export type LaterChallenge = {
  id: string;
  title: string;
  /** いまやらない理由・覚えておきたいこと */
  note?: string;
  when: ChallengeWhen;
  status: ChallengeStatus;
  /** 向き合うために作ったミッション */
  missionIds?: string[];
  createdAt: string;
  updatedAt: string;
};

/** coaching_context に置く形。null は削除（ほかの人が同時に足したものを消さないよう、1件ずつ上書きする） */
export type LaterChallengeMap = Record<string, LaterChallenge | null>;

export const CHALLENGE_TITLE_MAX = 120;
export const CHALLENGE_NOTE_MAX = 500;
/** 1つのプロジェクトに置ける数（解決したものも含む） */
export const CHALLENGE_LIMIT = 200;

function parseWhen(raw: unknown): ChallengeWhen {
  if (raw && typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    if (o.kind === "nextStep") return { kind: "nextStep", fromStepId: typeof o.fromStepId === "string" ? o.fromStepId : null };
    if (o.kind === "phase" && typeof o.phaseId === "string" && o.phaseId) return { kind: "phase", phaseId: o.phaseId };
    if (o.kind === "date" && typeof o.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.date)) {
      return { kind: "date", date: o.date };
    }
  }
  return { kind: "undecided" };
}

export function parseLaterChallenges(raw: unknown): LaterChallengeMap | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: LaterChallengeMap = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!id || !value || typeof value !== "object") continue;
    const o = value as Record<string, unknown>;
    const title = typeof o.title === "string" ? o.title.trim().slice(0, CHALLENGE_TITLE_MAX) : "";
    if (!title) continue;
    const note = typeof o.note === "string" ? o.note.trim().slice(0, CHALLENGE_NOTE_MAX) : "";
    const missionIds = Array.isArray(o.missionIds)
      ? o.missionIds.filter((item): item is string => typeof item === "string")
      : [];
    const createdAt = typeof o.createdAt === "string" ? o.createdAt : "";
    out[id] = {
      id,
      title,
      ...(note ? { note } : {}),
      when: parseWhen(o.when),
      status: o.status === "facing" || o.status === "solved" ? o.status : "later",
      ...(missionIds.length > 0 ? { missionIds } : {}),
      createdAt,
      updatedAt: typeof o.updatedAt === "string" ? o.updatedAt : createdAt,
    };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function mergeLaterChallenges(
  prev: LaterChallengeMap | undefined,
  patch: LaterChallengeMap,
): LaterChallengeMap | undefined {
  return parseLaterChallenges({ ...prev, ...patch });
}

type Journey = StepJourney<NearHorizonPhase>;

/** 向き合うときが来たか */
export function isChallengeDue(when: ChallengeWhen, journey: Journey, now = new Date()): boolean {
  if (when.kind === "date") {
    const days = diffCalendarDaysFromTodayJapan(when.date, now);
    return days !== null && days <= 0;
  }
  if (when.kind === "nextStep") return journey.currentStepId !== when.fromStepId;
  if (when.kind === "phase") {
    const node = journey.nodes.find((item) => item.phase.id === when.phaseId);
    return Boolean(node && (node.phase.id === journey.currentStepId || isPhaseCompleted(node.phase.status)));
  }
  return false;
}

/** 決めていたステップが消えていたら、いつにするか決まっていないことにする */
export function effectiveWhen(when: ChallengeWhen, journey: Journey): ChallengeWhen {
  if (when.kind !== "phase") return when;
  return journey.nodes.some((node) => node.phase.id === when.phaseId) ? when : { kind: "undecided" };
}

export type ChallengeGroups = {
  facing: LaterChallenge[];
  /** 向き合うときが来たもの */
  due: LaterChallenge[];
  /** 近いものから：次のステップ → 道の順 → 日付 → 決めていない */
  later: LaterChallenge[];
  solved: LaterChallenge[];
};

export function groupChallenges(
  map: LaterChallengeMap | undefined,
  journey: Journey,
  now = new Date(),
): ChallengeGroups {
  const all = Object.values(map ?? {})
    .filter((item): item is LaterChallenge => item !== null)
    .map((item) => ({ ...item, when: effectiveWhen(item.when, journey) }))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const rank = ({ when }: LaterChallenge): [number, string] => {
    if (when.kind === "nextStep") return [0, ""];
    if (when.kind === "phase") {
      const at = journey.nodes.findIndex((node) => node.phase.id === when.phaseId);
      return [1, String(at).padStart(5, "0")];
    }
    return when.kind === "date" ? [2, when.date] : [3, ""];
  };
  const waiting = all.filter((item) => item.status === "later");
  return {
    facing: all.filter((item) => item.status === "facing"),
    due: waiting.filter((item) => isChallengeDue(item.when, journey, now)),
    later: waiting
      .filter((item) => !isChallengeDue(item.when, journey, now))
      .sort((a, b) => {
        const [ra, ka] = rank(a);
        const [rb, kb] = rank(b);
        return ra - rb || ka.localeCompare(kb);
      }),
    solved: all.filter((item) => item.status === "solved").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  };
}
