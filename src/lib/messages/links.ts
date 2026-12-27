// 日本語の文の途中に貼っても、句読点やかっこを巻き込まない
const URL_RE = /(?:https?:\/\/|www\.)[^\s<>"'、。，．「」『』（）【】！？]+/gi;

type Part = { text: string; href?: string };

/** 本文を、リンクとそれ以外に分ける */
export function splitLinks(content: string): Part[] {
  const parts: Part[] = [];
  let last = 0;
  for (const match of content.matchAll(URL_RE)) {
    let text = match[0].replace(/[.,!?;:]+$/, "");
    // 「(https://example.com)」の閉じかっこは文のもの。URL 内で開いていれば残す
    while (text.endsWith(")") && text.split(")").length > text.split("(").length) text = text.slice(0, -1);
    const href = /^www\./i.test(text) ? `https://${text}` : text;
    if (!URL.canParse(href)) continue;
    if (match.index > last) parts.push({ text: content.slice(last, match.index) });
    parts.push({ text, href });
    last = match.index + text.length;
  }
  if (last < content.length) parts.push({ text: content.slice(last) });
  return parts;
}

export function firstUrl(content: string): string | null {
  return splitLinks(content).find((part) => part.href)?.href ?? null;
}
