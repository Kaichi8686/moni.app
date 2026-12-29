import { rootAnswersStarted } from "@/lib/axis-onboarding/rootCanvas";
import { statementLine } from "@/lib/axis-onboarding/storage";
import type { AxisOnboardingState, WhyArchiveEntry, WhyReview } from "@/lib/axis-onboarding/types";
import { REBUILD_MS } from "@/lib/axis-onboarding/whyLock";

function confirmed(state: AxisOnboardingState): boolean {
  return state.why?.status === "confirmed" && Boolean(statementLine(state.why).trim());
}

function archiveCovers(state: AxisOnboardingState, other: AxisOnboardingState): boolean {
  if (!confirmed(other) || !other.why) return false;
  const text = statementLine(other.why).trim();
  const at = other.why.confirmedAt;
  return state.whyArchive.some((entry) => entry.text.trim() === text && (!at || entry.confirmedAt === at));
}

export function axisStamp(state: AxisOnboardingState): string {
  const stamps = [
    state.root.updatedAt,
    state.board.draft.updatedAt,
    state.why?.confirmedAt,
    state.whyReview?.checkedAt,
    state.rebuildRequestedAt,
    state.completedAt,
    state.masu[1]?.clearedAt,
  ].filter((value): value is string => Boolean(value));
  stamps.sort();
  return stamps[stamps.length - 1] ?? state.startedAt ?? "";
}

function filledScore(state: AxisOnboardingState): number {
  let score = 0;
  if (state.overviewSeen) score += 1;
  if (rootAnswersStarted(state.root)) score += 2;
  if (state.root.draftText.trim()) score += 2;
  if (state.why) score += 1;
  if (state.masu[1]?.status === "cleared") score += 3;
  return score;
}

function mergeArchive(a: WhyArchiveEntry[], b: WhyArchiveEntry[]): WhyArchiveEntry[] {
  const seen = new Set<string>();
  const out: WhyArchiveEntry[] = [];
  for (const entry of [...a, ...b]) {
    const key = `${entry.whyId}:${entry.confirmedAt}:${entry.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(entry);
  }
  return out.sort((left, right) => left.archivedAt.localeCompare(right.archivedAt));
}

function laterReview(a: WhyReview | null, b: WhyReview | null): WhyReview | null {
  if (!a) return b;
  if (!b) return a;
  return a.checkedAt >= b.checkedAt ? a : b;
}

function sameConfirmed(a: AxisOnboardingState, b: AxisOnboardingState): AxisOnboardingState {
  const aCleared = a.masu[1]?.status === "cleared";
  const bCleared = b.masu[1]?.status === "cleared";
  let base = a;
  if (aCleared !== bCleared) base = aCleared ? a : b;
  else base = axisStamp(a) >= axisStamp(b) ? a : b;
  const review = laterReview(a.whyReview, b.whyReview);
  return {
    ...base,
    whyArchive: mergeArchive(a.whyArchive, b.whyArchive),
    whyReview: review,
    why:
      base.why && review
        ? { ...base.why, rereadResponse: review.answer, rereadNote: review.note }
        : base.why,
    masu: {
      ...base.masu,
      1:
        aCleared || bCleared
          ? {
              ...(aCleared ? a.masu[1] : b.masu[1]),
              status: "cleared",
            }
          : base.masu[1],
    },
    phase: aCleared || bCleared ? "complete" : base.phase,
    completedAt: base.completedAt ?? a.completedAt ?? b.completedAt,
  };
}

/** 確定済みの Why を、別端末の未完了や作り直し前の状態で消さない。 */
export function mergeAxisStates(local: AxisOnboardingState, remote: AxisOnboardingState): AxisOnboardingState {
  if (archiveCovers(local, remote)) return local;
  if (archiveCovers(remote, local)) return remote;

  const localConfirmed = confirmed(local);
  const remoteConfirmed = confirmed(remote);

  if (localConfirmed && remoteConfirmed) {
    const localText = statementLine(local.why).trim();
    const remoteText = statementLine(remote.why).trim();
    if (localText === remoteText) return sameConfirmed(local, remote);

    const localAt = local.why?.confirmedAt ?? "";
    const remoteAt = remote.why?.confirmedAt ?? "";
    const earlier = localAt <= remoteAt ? local : remote;
    const later = earlier === local ? remote : local;
    const earlierAt = earlier.why?.confirmedAt;
    const laterAt = later.why?.confirmedAt;
    if (earlierAt && laterAt && new Date(laterAt).getTime() >= new Date(earlierAt).getTime() + REBUILD_MS) {
      return later;
    }
    return earlier;
  }

  if (localConfirmed) return local;
  if (remoteConfirmed) return remote;

  const localStamp = axisStamp(local);
  const remoteStamp = axisStamp(remote);
  if (localStamp !== remoteStamp) return localStamp > remoteStamp ? local : remote;
  return filledScore(local) >= filledScore(remote) ? local : remote;
}

export function axisStatesEqual(a: AxisOnboardingState, b: AxisOnboardingState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function axisStateHasProgress(state: AxisOnboardingState): boolean {
  return Boolean(
    state.overviewSeen ||
      state.why ||
      state.whyArchive.length > 0 ||
      state.root.updatedAt ||
      rootAnswersStarted(state.root),
  );
}
