import { NextResponse } from "next/server";
import { geminiChat } from "@/lib/ai/geminiMessages";
import { buildCoachSystemPrompt, sanitizeCoachText } from "@/lib/ai/studentCoachPrompt";
import { parseUserSituation } from "@/lib/projects/userSituation";
import { isMissionSize, type MissionSize } from "@/lib/workspace/missionSize";

/**
 * ステップ（どうなっていたいか）を達成するためのミッション案を出す（Gemini）。
 * splitTitle があるときは、その大きいミッションを小さく分ける案を出す。
 */

type Body = {
  projectName?: string;
  goal?: string;
  waypoint?: string;
  stepTitle?: string;
  /** できたの目印 */
  stepMark?: string;
  /** このステップにすでにあるミッション */
  existing?: string[];
  /** もう見せた案（ほかの案を出すとき） */
  avoid?: string[];
  splitTitle?: string;
  userSituation?: string;
};

type Idea = { title: string; days: MissionSize };

const RULES = `【ミッションのルール（上のタスクの大きさのルールより、こちらを優先する）】
- ミッションは、ステップの状態にたどり着くために「すること」。「〜する」「〜を聞く」「〜を作る」のように動詞で終える。
- 1つのミッションは、学校に通いながら2日〜1週間で終わる大きさにする。days は 2 / 3 / 7 のどれか。
- 全部やり終えたら、ステップの目印を満たせる見込みが高い組み合わせにする。
- やる順番に並べる。最初の1つは、いちばん気軽に始められるものにする。
- 人数・枚数・場所など、終わったかどうかが分かる言葉を入れる。
- 中学生にも分かる短い言葉（8〜24字）。カタカナ語や専門用語は使わない。
- すでにあるミッションや、もう見せた案と同じ内容は出さない。

出力はJSONのみ。missions に入れる。`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    missions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { title: { type: "STRING" }, days: { type: "INTEGER" } },
        required: ["title", "days"],
      },
    },
  },
  required: ["missions"],
};

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanList(raw: unknown, maxItems: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => clean(item, 120))
    .filter(Boolean)
    .slice(0, maxItems);
}

function toSize(raw: unknown): MissionSize {
  const days = Number(raw);
  if (isMissionSize(days)) return days;
  if (!Number.isFinite(days) || days <= 2) return 2;
  return days <= 4 ? 3 : 7;
}

function parseIdeas(text: string, exclude: Set<string>, max: number): Idea[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.match(/\{[\s\S]*\}/)?.[0] ?? text);
  } catch {
    return [];
  }
  const list = (parsed as { missions?: unknown })?.missions;
  if (!Array.isArray(list)) return [];
  const seen = new Set(exclude);
  const ideas: Idea[] = [];
  for (const item of list as { title?: unknown; days?: unknown }[]) {
    const title = sanitizeCoachText(clean(item?.title, 80));
    if (!title || seen.has(title)) continue;
    seen.add(title);
    ideas.push({ title, days: toSize(item?.days) });
  }
  return ideas.slice(0, max);
}

/** AIが使えないときの、どのステップでも使える進め方 */
const OFFLINE: Idea[] = [
  { title: "身近な3人に話して感想を聞く", days: 2 },
  { title: "聞いたことを紙1枚にまとめる", days: 2 },
  { title: "まとめた紙を先生か仲間に見せる", days: 3 },
  { title: "もらった意見で1つ直してみる", days: 7 },
  { title: "必要なものと人を書き出す", days: 2 },
  { title: "うまくいった例を3つ調べる", days: 3 },
];

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Body;
    const stepTitle = clean(body.stepTitle, 200);
    const splitTitle = clean(body.splitTitle, 120);
    if (!stepTitle && !splitTitle) {
      return NextResponse.json({ error: "ステップが必要です。" }, { status: 400 });
    }
    const existing = cleanList(body.existing, 20);
    const avoid = cleanList(body.avoid, 20);
    const exclude = new Set([...existing, ...avoid]);

    const context = `プロジェクト: ${clean(body.projectName, 120) || "（なし）"}
ゴール: ${clean(body.goal, 400) || "（なし）"}
いま向かっている中間地点: ${clean(body.waypoint, 300) || "（なし）"}
いまのステップ（どうなっていたいか）: ${stepTitle || "（なし）"}
できたの目印: ${clean(body.stepMark, 300) || "（まだ決めていない）"}
すでにあるミッション: ${existing.length ? existing.map((s) => `・${s}`).join("\n") : "（なし）"}
もう見せた案: ${avoid.length ? avoid.map((s) => `・${s}`).join("\n") : "（なし）"}`;

    const ask = splitTitle
      ? `次のミッションは1週間より長くかかりそうです。2〜3個の小さなミッションに分けてください。\n分けるミッション: ${splitTitle}`
      : "このステップを達成するためのミッションを4つ、やる順に出してください。";

    const ai = await geminiChat({
      system: buildCoachSystemPrompt({ userSituation: parseUserSituation(body.userSituation), extraRules: RULES }),
      messages: [{ role: "user", content: `${context}\n\n${ask}` }],
      responseSchema: SCHEMA,
      temperature: 0.7,
    });
    const missions = ai.ok ? parseIdeas(ai.text, exclude, splitTitle ? 3 : 4) : [];
    if (missions.length > 0) return NextResponse.json({ missions, source: "gemini" });

    /** キー未設定・上限・応答エラーでも止まらない */
    const fallback: Idea[] = splitTitle
      ? [
          { title: `準備：${splitTitle}`, days: 3 },
          { title: `本番：${splitTitle}`, days: 7 },
        ]
      : OFFLINE.filter((idea) => !exclude.has(idea.title)).slice(0, 4);
    return NextResponse.json({ missions: fallback, offline: true });
  } catch {
    return NextResponse.json({ error: "missions API error" }, { status: 500 });
  }
}
