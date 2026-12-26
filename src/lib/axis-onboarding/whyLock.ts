import type { AxisOnboardingState, AxisWhyFields, AxisWhyStatement } from "@/lib/axis-onboarding/types";

function formatAxisLine(contribution: string, impact: string): string {
  const a = contribution.trim();
  const b = impact.trim();
  if (!a && !b) return "";
  return `${a || "……"}ことで、${b || "……"}になってほしい`;
}

export const WHY_LOCK_COOKIE = "moni.why.lock";
export const PENDING_MS = 24 * 60 * 60 * 1000;
export const REREAD_MS = 3 * 24 * 60 * 60 * 1000;
export const REBUILD_MS = 30 * 24 * 60 * 60 * 1000;

export function statementFields(text: string): Pick<AxisWhyFields, "contribution" | "impact"> {
  return { contribution: text.trim(), impact: "" };
}

export function whyTextHash(text: string): string {
  return whyHash(text, "");
}

export function whyHash(contribution: string, impact: string): string {
  const text = `${contribution.trim()}\n${impact.trim()}`;
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function isWhyConfirmed(state: AxisOnboardingState): boolean {
  return state.why?.status === "confirmed";
}

export function isWhyPending(state: AxisOnboardingState): boolean {
  return state.why?.status === "pending";
}

export function pendingReadyAt(state: AxisOnboardingState): Date | null {
  if (!state.why?.pendingFrom) return null;
  return new Date(new Date(state.why.pendingFrom).getTime() + PENDING_MS);
}

export function canConfirmPending(state: AxisOnboardingState, now = Date.now()): boolean {
  if (state.why?.status !== "pending") return true;
  const ready = pendingReadyAt(state);
  if (!ready) return true;
  return now >= ready.getTime();
}

export function rebuildUnlockAt(state: AxisOnboardingState): Date | null {
  if (!state.why?.confirmedAt || state.why.status !== "confirmed") return null;
  return new Date(new Date(state.why.confirmedAt).getTime() + REBUILD_MS);
}

export function canRebuildWhy(state: AxisOnboardingState, now = Date.now()): boolean {
  const at = rebuildUnlockAt(state);
  if (!at) return false;
  return now >= at.getTime();
}

export function rereadDue(state: AxisOnboardingState, now = Date.now()): boolean {
  if (!isWhyConfirmed(state) || !state.why?.confirmedAt) return false;
  if (state.whyReview || state.why.rereadResponse) return false;
  return now >= new Date(state.why.confirmedAt).getTime() + REREAD_MS;
}

export function confirmedFieldsMatch(
  why: AxisWhyStatement | null,
  fields: Pick<AxisWhyFields, "contribution" | "impact"> & { text?: string },
): boolean {
  if (!why || why.status !== "confirmed") return true;
  const incoming = fields.text?.trim() || fields.contribution.trim();
  const current = why.text?.trim() || "";
  if (current) return current === incoming && fields.impact.trim() === "";
  return why.contribution.trim() === fields.contribution.trim() && why.impact.trim() === fields.impact.trim();
}

export function rejectConfirmedWhyMutation(
  state: AxisOnboardingState,
  next: Pick<AxisWhyFields, "contribution" | "impact">,
): { ok: true } | { ok: false; reason: string } {
  if (!isWhyConfirmed(state)) return { ok: true };
  if (confirmedFieldsMatch(state.why, next)) return { ok: true };
  return { ok: false, reason: "confirmed_why_locked" };
}

export function lockPayload(state: AxisOnboardingState): {
  hash: string;
  confirmedAt: string;
  contribution: string;
  impact: string;
  text: string;
} | null {
  if (!isWhyConfirmed(state) || !state.why?.confirmedAt) return null;
  const text = state.why.text?.trim() || "";
  return {
    hash: text ? whyTextHash(text) : whyHash(state.why.contribution, state.why.impact),
    confirmedAt: state.why.confirmedAt,
    contribution: state.why.contribution,
    impact: state.why.impact,
    text,
  };
}

export function confirmedLineOf(state: AxisOnboardingState): string {
  if (!isWhyConfirmed(state) || !state.why) return "";
  const text = state.why.text?.trim() ?? "";
  if (text) return text;
  if (!state.why.impact.trim()) return state.why.contribution.trim();
  return formatAxisLine(state.why.contribution, state.why.impact);
}

export async function postWhyLock(body: Record<string, unknown>): Promise<{
  ok: boolean;
  status: number;
  error?: string;
}> {
  try {
    const res = await fetch("/api/axis/why", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    return { ok: res.ok, status: res.status, error: data.error };
  } catch {
    return { ok: false, status: 0, error: "network" };
  }
}
