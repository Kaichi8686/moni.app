import { NextResponse } from "next/server";
import { REBUILD_MS, WHY_LOCK_COOKIE, whyHash } from "@/lib/axis-onboarding/whyLock";

export const runtime = "nodejs";

type LockRecord = {
  ownerKey: string;
  hash: string;
  confirmedAt: string;
  contribution: string;
  impact: string;
};

type Body = {
  action?: "confirm" | "draft" | "check" | "rebuild" | "note";
  ownerKey?: string;
  contribution?: string;
  impact?: string;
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
    return JSON.parse(decodeURIComponent(part.slice(WHY_LOCK_COOKIE.length + 1))) as LockRecord;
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
  const contribution = (body.contribution ?? "").trim();
  const impact = (body.impact ?? "").trim();
  const lock = currentLock(req, ownerKey);

  if (action === "check" || action === "draft" || action === "note") {
    if (lock && contribution && impact) {
      const hash = whyHash(contribution, impact);
      if (hash !== lock.hash) {
        return NextResponse.json({ error: "confirmed_why_locked", locked: true }, { status: 409 });
      }
    }
    return NextResponse.json({ ok: true, locked: Boolean(lock) });
  }

  if (action === "confirm") {
    if (!contribution || !impact) {
      return NextResponse.json({ error: "empty" }, { status: 400 });
    }
    const hash = whyHash(contribution, impact);
    if (lock && lock.hash !== hash) {
      return NextResponse.json({ error: "confirmed_why_locked", locked: true }, { status: 409 });
    }
    const record: LockRecord = {
      ownerKey,
      hash,
      confirmedAt: body.confirmedAt || new Date().toISOString(),
      contribution,
      impact,
    };
    locks.set(ownerKey, record);
    const res = NextResponse.json({ ok: true, locked: true, hash });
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
