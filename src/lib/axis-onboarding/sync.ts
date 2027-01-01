import { axisStateHasProgress, axisStatesEqual, mergeAxisStates } from "@/lib/axis-onboarding/merge";
import {
  loadBestAxisState,
  onAxisStateSaved,
  parseAxisState,
  saveAxisState,
} from "@/lib/axis-onboarding/storage";
import type { AxisOnboardingState } from "@/lib/axis-onboarding/types";
import { readClientState, writeClientState } from "@/lib/clientState/remote";

export const AXIS_SYNC_EVENT = "moni-axis-sync";

const inflight = new Map<string, Promise<AxisOnboardingState>>();
const timers = new Map<string, number>();
let listening = false;

function emitSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(AXIS_SYNC_EVENT));
}

function ensureListener() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  onAxisStateSaved((_state, ownerId) => {
    scheduleAxisPush(ownerId);
  });
  window.addEventListener("pagehide", () => {
    for (const userId of [...timers.keys()]) {
      const prev = timers.get(userId);
      if (prev) window.clearTimeout(prev);
      timers.delete(userId);
      void pullAndMerge(userId);
    }
  });
}

async function pullAndMerge(userId: string): Promise<AxisOnboardingState> {
  ensureListener();
  const local = loadBestAxisState(userId);
  const remote = await readClientState(userId, "axis");
  if (remote.failed || remote.missingTable) return local;

  const remoteState = parseAxisState(remote.payload);
  const merged = remoteState ? mergeAxisStates(local, remoteState) : local;
  if (!axisStatesEqual(merged, local)) {
    saveAxisState(merged, userId, { remote: false });
    emitSync();
  }
  if (!remoteState || !axisStatesEqual(merged, remoteState)) {
    if (axisStateHasProgress(merged) || remoteState) {
      await writeClientState(userId, "axis", merged);
    }
  }
  return merged;
}

export function hydrateAxisState(userId: string | null | undefined): Promise<AxisOnboardingState> {
  if (!userId) return Promise.resolve(loadBestAxisState(null));
  const existing = inflight.get(userId);
  if (existing) return existing;
  const pending = pullAndMerge(userId).finally(() => {
    inflight.delete(userId);
  });
  inflight.set(userId, pending);
  return pending;
}

if (typeof window !== "undefined") ensureListener();

export function scheduleAxisPush(userId: string): void {
  if (typeof window === "undefined" || !userId) return;
  ensureListener();
  const prev = timers.get(userId);
  if (prev) window.clearTimeout(prev);
  const timer = window.setTimeout(() => {
    timers.delete(userId);
    void pullAndMerge(userId);
  }, 400);
  timers.set(userId, timer);
}
