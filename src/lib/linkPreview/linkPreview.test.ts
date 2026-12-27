import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { decodeHtml, parsePreview } from "@/lib/linkPreview/parseHtml";
import { isAllowedUrl, isPublicAddress, safeFetch } from "@/lib/linkPreview/safeFetch";
import { firstUrl, splitLinks } from "@/lib/messages/links";

describe("splitLinks", () => {
  it("日本語の文に混ざった URL だけを取り出す", () => {
    assert.equal(firstUrl("これ見て→https://example.com/a?b=1。すごい"), "https://example.com/a?b=1");
    assert.equal(firstUrl("(https://example.com/x)"), "https://example.com/x");
    assert.equal(firstUrl("https://ja.wikipedia.org/wiki/A_(B)"), "https://ja.wikipedia.org/wiki/A_(B)");
    assert.equal(firstUrl("www.example.com."), "https://www.example.com");
    assert.equal(firstUrl("リンクなし"), null);
  });
  it("つなげると元の本文に戻る", () => {
    const text = "a https://x.jp/1, b (https://y.jp/2) おわり";
    assert.equal(splitLinks(text).map((p) => p.text).join(""), text);
  });
});

describe("parsePreview", () => {
  it("OG タグを、属性の順番によらず読む", () => {
    const html = `<head><title>x</title><meta content="A &amp; B&#x3042;" property="og:title"><meta property='og:image' content='/i.png'></head>`;
    assert.deepEqual(parsePreview(html, "https://www.a.jp/p"), {
      title: "A & Bあ",
      siteName: "a.jp",
      imageUrl: "https://www.a.jp/i.png",
    });
  });
  it("OG タグがなければ title を使う", () => {
    assert.equal(parsePreview("<title>\n 文化祭 \n</title>", "https://a.jp/").title, "文化祭");
  });
  it("Shift_JIS を読む", () => {
    const body = Buffer.concat([Buffer.from('<meta charset="Shift_JIS"><title>'), Buffer.from([0x82, 0xa0]), Buffer.from("</title>")]);
    assert.equal(parsePreview(decodeHtml(body, "text/html"), "https://a.jp/").title, "あ");
  });
});

describe("safeFetch", () => {
  it("内部のアドレスを通さない", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "::ffff:127.0.0.1", "fd00::1", "fe80::1", "64:ff9b::7f00:1", "2002:7f00:1::"]) {
      assert.equal(isPublicAddress(ip), false, ip);
    }
    for (const ip of ["8.8.8.8", "140.82.112.3", "2606:4700::1111"]) assert.equal(isPublicAddress(ip), true, ip);
  });
  it("危ない URL を通さない", () => {
    for (const url of ["http://127.0.0.1/", "http://2130706433/", "http://0x7f.1/", "http://[::1]/", "http://localhost/", "file:///etc/passwd", "https://a.jp:8080/", "https://u:p@a.jp/"]) {
      assert.equal(isAllowedUrl(new URL(url)), false, url);
    }
  });
  it("内部を指す名前には、つなぐ段階で止まる", async () => {
    const options = { accept: "*/*", maxBytes: 100, signal: AbortSignal.timeout(5000) };
    await assert.rejects(safeFetch("http://localhost.localdomain/", options));
    await assert.rejects(safeFetch("http://127.0.0.1/", options), /blocked url/);
  });
});
