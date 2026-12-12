import { NextResponse } from "next/server";
import { geminiChat } from "@/lib/ai/geminiMessages";
import {
  formsAreMixed,
  pickFixedWhatCandidates,
} from "@/lib/axis-onboarding/whatFixed";
import type { AxisWhatCandidate, AxisWhatForm } from "@/lib/axis-onboarding/types";

export const runtime = "nodejs";

type Body = {
  axisLine?: string;
  targetSentence?: string;
  painLabel?: string;
  rejectReasons?: string[];
};

const FORMS: AxisWhatForm[] = ["app", "object", "place", "system"];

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
    candidates: pickFixedWhatCandidates(),
  };

  const gemini = await geminiChat({
    system:
      "あなたは社会課題向けの「作るものの方向」を提案します。" +
      "実在するサービス・商品に基づく案だけを出します。創作の実在例は禁止。" +
      "必ず3案。form は app|object|place|system で、最低2種類を混ぜる。" +
      "各案: name, summary, form, exampleName, exampleUrl, needsReview。" +
      "出典URLが確信できない案は出さない。不確かな点は needsReview=true と「要確認」。",
    messages: [
      {
        role: "user",
        content: JSON.stringify({
          axisLine: body.axisLine ?? "",
          targetSentence: body.targetSentence ?? "",
          painLabel: body.painLabel ?? "",
          rejectReasons: body.rejectReasons ?? [],
        }),
      },
    ],
    temperature: 0.55,
    responseSchema: {
      type: "object",
      properties: {
        candidates: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              summary: { type: "string" },
              form: { type: "string" },
              exampleName: { type: "string" },
              exampleUrl: { type: "string" },
              needsReview: { type: "boolean" },
            },
            required: [
              "name",
              "summary",
              "form",
              "exampleName",
              "exampleUrl",
              "needsReview",
            ],
          },
        },
      },
      required: ["candidates"],
    },
  });

  if (!gemini.ok) {
    return NextResponse.json(fallback);
  }

  const parsed = parseJsonLoose(gemini.text);
  const raw = Array.isArray(parsed?.candidates) ? parsed.candidates : [];
  const candidates: AxisWhatCandidate[] = [];
  for (let i = 0; i < raw.length && candidates.length < 3; i++) {
    const row = raw[i];
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    const form = String(r.form ?? "") as AxisWhatForm;
    if (!FORMS.includes(form)) continue;
    const name = String(r.name ?? "").trim();
    const summary = String(r.summary ?? "").trim();
    const exampleName = String(r.exampleName ?? "").trim();
    const exampleUrl = String(r.exampleUrl ?? "").trim();
    if (!name || !summary || !exampleName || !exampleUrl.startsWith("http")) continue;
    const needsReview = r.needsReview !== false;
    candidates.push({
      id: `ai-${i + 1}`,
      form,
      name,
      summary: needsReview && !summary.includes("要確認") ? `${summary}（要確認）` : summary,
      exampleName,
      exampleUrl,
      needsReview,
      source: "ai",
    });
  }

  if (candidates.length < 3 || !formsAreMixed(candidates)) {
    return NextResponse.json(fallback);
  }

  return NextResponse.json({ mode: "gemini", candidates });
}
