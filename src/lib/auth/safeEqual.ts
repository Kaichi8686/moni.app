import { createHash, timingSafeEqual } from "node:crypto";

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/**
 * 秘密の値（APIキー・管理者キーなど）を一定時間で比べる。サーバー専用。
 * `===` は違う文字が見つかった時点で終わるので、応答の速さから中身を推測されうる。
 * ハッシュで長さをそろえてから比べ、長さの違いでも早く終わらないようにしている。
 * どちらかが空・文字列以外なら必ず false。
 */
export function safeEqual(input: unknown, secret: unknown): boolean {
  if (typeof input !== "string" || typeof secret !== "string") return false;
  if (!input || !secret) return false;
  return timingSafeEqual(digest(input), digest(secret));
}
