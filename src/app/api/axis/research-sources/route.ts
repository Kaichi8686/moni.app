import { NextResponse } from "next/server";
import { geminiChat } from "@/lib/ai/geminiMessages";
import { FIXED_RESEARCH_SOURCES } from "@/lib/axis-onboarding/research";

export const runtime = "nodejs";

type Body = {
  targetSentence?: string;
  methodIds?: string[];
  axisLine?: string;
};

function parseJsonLoose(text: string): Record<string, unknown> | null {
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const fallback = {
    mode: "fixed" as const,
    sources: FIXED_RESEARCH_SOURCES.map((s) => ({ ...s, needsReview: true })),
  };

  const gemini = await geminiChat({
    system:
      "あなたは調査の案内役です。ユーザーの記録を代筆してはいけません。" +
      "実在する公式・公的な情報源だけを日本語で提案します。" +
      "各候補に title, url, note, retrievedAt(YYYY-MM-DD), needsReview(boolean) を付けます。" +
      "不確かなものは needsReview=true にし、note に「要確認」と書きます。" +
      "創作のURLは禁止。3〜5件。",
    messages: [
      {
        role: "user",
        content: JSON.stringify({
          axisLine: body.axisLine ?? "",
          targetSentence: body.targetSentence ?? "",
          methodIds: body.methodIds ?? [],
        }),
      },
    ],
    temperature: 0.3,
    responseSchema: {
      type: "object",
      properties: {
        sources: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              url: { type: "string" },
              note: { type: "string" },
              retrievedAt: { type: "string" },
              needsReview: { type: "boolean" },
            },
            required: ["title", "url", "note", "retrievedAt", "needsReview"],
          },
        },
      },
      required: ["sources"],
    },
  });

  if (!gemini.ok) {
    return NextResponse.json(fallback);
  }

  const parsed = parseJsonLoose(gemini.text);
  const raw = Array.isArray(parsed?.sources) ? parsed.sources : [];
  const sources = raw
    .map((row, i) => {
      if (!row || typeof row !== "object") return null;
      const r = row as Record<string, unknown>;
      const title = String(r.title ?? "").trim();
      const url = String(r.url ?? "").trim();
      const note = String(r.note ?? "").trim();
      const retrievedAt = String(r.retrievedAt ?? "").trim() || new Date().toISOString().slice(0, 10);
      if (!title || !url.startsWith("http")) return null;
      return {
        id: `ai-${i + 1}`,
        title,
        url,
        note: note.includes("要確認") ? note : `${note}（要確認）`,
        retrievedAt,
        needsReview: true,
      };
    })
    .filter(Boolean)
    .slice(0, 5);

  if (sources.length < 3) {
    return NextResponse.json(fallback);
  }

  return NextResponse.json({ mode: "gemini", sources });
}
