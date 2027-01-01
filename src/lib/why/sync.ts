import { readClientState, writeClientState } from "@/lib/clientState/remote";
import { mergeWhyStates, whyStateHasProgress, whyStatesEqual } from "@/lib/why/merge";
import {
  loadBestWhyState,
  onWhyStateSaved,
  parseWhyState,
  saveWhyState,
} from "@/lib/why/storage";
import type { WhyPersistedState } from "@/lib/why/types";

export const WHY_SYNC_EVENT = "moni-why-sync";

const inflight = new Map<string, Promise<WhyPersistedState>>();
const timers = new Map<string, number>();
let listening = false;

function emitSync() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(WHY_SYNC_EVENT));
}

function saveBoth(state: WhyPersistedState, userId: string) {
  saveWhyState(state, userId, { remote: false });
  saveWhyState(state, null, { remote: false });
}

function ensureListener() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  onWhyStateSaved((_state, ownerId) => {
    scheduleWhyPush(ownerId);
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

async function pullAndMerge(userId: string): Promise<WhyPersistedState> {
  ensureListener();
  const local = loadBestWhyState(userId);
  const remote = await readClientState(userId, "why");
  if (remote.failed || remote.missingTable) return local;

  const remoteState = parseWhyState(remote.payload);
  const merged = remoteState ? mergeWhyStates(local, remoteState) : local;
  if (!whyStatesEqual(merged, local)) {
    saveBoth(merged, userId);
    emitSync();
  } else if (merged.statement?.confirmedAt) {
    saveBoth(merged, userId);
  }
  if (!remoteState || !whyStatesEqual(merged, remoteState)) {
    if (whyStateHasProgress(merged) || remoteState) {
      await writeClientState(userId, "why", merged);
    }
  }
  return merged;
}

export function hydrateWhyState(userId: string | null | undefined): Promise<WhyPersistedState> {
  if (!userId) return Promise.resolve(loadBestWhyState(null));
  const existing = inflight.get(userId);
  if (existing) return existing;
  const pending = pullAndMerge(userId).finally(() => {
    inflight.delete(userId);
  });
  inflight.set(userId, pending);
  return pending;
}

if (typeof window !== "undefined") ensureListener();

export function scheduleWhyPush(userId: string): void {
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
