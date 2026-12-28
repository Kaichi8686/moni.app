/** ドキュメントのテンプレート。Google ドキュメントや議事録と同じく、見出しの下に続けて書く。 */

export type DocumentTemplateId =
  | "idea"
  | "materials"
  | "meeting"
  | "plan"
  | "interview"
  | "retro";

export type DocumentTemplateBlock =
  | { type: "h1" | "h2"; text: string }
  | { type: "p"; hint?: string; lines?: number }
  | { type: "line"; label: string; hint?: string }
  | { type: "ul" | "ol"; hints: string[] };

export type DocumentTemplate = {
  id: DocumentTemplateId;
  label: string;
  description: string;
  /** 参考にした型。画面には出さず、構成の根拠として残す */
  basedOn: string;
  blocks: DocumentTemplateBlock[];
};

export type DocumentLayoutSlot = {
  id: string;
  label: string;
  area: string;
  minHeight: number;
};

export type LegacyDocumentLayout = {
  id: DocumentTemplateId;
  label: string;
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
  "アイデア だれの、どんな困りごと いまはどうしているか アイデア まだ決まっていないこと 最初に試すこと",
  "調べたこと 資料 大事なポイント わかったこと まだわからないこと プロジェクトで使うところ",
  "会議メモ 日時 参加者 話したこと 決まったこと やること 次回",
  "企画の下書き だれのため やること 必要なもの 進め方 うまくいったと言える状態",
  "聞き取りメモ だれに いつ 聞いたこと 印象に残った言葉 課題として見えたこと 次に確かめること",
  "振り返り やったこと よかったこと 困ったこと 次に変えること",
];

/** 枠で区切っていた旧レイアウト。保存済みの本文を、続けて書ける文書へ戻すために残す */
export const LEGACY_DOCUMENT_LAYOUTS: LegacyDocumentLayout[] = [
  {
    id: "idea",
    label: "アイデア書き起こし",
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
    slots: [
      { id: "who", label: "だれに聞いたか", area: "who", minHeight: 80 },
      { id: "heard", label: "聞いたこと", area: "heard", minHeight: 196 },
      { id: "issue", label: "見えた課題", area: "issue", minHeight: 140 },
    ],
  },
  {
    id: "retro",
    label: "振り返り",
    slots: [
      { id: "did", label: "やったこと", area: "did", minHeight: 148 },
      { id: "good", label: "うまくいったこと", area: "good", minHeight: 148 },
      { id: "bad", label: "うまくいかなかったこと", area: "bad", minHeight: 148 },
      { id: "next", label: "次に変えること", area: "next", minHeight: 148 },
    ],
  },
];

export const DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    id: "idea",
    label: "アイデア",
    description: "だれの困りごとかから、最初に試すことまで書く",
    basedOn: "顧客の困りごとを先に書く課題インタビューと、Google ドキュメントの企画メモ",
    blocks: [
      { type: "h1", text: "アイデア" },
      { type: "h2", text: "だれの、どんな困りごと" },
      { type: "p", hint: "いつ、どこで、何に困っているか", lines: 1 },
      { type: "h2", text: "いまはどうしているか" },
      { type: "p", hint: "いまのやり方と、うまくいかないところ", lines: 1 },
      { type: "h2", text: "どう変えるか" },
      { type: "p", hint: "その困りごとを、どう楽にするか", lines: 1 },
      { type: "h2", text: "まだ決まっていないこと" },
      { type: "ul", hints: ["まだ決められないこと", ""] },
      { type: "h2", text: "最初に試すこと" },
      { type: "ol", hints: ["今週できる小さな試し", ""] },
    ],
  },
  {
    id: "materials",
    label: "調べたこと",
    description: "知りたかったことから、プロジェクトで使うところまで書く",
    basedOn: "調べ学習のまとめ。問い、資料、抜き出した事実、自分の言葉、残った疑問、使いどころ",
    blocks: [
      { type: "h1", text: "調べたこと" },
      { type: "line", label: "調べた日", hint: "日付" },
      { type: "h2", text: "知りたかったこと" },
      { type: "p", hint: "何を確かめたくて調べたか", lines: 1 },
      { type: "h2", text: "見た資料" },
      { type: "ul", hints: ["資料の名前やリンク", ""] },
      { type: "h2", text: "資料から抜き出したこと" },
      { type: "ul", hints: ["書いてあった事実や数字", "", ""] },
      { type: "h2", text: "自分の言葉でわかったこと" },
      { type: "p", hint: "抜き出したことを、自分の言葉で短く", lines: 1 },
      { type: "h2", text: "まだわからないこと" },
      { type: "ul", hints: ["次に調べること、まだ言えないこと", ""] },
      { type: "h2", text: "プロジェクトで使うところ" },
      { type: "p", hint: "どの作業で、どう使うか", lines: 1 },
    ],
  },
  {
    id: "meeting",
    label: "会議メモ",
    description: "話したこと、決まったこと、やることを分けて書く",
    basedOn: "Google ドキュメントの会議メモと、日時・決定事項・担当つき宿題の議事録",
    blocks: [
      { type: "h1", text: "会議メモ" },
      { type: "line", label: "日時", hint: "日付と時間" },
      { type: "line", label: "参加者", hint: "名前" },
      { type: "h2", text: "話したこと" },
      { type: "p", hint: "話題ごとに、出た意見", lines: 1 },
      { type: "h2", text: "決まったこと" },
      { type: "ul", hints: ["何を、どうすると決めたか", ""] },
      { type: "h2", text: "決まらなかったこと" },
      { type: "ul", hints: ["持ち帰りになったこと", ""] },
      { type: "h2", text: "やること" },
      { type: "ul", hints: ["だれが・いつまでに・何をする", ""] },
      { type: "h2", text: "次回" },
      { type: "p", hint: "日時と、持ち寄ること", lines: 1 },
    ],
  },
  {
    id: "plan",
    label: "企画の下書き",
    description: "なぜやるかから、うまくいった状態まで書く",
    basedOn: "Google ドキュメントの企画書。背景、対象、進め方、成功の目安",
    blocks: [
      { type: "h1", text: "企画の下書き" },
      { type: "h2", text: "なぜやるか" },
      { type: "p", hint: "いま困っていること、やりたい理由", lines: 1 },
      { type: "h2", text: "だれのため" },
      { type: "p", hint: "届けたい人と、その人の状況", lines: 1 },
      { type: "h2", text: "やること" },
      { type: "p", hint: "当日や期間中に起きること", lines: 1 },
      { type: "h2", text: "必要なもの" },
      { type: "ul", hints: ["人", "もの・お金・場所"] },
      { type: "h2", text: "進め方" },
      { type: "ol", hints: ["最初の一歩", "その次", ""] },
      { type: "h2", text: "うまくいったと言える状態" },
      { type: "p", hint: "あとから見て判断できる目安", lines: 1 },
    ],
  },
  {
    id: "interview",
    label: "聞き取りメモ",
    description: "聞いた事実と、相手の言葉を分けて残す",
    basedOn: "聞き取り調査のメモ。相手、目的、事実、引用、次に確かめること",
    blocks: [
      { type: "h1", text: "聞き取りメモ" },
      { type: "line", label: "だれに", hint: "相手と、どんな関係か" },
      { type: "line", label: "いつ", hint: "日付と場所" },
      { type: "h2", text: "聞いた目的" },
      { type: "p", hint: "何を確かめたかったか", lines: 1 },
      { type: "h2", text: "聞いたこと" },
      { type: "p", hint: "相手が実際にしていたこと", lines: 1 },
      { type: "h2", text: "印象に残った言葉" },
      { type: "p", hint: "できるだけ、相手の言葉のまま", lines: 1 },
      { type: "h2", text: "課題として見えたこと" },
      { type: "p", hint: "話から見えた困りごと", lines: 1 },
      { type: "h2", text: "次に確かめること" },
      { type: "ul", hints: ["まだ聞けていないこと", ""] },
    ],
  },
  {
    id: "retro",
    label: "振り返り",
    description: "続けること、困ったこと、次に試すことを書く",
    basedOn: "KPTの振り返り。続けること、困ったこと、次に試すこと",
    blocks: [
      { type: "h1", text: "振り返り" },
      { type: "h2", text: "やったこと" },
      { type: "p", hint: "今回、実際に進めたこと", lines: 1 },
      { type: "h2", text: "続けること" },
      { type: "ul", hints: ["うまくいったので続けること", ""] },
      { type: "h2", text: "困ったこと" },
      { type: "ul", hints: ["うまくいかなかったこと", ""] },
      { type: "h2", text: "次に試すこと" },
      { type: "ul", hints: ["次に変えることを1つ", ""] },
    ],
  },
];

export function documentTemplateById(id: string): DocumentTemplate | undefined {
  return DOCUMENT_TEMPLATES.find((template) => template.id === id);
}

export function legacyDocumentLayoutById(id: string): LegacyDocumentLayout | undefined {
  return LEGACY_DOCUMENT_LAYOUTS.find((layout) => layout.id === id);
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

function hintAttr(hint?: string): string {
  const text = hint?.trim();
  return text ? ` data-doc-hint="${escapeHtml(text)}"` : "";
}

function emptyParagraph(hint?: string): string {
  return `<p${hintAttr(hint)}><br /></p>`;
}

function paragraphLines(count: number, hint?: string): string {
  const lines = Math.max(1, count);
  return Array.from({ length: lines }, (_, index) => emptyParagraph(index === 0 ? hint : undefined)).join("");
}

function listHtml(tag: "ul" | "ol", hints: string[]): string {
  const items = (hints.length > 0 ? hints : [""])
    .map((hint) => `<li${hintAttr(hint)}><br /></li>`)
    .join("");
  return `<${tag}>${items}</${tag}>`;
}

function writtenParagraphs(text: string): string {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  if (lines.every((line) => !line.trim())) return `${emptyParagraph("ここに書く")}${emptyParagraph()}`;
  return lines.map((line) => `<p>${line.trim() ? escapeHtml(line) : "<br />"}</p>`).join("");
}

export function serializeDocumentTemplate(template: DocumentTemplate): string {
  return template.blocks
    .map((block) => {
      if (block.type === "h1" || block.type === "h2") return `<${block.type}>${escapeHtml(block.text)}</${block.type}>`;
      if (block.type === "line") {
        return `<p data-doc-field="label"><b>${escapeHtml(block.label)}</b></p>${emptyParagraph(block.hint)}`;
      }
      if (block.type === "p") return paragraphLines(block.lines ?? 1, block.hint);
      if (block.type === "ul" || block.type === "ol") return listHtml(block.type, block.hints);
      return "";
    })
    .join("");
}

export function emptyLayoutSlots(layout: LegacyDocumentLayout): Record<string, string> {
  return Object.fromEntries(layout.slots.map((slot) => [slot.id, ""]));
}

export function serializeDocumentLayout(id: DocumentTemplateId, slots: Record<string, string>): string {
  const layout = legacyDocumentLayoutById(id);
  if (!layout) return "<p><br /></p>";
  const body = layout.slots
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
  const layout = id ? legacyDocumentLayoutById(id) : undefined;
  if (!layout) return null;
  const slots = emptyLayoutSlots(layout);
  const slotPattern = /<div[^>]*data-doc-slot="([^"]+)"[^>]*>([\s\S]*?)<\/div>/g;
  let match: RegExpExecArray | null;
  while ((match = slotPattern.exec(html))) {
    const slotId = match[1];
    if (!(slotId in slots)) continue;
    slots[slotId] = decodeHtml(match[2] ?? "").replace(/\n+$/g, "");
  }
  return { id: layout.id, slots };
}

/** 旧い枠レイアウトを、見出しの下へ続けて書ける本文に直す */
export function layoutToDocumentHtml(layout: DocumentLayoutState): string {
  const definition = legacyDocumentLayoutById(layout.id);
  if (!definition) return "<p><br /></p>";
  return definition.slots
    .map((slot) => `<h2>${escapeHtml(slot.label)}</h2>${writtenParagraphs(layout.slots[slot.id] ?? "")}`)
    .join("");
}

export function documentHtmlFromStored(content: string): string {
  const parsed = parseDocumentLayout(content);
  if (parsed) return layoutToDocumentHtml(parsed);
  return content;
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

function unusedTemplateTexts(): string[] {
  return DOCUMENT_TEMPLATES.map((template) => plainDocumentText(serializeDocumentTemplate(template)));
}

/** 見出しと案内だけの、まだ書き始めていないテンプレートか */
export function isUnusedDocumentTemplate(htmlOrText: string): boolean {
  const text = plainDocumentText(htmlOrText);
  if (!text) return false;
  return unusedTemplateTexts().includes(text) || isUnusedLegacyTemplate(htmlOrText);
}

/** 文字も画像もないドキュメントか。空の区切りレイアウトと、未記入のテンプレートも空白とみなす */
export function isBlankDocumentContent(htmlOrText: string): boolean {
  const raw = htmlOrText.trim();
  if (!raw) return true;
  if (/<img\b/i.test(raw)) return false;
  const layout = parseDocumentLayout(raw);
  if (layout) return Object.values(layout.slots).every((value) => !value.trim());
  if (isUnusedDocumentTemplate(raw)) return true;
  return plainDocumentText(raw).length === 0;
}

export function documentHasWriting(htmlOrText: string): boolean {
  return !isBlankDocumentContent(htmlOrText);
}

export function isDefaultDocumentTitle(title: string): boolean {
  return DEFAULT_TITLES.has(title.trim());
}

export function templatePreviewLines(template: DocumentTemplate): string[] {
  return template.blocks
    .filter((block): block is Extract<DocumentTemplateBlock, { type: "h1" | "h2" }> => block.type === "h1" || block.type === "h2")
    .map((block) => block.text)
    .slice(0, 4);
}
