export type ProjectDocumentRow = {
  id: string;
  title: string;
  content: string;
  updated_at: string;
  updated_by: string | null;
};

export function plainTextFromDocContent(htmlOrText: string): string {
  const s = htmlOrText.trim();
  if (!s) return "";
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

const ENTITIES: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" };

/** 一覧に出す書き出し。先頭に題名と同じ見出しがあれば、くり返さない */
export function docExcerpt(content: string, title: string, max = 90): string {
  // 太字などの途中の印では区切らず、段落や見出しの切れ目だけ空ける
  const text = content
    .replace(/<\/?(p|div|h[1-6]|li|ul|ol|br|tr|td|blockquote)\b[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (_, name: string) => ENTITIES[name] ?? " ")
    .replace(/\s+/g, " ")
    .trim();
  const name = title.trim();
  const body = name && text.startsWith(name) ? text.slice(name.length).trim() : text;
  return body.length > max ? `${body.slice(0, max)}…` : body;
}

export function wordCountFromDocContent(htmlOrText: string): number {
  const t = plainTextFromDocContent(htmlOrText);
  if (!t) return 0;
  return t.split(/\s+/).filter(Boolean).length;
}

/** A4 縦横比（210:297）に合わせた最小幅のページ高さ（px） */
export function a4MinHeightForWidth(widthPx: number): number {
  return Math.round(widthPx * (297 / 210));
}
