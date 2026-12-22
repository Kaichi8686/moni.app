import { NextResponse } from "next/server";
import { REBUILD_MS, WHY_LOCK_COOKIE, whyHash, whyTextHash } from "@/lib/axis-onboarding/whyLock";

export const runtime = "nodejs";

type LockRecord = {
  ownerKey: string;
  hash: string;
  confirmedAt: string;
  contribution: string;
  impact: string;
  text: string;
};

type Body = {
  action?: "confirm" | "draft" | "check" | "rebuild" | "note";
  ownerKey?: string;
  contribution?: string;
  impact?: string;
  text?: string;
  confirmedAt?: string;
};

const locks = new Map<string, LockRecord>();

function cookieHeader(record: LockRecord): string {
  const value = encodeURIComponent(JSON.stringify(record));
  return `${WHY_LOCK_COOKIE}=${value}; Path=/; SameSite=Lax; Max-Age=31536000`;
}

function clearCookieHeader(): string {
  return `${WHY_LOCK_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0`;
}

function readCookie(req: Request): LockRecord | null {
  const raw = req.headers.get("cookie") ?? "";
  const part = raw
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(`${WHY_LOCK_COOKIE}=`));
  if (!part) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(part.slice(WHY_LOCK_COOKIE.length + 1))) as LockRecord;
    return { ...parsed, text: parsed.text ?? "" };
  } catch {
    return null;
  }
}

function currentLock(req: Request, ownerKey: string): LockRecord | null {
  const mem = locks.get(ownerKey);
  if (mem) return mem;
  const cookie = readCookie(req);
  if (cookie && cookie.ownerKey === ownerKey) {
    locks.set(ownerKey, cookie);
    return cookie;
  }
  return null;
}

function incomingHash(body: Body): string | null {
  const text = (body.text ?? "").trim();
  if (text) return whyTextHash(text);
  const contribution = (body.contribution ?? "").trim();
  const impact = (body.impact ?? "").trim();
  if (contribution && impact) return whyHash(contribution, impact);
  if (contribution && !impact) return whyTextHash(contribution);
  return null;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const ownerKey = (url.searchParams.get("ownerKey") ?? "guest").trim() || "guest";
  const lock = currentLock(req, ownerKey);
  return NextResponse.json({
    locked: Boolean(lock),
    hash: lock?.hash ?? null,
    confirmedAt: lock?.confirmedAt ?? null,
    contribution: lock?.contribution ?? null,
    impact: lock?.impact ?? null,
    text: lock?.text || lock?.contribution || null,
  });
}

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const ownerKey = (body.ownerKey ?? "guest").trim() || "guest";
  const action = body.action ?? "check";
  const text = (body.text ?? "").trim();
  const contribution = (body.contribution ?? "").trim() || text;
  const impact = (body.impact ?? "").trim();
  const lock = currentLock(req, ownerKey);
  const hash = incomingHash(body);

  if (action === "check" || action === "draft" || action === "note") {
    if (lock && hash && hash !== lock.hash) {
      return NextResponse.json({ error: "confirmed_why_locked", locked: true }, { status: 409 });
    }
    return NextResponse.json({ ok: true, locked: Boolean(lock) });
  }

  if (action === "confirm") {
    const sentence = text || (contribution && !impact ? contribution : "");
    if (!sentence && (!contribution || !impact)) {
      return NextResponse.json({ error: "empty" }, { status: 400 });
    }
    if (sentence && Array.from(sentence).length < 8) {
      return NextResponse.json({ error: "too_short" }, { status: 400 });
    }
    const nextHash = sentence ? whyTextHash(sentence) : whyHash(contribution, impact);
    if (lock && lock.hash !== nextHash) {
      return NextResponse.json({ error: "confirmed_why_locked", locked: true }, { status: 409 });
    }
    const record: LockRecord = {
      ownerKey,
      hash: nextHash,
      confirmedAt: lock?.confirmedAt || body.confirmedAt || new Date().toISOString(),
      contribution: sentence || contribution,
      impact: sentence ? "" : impact,
      text: sentence,
    };
    locks.set(ownerKey, record);
    const res = NextResponse.json({ ok: true, locked: true, hash: nextHash });
    res.headers.append("Set-Cookie", cookieHeader(record));
    return res;
  }

  if (action === "rebuild") {
    if (!lock) {
      locks.delete(ownerKey);
      const res = NextResponse.json({ ok: true, locked: false });
      res.headers.append("Set-Cookie", clearCookieHeader());
      return res;
    }
    const elapsed = Date.now() - new Date(lock.confirmedAt).getTime();
    if (elapsed < REBUILD_MS) {
      return NextResponse.json(
        { error: "rebuild_too_soon", unlockAt: new Date(new Date(lock.confirmedAt).getTime() + REBUILD_MS).toISOString() },
        { status: 403 },
      );
    }
    locks.delete(ownerKey);
    const res = NextResponse.json({ ok: true, locked: false });
    res.headers.append("Set-Cookie", clearCookieHeader());
    return res;
  }

  return NextResponse.json({ error: "unknown_action" }, { status: 400 });
}
