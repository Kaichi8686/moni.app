import assert from "node:assert/strict";
import { safeEqual } from "@/lib/auth/safeEqual";
import { verifyCronRequest } from "@/lib/auth/verifyCronSecret";

assert.equal(safeEqual("secret-key", "secret-key"), true);
assert.equal(safeEqual("ひみつ🔑", "ひみつ🔑"), true);
assert.equal(safeEqual("secret-kez", "secret-key"), false);
assert.equal(safeEqual("secret", "secret-key"), false);

// 未設定の秘密に空の値で通れないこと
assert.equal(safeEqual("", ""), false);
assert.equal(safeEqual(undefined, undefined), false);
assert.equal(safeEqual(null, "secret-key"), false);
// JSON から文字列以外が来ても例外にならないこと
assert.equal(safeEqual(["secret-key"], "secret-key"), false);

const cron = (token?: string) =>
  verifyCronRequest(
    new Request("https://example.com/api/cron/check", {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    }),
  ).ok;

process.env.CRON_SECRET = "cron-secret";
assert.equal(cron("cron-secret"), true);
assert.equal(cron("cron-secreT"), false);
assert.equal(cron(), false);
delete process.env.CRON_SECRET;
assert.equal(cron("cron-secret"), false);

console.log("safeEqual tests passed");
