export const APP_NOTE_TITLE = "アプリのまとめ";

export type AppNoteInput = {
  projectName: string;
  goal: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function blank(hint: string): string {
  return `<p data-doc-hint="${escapeHtml(hint)}"><br /></p>`;
}

const SECTIONS: ReadonlyArray<[heading: string, hint: string]> = [
  ["ひとことで言うと", "このアプリを一文で説明する"],
  ["だれのためのアプリ", "使ってほしい人と、その人が困っていること"],
  ["できること", "おもな機能を箇条書きで"],
  ["使い方の流れ", "ひらいてから使い終わるまでの流れ"],
  ["画面", "どんな画面があるか、それぞれ何をするところか"],
  ["こだわったところ", "工夫したところ、ほかと違うところ"],
  ["これから足したいこと", "次に作りたい機能や直したいところ"],
];

/**
 * アプリについて自分の言葉でまとめるドキュメントの下書き。見出しだけ入れて、中身は本人が書く。
 */
export function buildAppNoteHtml(input: AppNoteInput): string {
  const project = input.projectName.trim();
  const goal = input.goal.trim();
  const parts = [`<h1>${escapeHtml(APP_NOTE_TITLE)}</h1>`];
  if (project) parts.push(`<p>${escapeHtml(project)}</p>`);
  if (goal) parts.push(`<p>ゴール: ${escapeHtml(goal)}</p>`);
  for (const [heading, hint] of SECTIONS) {
    parts.push(`<h2>${escapeHtml(heading)}</h2>`, blank(hint), blank(""));
  }
  return parts.join("");
}
