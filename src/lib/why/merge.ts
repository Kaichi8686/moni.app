import { confirmedAxisText } from "@/lib/why/labels";
import type { WhyPersistedState } from "@/lib/why/types";

function confirmed(state: WhyPersistedState): boolean {
  return Boolean(state.statement?.confirmedAt && confirmedAxisText(state).trim());
}

function whyStamp(state: WhyPersistedState): string {
  const stamps = [state.statement?.confirmedAt, state.completedAt, state.startedAt].filter(
    (value): value is string => Boolean(value),
  );
  for (const answer of Object.values(state.answers)) {
    if (answer.updatedAt) stamps.push(answer.updatedAt);
  }
  stamps.sort();
  return stamps[stamps.length - 1] ?? "";
}

function progressScore(state: WhyPersistedState): number {
  let score = Object.keys(state.answers).length;
  score += state.beneficiaries.optionIds.length;
  if (state.statement?.confirmedAt) score += 8;
  if (state.phase === "complete") score += 2;
  return score;
}

/** 確定済みの旧 Why を、別端末の未完了状態で消さない。 */
export function mergeWhyStates(local: WhyPersistedState, remote: WhyPersistedState): WhyPersistedState {
  const localConfirmed = confirmed(local);
  const remoteConfirmed = confirmed(remote);

  if (localConfirmed && remoteConfirmed) {
    const localAt = local.statement?.confirmedAt ?? "";
    const remoteAt = remote.statement?.confirmedAt ?? "";
    if (localAt !== remoteAt) return localAt > remoteAt ? local : remote;
    const localVersion = local.statement?.version ?? 0;
    const remoteVersion = remote.statement?.version ?? 0;
    return localVersion >= remoteVersion ? local : remote;
  }

  if (localConfirmed) return local;
  if (remoteConfirmed) return remote;

  const localStamp = whyStamp(local);
  const remoteStamp = whyStamp(remote);
  if (localStamp !== remoteStamp) return localStamp > remoteStamp ? local : remote;
  return progressScore(local) >= progressScore(remote) ? local : remote;
}

export function whyStatesEqual(a: WhyPersistedState, b: WhyPersistedState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function whyStateHasProgress(state: WhyPersistedState): boolean {
  return Boolean(
    state.statement?.confirmedAt ||
      state.beneficiaries.optionIds.length ||
      Object.keys(state.answers).length ||
      state.phase === "paused" ||
      state.phase === "complete" ||
      state.currentStepId !== "intro",
  );
}
