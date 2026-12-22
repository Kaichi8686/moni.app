import { NextResponse } from "next/server";
import { geminiChat } from "@/lib/ai/geminiMessages";
import { sanitizeCoachText } from "@/lib/ai/studentCoachPrompt";
import {
  findSimilarChallenge,
  offlineChallengeCandidates,
  offlineChallengeQuestion,
} from "@/lib/projects/goalJourneyRules";

export const runtime = "nodejs";

type Mode = "candidates" | "refine" | "similar";

type Body = {
  mode?: Mode;
  bigGoal?: string;
  subgoal?: string;
  message?: string;
  history?: { role?: string; text?: string }[];
  existing?: { id?: string; title?: string }[];
};

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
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

function cleanList(raw: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => sanitizeCoachText(clean(item, maxLen)))
    .filter(Boolean)
    .slice(0, maxItems);
}

const SYSTEM = `あなたは、学生が目標の途中で引っかかっていることを言葉にする手伝いをします。
- 中学生にも分かる短い言葉を使う
- 課題は「〜できない」「〜が足りない」「〜が止まっている」のように、いま困っていることで書く
- やり方や解決策は書かない
- 質問は多くても2つ。足りないところだけ聞く
- 決めるのはユーザー。押しつけない`;

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const mode: Mode = body.mode === "refine" || body.mode === "similar" ? body.mode : "candidates";
  const bigGoal = clean(body.bigGoal, 300);
  const subgoal = clean(body.subgoal, 200);
  const message = clean(body.message, 400);
  const existing = (Array.isArray(body.existing) ? body.existing : [])
    .map((item) => ({ id: clean(item.id, 80), title: clean(item.title, 120) }))
    .filter((item) => item.id && item.title)
    .slice(0, 30);
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((turn) => turn && (turn.role === "user" || turn.role === "ai") && typeof turn.text === "string")
    .slice(-6)
    .map((turn) => `${turn.role === "user" ? "ユーザー" : "あなた"}: ${clean(turn.text, 300)}`)
    .join("\n");

  const context = `大きな目標: ${bigGoal || "（なし）"}
細かな目標: ${subgoal || "（なし）"}`;

  if (mode === "candidates") {
    const ai = await geminiChat({
      system: `${SYSTEM}\n出力はJSONのみ。candidates に、よくある課題を3つ。`,
      messages: [
        {
          role: "user",
          content: `${context}\n\nこの細かな目標に向かうとき、よく止まる課題の候補を3つ出してください。`,
        },
      ],
      temperature: 0.7,
      responseSchema: {
        type: "OBJECT",
        properties: { candidates: { type: "ARRAY", items: { type: "STRING" } } },
        required: ["candidates"],
      },
    });
    if (!ai.ok) {
      return NextResponse.json({
        candidates: offlineChallengeCandidates(bigGoal, subgoal),
        offline: true,
        reason: ai.code,
      });
    }
    const candidates = cleanList(parseJson(ai.text).candidates, 3, 80);
    if (candidates.length === 0) {
      return NextResponse.json({
        candidates: offlineChallengeCandidates(bigGoal, subgoal),
        offline: true,
      });
    }
    return NextResponse.json({ candidates, source: "gemini" });
  }

  if (!message) {
    return NextResponse.json({ error: "メッセージが必要です。" }, { status: 400 });
  }

  if (mode === "similar") {
    const fallback = findSimilarChallenge(message, existing);
    const ai = await geminiChat({
      system: `${SYSTEM}
出力はJSONのみ。
- matchId: 同じ内容だと思う既存課題のid。なければ空文字
- question: 同じか聞く一文。候補がなければ空文字
自動ではまとめない。`,
      messages: [
        {
          role: "user",
          content: `${context}

新しい課題: ${message}

既存の課題:
${existing.map((item) => `- ${item.id}: ${item.title}`).join("\n") || "（なし）"}

新しい課題が、既存のどれかと同じ内容か見てください。`,
        },
      ],
      temperature: 0.2,
      responseSchema: {
        type: "OBJECT",
        properties: {
          matchId: { type: "STRING" },
          question: { type: "STRING" },
        },
        required: ["matchId", "question"],
      },
    });
    if (!ai.ok) {
      return NextResponse.json({
        matchId: fallback?.id ?? "",
        matchTitle: fallback?.title ?? "",
        question: fallback ? `「${fallback.title}」と同じ課題ですか？` : "",
        offline: true,
        reason: ai.code,
      });
    }
    const parsed = parseJson(ai.text);
    const matchId = clean(parsed.matchId, 80);
    const match = existing.find((item) => item.id === matchId) ?? null;
    return NextResponse.json({
      matchId: match?.id ?? "",
      matchTitle: match?.title ?? "",
      question: match
        ? sanitizeCoachText(clean(parsed.question, 120)) || `「${match.title}」と同じ課題ですか？`
        : "",
      source: "gemini",
    });
  }

  const userTurns = (body.history ?? []).filter((turn) => turn?.role === "user").length;
  const ai = await geminiChat({
    system: `${SYSTEM}
出力はJSONのみ。
- challenge: ユーザーの言葉を課題文に整えたもの。まだ整えられなければ、いまの言葉を短くしたもの
- questions: 足りないところへの質問。0〜2個`,
    messages: [
      {
        role: "user",
        content: `${context}

これまでの会話:
${history || "（なし）"}

ユーザー: ${message}

雑な一言でも受け取り、課題文に整えてください。足りないところだけ質問してください。`,
      },
    ],
    temperature: 0.5,
    responseSchema: {
      type: "OBJECT",
      properties: {
        challenge: { type: "STRING" },
        questions: { type: "ARRAY", items: { type: "STRING" } },
      },
      required: ["challenge", "questions"],
    },
  });

  if (!ai.ok) {
    return NextResponse.json({
      challenge: message,
      questions: [offlineChallengeQuestion(userTurns)],
      offline: true,
      reason: ai.code,
    });
  }

  const parsed = parseJson(ai.text);
  const challenge = sanitizeCoachText(clean(parsed.challenge, 120)) || message;
  const questions = cleanList(parsed.questions, 2, 80);
  return NextResponse.json({
    challenge,
    questions: questions.length > 0 ? questions : [],
    source: "gemini",
  });
}
