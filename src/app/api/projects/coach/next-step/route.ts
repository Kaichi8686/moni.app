import { NextResponse } from "next/server";
import { geminiChat } from "@/lib/ai/geminiMessages";
import { buildCoachSystemPrompt, sanitizeCoachText } from "@/lib/ai/studentCoachPrompt";
import { parseUserSituation } from "@/lib/projects/userSituation";

/**
 * 「次の一歩を決める」用（Gemini）。
 * - candidates: 中間地点に向かう次の到達状態の候補を3つ
 * - reply: ユーザーの考えに、答えではなく問いで返す（必要なら候補を1つ添える）
 * 候補はすべて「〜している／〜できている状態」の到達状態。やり方（方法）は出さない。
 */

type ChatTurn = { role: "user" | "ai"; text: string };

type Body = {
  mode?: "candidates" | "reply";
  projectName?: string;
  /** ゴール */
  goal?: string;
  /** やりたいこと */
  idea?: string;
  /** 喜んでほしい人 */
  who?: string;
  /** 社会にどのような影響を与えたいか（Why） */
  impact?: string;
  /** いま向かっている中間地点 */
  waypoint?: string;
  doneSteps?: string[];
  openSteps?: string[];
  message?: string;
  history?: ChatTurn[];
  userSituation?: string;
};

const stateRules = (isFirst: boolean) => `【大事なルール】
- 出すのは「到達状態」だけ。「〜している」「〜できている」「〜がある」で終わる文にする。
- 「〜する」で終わるやり方（方法）は出さない。例: ×「アンケートを配る」 ○「友達10人の悩みが集まっている」
- 誰が・どうなっているかが分かる、数や人で確かめられる小さな状態にする。
${
  isFirst
    ? "- まだ何も始めていない人の、いちばん最初の一歩。1人でも今週中に届く、ごく小さな大きさにする。お金や特別な道具がいるものは出さない。"
    : "- 中間地点（なければゴール）より手前で、2〜4週間で届く大きさにする。"
}
- 中学生にも分かる短い言葉（15〜40字）。カタカナ語や専門用語は使わない。`;

const CANDIDATES_RULES = `出力はJSONのみ。candidates に、違う方向の到達状態を3つ入れる。`;

const REPLY_RULES = `出力はJSONのみ。
- question: ユーザーの考えを深める問いを1つ（60字以内）
- candidate: ユーザーの考えを到達状態に言い換えた文。まだ言い換えられなければ空文字
- 答えや正解を教えない。決めるのはユーザー。あなたは問いを返す役。
- ユーザーがやり方（〜する）を書いたら「それをやったら、どうなっていたらいい？」の方向で問う。`;

const CANDIDATES_SCHEMA = {
  type: "OBJECT",
  properties: {
    candidates: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["candidates"],
};

const REPLY_SCHEMA = {
  type: "OBJECT",
  properties: {
    question: { type: "STRING" },
    candidate: { type: "STRING" },
  },
  required: ["question"],
};

function clean(s: unknown, max: number): string {
  return typeof s === "string" ? s.trim().slice(0, max) : "";
}

function cleanList(raw: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => clean(x, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function parseJson(text: string): Record<string, unknown> {
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return {};
    try {
      return JSON.parse(match[0]) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
}

function offlineCandidates(waypoint: string, isFirst: boolean): string[] {
  if (isFirst) {
    return [
      "やりたいことを友達1人に話して、感想をもらえている",
      "似たことをやっている例が3つ見つかっている",
      "困っていそうな人1人に、話を聞けている",
    ];
  }
  return [
    waypoint ? `「${waypoint}」について、困っている人3人の声を聞けている` : "困っている人3人の声を聞けている",
    "聞いた声から、共通する悩みを1つ言葉にできている",
    "一緒に動いてくれる仲間候補が1人いる",
  ];
}

const OFFLINE_QUESTIONS = [
  "それができたら、誰がどうなっていたらうれしい？",
  "その状態になったら、中間地点に近づいたと言えそう？",
  "それは、数や人で確かめられる形にできそう？",
];

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Body;
    const mode = body.mode === "reply" ? "reply" : "candidates";
    const name = clean(body.projectName, 120);
    const goal = clean(body.goal, 400);
    const idea = clean(body.idea, 400);
    const who = clean(body.who, 200);
    const impact = clean(body.impact, 400);
    const waypoint = clean(body.waypoint, 300);
    const doneSteps = cleanList(body.doneSteps, 8, 200);
    const openSteps = cleanList(body.openSteps, 4, 200);
    const userSituation = parseUserSituation(body.userSituation);
    /** 終えたものも、いまのものもなければ、最初の一歩 */
    const isFirst = doneSteps.length === 0 && openSteps.length === 0;

    const context = `プロジェクト: ${name || "（なし）"}
やりたいこと: ${idea || "（なし）"}
喜んでほしい人: ${who || "（なし）"}
社会に与えたい影響（なぜやるのか）: ${impact || "（なし）"}
ゴール: ${goal || "（なし）"}
いま向かっている中間地点: ${waypoint || "（まだない）"}
終わったステップ: ${doneSteps.length ? doneSteps.map((s) => `・${s}`).join("\n") : "（なし）"}
いまのステップ: ${openSteps.length ? openSteps.map((s) => `・${s}`).join("\n") : "（なし）"}`;

    if (mode === "candidates") {
      const system = buildCoachSystemPrompt({ userSituation, extraRules: `${stateRules(isFirst)}\n\n${CANDIDATES_RULES}` });
      const user = `${context}

${isFirst ? "最初の一歩になる「到達状態」" : "いまのステップの次に来る「到達状態」"}の候補を、違う方向から3つ出してください。`;
      const ai = await geminiChat({
        system,
        messages: [{ role: "user", content: user }],
        responseSchema: CANDIDATES_SCHEMA,
        temperature: 0.8,
      });
      /** キー未設定・無料枠の上限・応答エラーのどれでも、止まらず用意した候補を出す */
      if (!ai.ok) {
        return NextResponse.json({ candidates: offlineCandidates(waypoint, isFirst), offline: true, reason: ai.code });
      }
      const parsed = parseJson(ai.text);
      const candidates = cleanList(parsed.candidates, 3, 80).map(sanitizeCoachText).filter(Boolean);
      if (candidates.length === 0) {
        return NextResponse.json({ candidates: offlineCandidates(waypoint, isFirst), offline: true });
      }
      return NextResponse.json({ candidates, source: "gemini" });
    }

    const message = clean(body.message, 400);
    if (!message) {
      return NextResponse.json({ error: "メッセージが必要です。" }, { status: 400 });
    }
    const history = (Array.isArray(body.history) ? body.history : [])
      .filter((t): t is ChatTurn => Boolean(t) && (t.role === "user" || t.role === "ai"))
      .slice(-6)
      .map((t) => `${t.role === "user" ? "ユーザー" : "あなた"}: ${clean(t.text, 300)}`)
      .join("\n");

    const system = buildCoachSystemPrompt({ userSituation, extraRules: `${stateRules(isFirst)}\n\n${REPLY_RULES}` });
    const user = `${context}

これまでの会話:
${history || "（なし）"}

ユーザー: ${message}`;

    const ai = await geminiChat({
      system,
      messages: [{ role: "user", content: user }],
      responseSchema: REPLY_SCHEMA,
      temperature: 0.6,
    });
    if (!ai.ok) {
      const turns = (body.history ?? []).filter((t) => t?.role === "user").length;
      return NextResponse.json({
        question: OFFLINE_QUESTIONS[Math.min(turns, OFFLINE_QUESTIONS.length - 1)],
        candidate: "",
        offline: true,
        reason: ai.code,
      });
    }
    const parsed = parseJson(ai.text);
    const question = sanitizeCoachText(clean(parsed.question, 120)) || OFFLINE_QUESTIONS[0];
    const candidate = sanitizeCoachText(clean(parsed.candidate, 80));
    return NextResponse.json({ question, candidate, source: "gemini" });
  } catch {
    return NextResponse.json({ error: "next-step API error" }, { status: 500 });
  }
}
