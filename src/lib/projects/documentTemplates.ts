/** ドキュメントの書き方フォーマット。作業スペースの自由書きと対になる、見出し付きのまとめ用。 */

export type DocumentTemplateId =
  | "idea"
  | "materials"
  | "meeting"
  | "plan"
  | "interview"
  | "retro";

export type DocumentTemplate = {
  id: DocumentTemplateId;
  label: string;
  description: string;
  /** 見出しの並び。カードのプレビューに使う */
  outline: string[];
  html: string;
};

const DEFAULT_TITLES = new Set(["", "無題", "無題のドキュメント", "新しいドキュメント"]);

function section(heading: string, body: string): string {
  return `<h2>${heading}</h2>${body}`;
}

function blank(): string {
  return "<p><br /></p>";
}

function lines(count: number): string {
  return Array.from({ length: count }, () => blank()).join("");
}

export const DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    id: "idea",
    label: "アイデア書き起こし",
    description: "思いつきを、きっかけから次の一歩まで残す",
    outline: ["アイデア", "きっかけ", "困りごと", "変わること", "次に試すこと"],
    html: [
      "<h1>アイデア書き起こし</h1>",
      section("アイデア", blank()),
      section("きっかけ", blank()),
      section("だれの、どんな困りごと", blank()),
      section("いまはどうしているか", blank()),
      section("このアイデアで変わること", blank()),
      section("まだ決まっていないこと", lines(2)),
      section("次に試すこと", blank()),
    ].join(""),
  },
  {
    id: "materials",
    label: "資料まとめ",
    description: "読んだ資料の要点と、使いどころを整理する",
    outline: ["資料", "要点", "わかったこと", "疑問", "使いどころ"],
    html: [
      "<h1>資料まとめ</h1>",
      section("この資料は何か", blank()),
      section("大事なポイント", lines(3)),
      section("背景・前提", blank()),
      section("わかったこと", blank()),
      section("残った疑問", lines(2)),
      section("プロジェクトで使うところ", blank()),
    ].join(""),
  },
  {
    id: "meeting",
    label: "会議メモ",
    description: "話したこと、決まったこと、宿題を分けて書く",
    outline: ["日時", "話したこと", "決まったこと", "やること"],
    html: [
      "<h1>会議メモ</h1>",
      section("日時・場所", blank()),
      section("参加した人", blank()),
      section("話したこと", lines(3)),
      section("決まったこと", lines(2)),
      section("やること", lines(2)),
      section("次回までに", blank()),
    ].join(""),
  },
  {
    id: "plan",
    label: "企画メモ",
    description: "目的、やること、成功の目安を先に書く",
    outline: ["目的", "だれのため", "やること", "必要なもの", "成功の目安"],
    html: [
      "<h1>企画メモ</h1>",
      section("目的", blank()),
      section("だれのため", blank()),
      section("やること", lines(3)),
      section("必要なもの", lines(2)),
      section("進め方", blank()),
      section("成功の目安", blank()),
    ].join(""),
  },
  {
    id: "interview",
    label: "聞き取りまとめ",
    description: "聞いた話を、言葉と課題に分けて残す",
    outline: ["相手", "聞いたこと", "印象に残った言葉", "見えた課題"],
    html: [
      "<h1>聞き取りまとめ</h1>",
      section("だれに聞いたか", blank()),
      section("聞いたこと", lines(3)),
      section("印象に残った言葉", blank()),
      section("課題として見えたこと", blank()),
      section("次に確かめること", lines(2)),
    ].join(""),
  },
  {
    id: "retro",
    label: "振り返り",
    description: "やったことと、次に変えることを書く",
    outline: ["やったこと", "うまくいったこと", "学んだこと", "次に変えること"],
    html: [
      "<h1>振り返り</h1>",
      section("やったこと", blank()),
      section("うまくいったこと", blank()),
      section("うまくいかなかったこと", blank()),
      section("学んだこと", blank()),
      section("次に変えること", blank()),
    ].join(""),
  },
];

export function documentTemplateById(id: string): DocumentTemplate | undefined {
  return DOCUMENT_TEMPLATES.find((template) => template.id === id);
}

/** 文字も画像もないドキュメントか。空段落だけの本文も空白とみなす */
export function isBlankDocumentContent(htmlOrText: string): boolean {
  const raw = htmlOrText.trim();
  if (!raw) return true;
  if (/<img\b/i.test(raw)) return false;
  const text = raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#160;/g, " ")
    .replace(/\u00a0/g, " ")
    .replace(/\u200b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length === 0;
}

export function isDefaultDocumentTitle(title: string): boolean {
  return DEFAULT_TITLES.has(title.trim());
}
