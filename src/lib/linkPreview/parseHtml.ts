const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(text: string): string {
  return text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec?: string, hex?: string, name?: string) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? all;
    const code = dec ? Number(dec) : parseInt(hex ?? "", 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

const clean = (text: string | undefined) => decodeEntities(text ?? "").replace(/\s+/g, " ").trim();

function metaTags(html: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    const attrs = new Map<string, string>();
    for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
      attrs.set(m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? "");
    }
    const key = (attrs.get("property") ?? attrs.get("name"))?.toLowerCase();
    const content = clean(attrs.get("content"));
    if (key && content && !found.has(key)) found.set(key, content);
  }
  return found;
}

/** ページの紹介に使うタイトル・サイト名・写真の URL を読む */
export function parsePreview(html: string, pageUrl: string) {
  const meta = metaTags(html);
  const title =
    meta.get("og:title") || meta.get("twitter:title") || clean(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]);
  const image = meta.get("og:image:secure_url") || meta.get("og:image") || meta.get("twitter:image");
  return {
    title: title.slice(0, 200),
    siteName: (meta.get("og:site_name") || new URL(pageUrl).hostname.replace(/^www\./, "")).slice(0, 80),
    imageUrl: image && URL.canParse(image, pageUrl) ? new URL(image, pageUrl).href : undefined,
  };
}

/** 古い日本語サイトの Shift_JIS / EUC-JP も読めるようにする */
export function decodeHtml(body: Uint8Array, contentType: string): string {
  const head = new TextDecoder("latin1").decode(body.subarray(0, 2048));
  const charset = /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ?? /charset=["']?([\w-]+)/i.exec(head)?.[1];
  try {
    return new TextDecoder(charset || "utf-8").decode(body);
  } catch {
    return new TextDecoder().decode(body);
  }
}
