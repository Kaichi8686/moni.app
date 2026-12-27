import sharp from "sharp";
import { decodeHtml, parsePreview } from "@/lib/linkPreview/parseHtml";
import { safeFetch } from "@/lib/linkPreview/safeFetch";
import type { LinkPreview } from "@/lib/linkPreview/types";

/** ロボットよけの画面の題名。ページの紹介としては出さない */
const BOT_WALL = /^(just a moment|client challenge|attention required|access denied|are you a robot|403 forbidden)/i;

/** ページ本体がロボットに中身を返さないサイトは、公式の oEmbed から読む */
function oembedUrl(page: URL): string | null {
  const host = page.hostname.replace(/^(www|m|music)\./, "");
  const target = encodeURIComponent(page.href);
  if (host === "youtube.com" || host === "youtu.be") return `https://www.youtube.com/oembed?format=json&url=${target}`;
  if (host === "tiktok.com") return `https://www.tiktok.com/oembed?url=${target}`;
  return null;
}

async function loadOembed(endpoint: string, signal: AbortSignal) {
  const { body } = await safeFetch(endpoint, { accept: "application/json", maxBytes: 200_000, signal });
  const json = JSON.parse(body.toString("utf8")) as Record<string, unknown>;
  if (typeof json.title !== "string" || !json.title.trim()) throw new Error("no title");
  return {
    title: json.title.trim().slice(0, 200),
    siteName: typeof json.provider_name === "string" ? json.provider_name.slice(0, 80) : "",
    imageUrl: typeof json.thumbnail_url === "string" ? json.thumbnail_url : undefined,
  };
}

async function loadPage(url: string, signal: AbortSignal) {
  const page = await safeFetch(url, {
    accept: "text/html,application/xhtml+xml",
    maxBytes: 1_000_000,
    signal,
    stopAt: "</head>",
  });
  if (!/html/i.test(page.contentType)) throw new Error("not html");
  return parsePreview(decodeHtml(page.body, page.contentType), page.url);
}

async function loadImage(url: string, signal: AbortSignal): Promise<string | undefined> {
  try {
    const { body, contentType } = await safeFetch(url, { accept: "image/*", maxBytes: 6_000_000, signal });
    if (!/^image\/(jpe?g|png|webp|gif|avif)/i.test(contentType)) return undefined;
    const small = await sharp(body, { limitInputPixels: 40_000_000 })
      .resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 72 })
      .toBuffer();
    return `data:image/jpeg;base64,${small.toString("base64")}`;
  } catch {
    // 写真だけ取れなくても、タイトルは見せる
    return undefined;
  }
}

/** 読めなければ例外。呼ぶ側で「紹介なし」にする */
export async function loadPreview(url: string): Promise<LinkPreview> {
  const page = new URL(url);
  const signal = AbortSignal.timeout(6000);
  const oembed = oembedUrl(page);
  const found = oembed
    ? await loadOembed(oembed, signal).catch(() => loadPage(url, signal))
    : await loadPage(url, signal);
  if (!found.title || BOT_WALL.test(found.title)) throw new Error("no title");
  return {
    title: found.title,
    siteName: found.siteName || page.hostname.replace(/^www\./, ""),
    image: found.imageUrl ? await loadImage(found.imageUrl, AbortSignal.timeout(5000)) : undefined,
  };
}
