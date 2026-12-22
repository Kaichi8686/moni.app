/** ドキュメントの白紙レイアウト。見出し文ではなく、用途ごとの区切りだけを置く。 */

export type DocumentTemplateId =
  | "idea"
  | "materials"
  | "meeting"
  | "plan"
  | "interview"
  | "retro";

export type DocumentLayoutSlot = {
  id: string;
  label: string;
  /** CSS grid-area 名 */
  area: string;
  minHeight: number;
};

export type DocumentTemplate = {
  id: DocumentTemplateId;
  label: string;
  description: string;
  columns: string;
  areas: string;
  slots: DocumentLayoutSlot[];
};

export type DocumentLayoutState = {
  id: DocumentTemplateId;
  slots: Record<string, string>;
};

const DEFAULT_TITLES = new Set(["", "無題", "無題のドキュメント", "新しいドキュメント"]);

/** 以前の見出しテンプレート。本文がそれだけなら、まだ書き始めていないとみなす */
const LEGACY_TEMPLATE_TEXTS = [
  "アイデア書き起こし アイデア きっかけ だれの、どんな困りごと いまはどうしているか このアイデアで変わること まだ決まっていないこと 次に試すこと",
  "資料まとめ この資料は何か 大事なポイント 背景・前提 わかったこと 残った疑問 プロジェクトで使うところ",
  "会議メモ 日時・場所 参加した人 話したこと 決まったこと やること 次回までに",
  "企画メモ 目的 だれのため やること 必要なもの 進め方 成功の目安",
  "聞き取りまとめ だれに聞いたか 聞いたこと 印象に残った言葉 課題として見えたこと 次に確かめること",
  "振り返り やったこと うまくいったこと うまくいかなかったこと 学んだこと 次に変えること",
];

export const DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    id: "idea",
    label: "アイデア書き起こし",
    description: "思いつきを、広い枠と左右の枠に分けて書く",
    columns: "1fr 1fr",
    areas: '"idea idea" "spark problem" "next next"',
    slots: [
      { id: "idea", label: "アイデア", area: "idea", minHeight: 148 },
      { id: "spark", label: "きっかけ", area: "spark", minHeight: 120 },
      { id: "problem", label: "困りごと", area: "problem", minHeight: 120 },
      { id: "next", label: "次に試すこと", area: "next", minHeight: 112 },
    ],
  },
  {
    id: "materials",
    label: "資料まとめ",
    description: "資料、要点、使いどころを別の枠に分ける",
    columns: "1.2fr 0.8fr",
    areas: '"source source" "points points" "learned use" "questions use"',
    slots: [
      { id: "source", label: "資料", area: "source", minHeight: 88 },
      { id: "points", label: "要点", area: "points", minHeight: 168 },
      { id: "learned", label: "わかったこと", area: "learned", minHeight: 112 },
      { id: "questions", label: "残った疑問", area: "questions", minHeight: 112 },
      { id: "use", label: "使いどころ", area: "use", minHeight: 232 },
    ],
  },
  {
    id: "meeting",
    label: "会議メモ",
    description: "話したことと、決まったこと・やることを分ける",
    columns: "1fr 1fr",
    areas: '"when when" "talk talk" "decided todo"',
    slots: [
      { id: "when", label: "日時・参加", area: "when", minHeight: 80 },
      { id: "talk", label: "話したこと", area: "talk", minHeight: 180 },
      { id: "decided", label: "決まったこと", area: "decided", minHeight: 128 },
      { id: "todo", label: "やること", area: "todo", minHeight: 128 },
    ],
  },
  {
    id: "plan",
    label: "企画メモ",
    description: "目的を上に置き、やることと必要なものを並べる",
    columns: "1fr 1fr",
    areas: '"goal goal" "todo needs" "success success"',
    slots: [
      { id: "goal", label: "目的", area: "goal", minHeight: 112 },
      { id: "todo", label: "やること", area: "todo", minHeight: 156 },
      { id: "needs", label: "必要なもの", area: "needs", minHeight: 156 },
      { id: "success", label: "成功の目安", area: "success", minHeight: 104 },
    ],
  },
  {
    id: "interview",
    label: "聞き取りまとめ",
    description: "相手、聞いた話、見えた課題を枠で分ける",
    columns: "1fr",
    areas: '"who" "heard" "issue"',
    slots: [
      { id: "who", label: "だれに聞いたか", area: "who", minHeight: 80 },
      { id: "heard", label: "聞いたこと", area: "heard", minHeight: 196 },
      { id: "issue", label: "見えた課題", area: "issue", minHeight: 140 },
    ],
  },
  {
    id: "retro",
    label: "振り返り",
    description: "やったことと、次に変えることを四つの枠に分ける",
    columns: "1fr 1fr",
    areas: '"did good" "bad next"',
    slots: [
      { id: "did", label: "やったこと", area: "did", minHeight: 148 },
      { id: "good", label: "うまくいったこと", area: "good", minHeight: 148 },
      { id: "bad", label: "うまくいかなかったこと", area: "bad", minHeight: 148 },
      { id: "next", label: "次に変えること", area: "next", minHeight: 148 },
    ],
  },
];

export function documentTemplateById(id: string): DocumentTemplate | undefined {
  return DOCUMENT_TEMPLATES.find((template) => template.id === id);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function decodeHtml(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\u00a0/g, " ");
}

export function emptyLayoutSlots(template: DocumentTemplate): Record<string, string> {
  return Object.fromEntries(template.slots.map((slot) => [slot.id, ""]));
}

export function serializeDocumentLayout(id: DocumentTemplateId, slots: Record<string, string>): string {
  const template = documentTemplateById(id);
  if (!template) return "<p><br /></p>";
  const body = template.slots
    .map((slot) => {
      const text = (slots[slot.id] ?? "").replace(/\r\n/g, "\n");
      const html = escapeHtml(text).replace(/\n/g, "<br />");
      return `<div data-doc-slot="${slot.id}">${html || "<br />"}</div>`;
    })
    .join("");
  return `<div data-doc-format="${id}">${body}</div>`;
}

export function parseDocumentLayout(html: string): DocumentLayoutState | null {
  const format = html.match(/data-doc-format="([a-z]+)"/);
  const id = format?.[1];
  const template = id ? documentTemplateById(id) : undefined;
  if (!template) return null;
  const slots = emptyLayoutSlots(template);
  const slotPattern = /<div[^>]*data-doc-slot="([^"]+)"[^>]*>([\s\S]*?)<\/div>/g;
  let match: RegExpExecArray | null;
  while ((match = slotPattern.exec(html))) {
    const slotId = match[1];
    if (!(slotId in slots)) continue;
    slots[slotId] = decodeHtml(match[2] ?? "").replace(/\n+$/g, "");
  }
  return { id: template.id, slots };
}

function plainDocumentText(htmlOrText: string): string {
  return htmlOrText
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#160;/g, " ")
    .replace(/\u00a0/g, " ")
    .replace(/\u200b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isUnusedLegacyTemplate(htmlOrText: string): boolean {
  const text = plainDocumentText(htmlOrText);
  return LEGACY_TEMPLATE_TEXTS.includes(text);
}

/** 文字も画像もないドキュメントか。空の区切りレイアウトと、未記入の旧見出しも空白とみなす */
export function isBlankDocumentContent(htmlOrText: string): boolean {
  const raw = htmlOrText.trim();
  if (!raw) return true;
  if (/<img\b/i.test(raw)) return false;
  const layout = parseDocumentLayout(raw);
  if (layout) return Object.values(layout.slots).every((value) => !value.trim());
  if (isUnusedLegacyTemplate(raw)) return true;
  return plainDocumentText(raw).length === 0;
}

export function documentHasWriting(htmlOrText: string): boolean {
  return !isBlankDocumentContent(htmlOrText);
}

export function isDefaultDocumentTitle(title: string): boolean {
  return DEFAULT_TITLES.has(title.trim());
}
