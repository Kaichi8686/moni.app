/**
 * 工程生成（差し替えポイント）。
 * 将来ジャンル別監修データに差し替える場合はこの関数だけ交換する。
 */
import type { CraftGenre, CraftStage } from "@/lib/demo/craft/types";
import { detailLineFor, mockStagesForGenre } from "@/lib/demo/craft/mockCatalog";
import { newId } from "@/lib/demo/craft/types";

export type GenerateStagesInput = {
  title: string;
  genre: CraftGenre;
  goalId: string;
};

export type GenerateStagesResult = {
  stages: CraftStage[];
  source: "mock" | "openai" | "anthropic";
};

const STAGES_JSON_SCHEMA_HINT = `JSONのみ:
{
  "stages": [
    { "name": "企画", "goalLine": "この工程の一言ゴール" },
    { "name": "設計", "goalLine": "..." },
    { "name": "試作", "goalLine": "..." },
    { "name": "試す", "goalLine": "..." }
  ]
}
ルール:
- 骨格は 企画→設計→試作→試す（出すはまだ出さない。3〜4個）
- name は短く（8文字以内目安）
- goalLine は初心者でも分かる具体的な到達状態
- 抽象的な「学ぶ」だけで終わらせない`;

export async function generateCraftStages(input: GenerateStagesInput): Promise<GenerateStagesResult> {
  const offline = mockStagesForGenre(input.genre, input.goalId, input.title);

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const parsed = await callOpenAiStages(openaiKey, input);
        if (parsed) return { stages: parsed, source: "openai" };
      } catch {
        /* retry */
      }
    }
  }

  return { stages: offline, source: "mock" };
}

async function callOpenAiStages(apiKey: string, input: GenerateStagesInput): Promise<CraftStage[] | null> {
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(35_000),
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `あなたはものづくりの工程コーチ。ジャンルに応じた仮工程を出す。\n${STAGES_JSON_SCHEMA_HINT}`,
        },
        {
          role: "user",
          content: `ジャンル: ${input.genre}\n作りたいもの: ${input.title.slice(0, 200)}\n仮工程をJSONで。`,
        },
      ],
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = data.choices?.[0]?.message?.content?.trim() ?? "";
  return parseStagesJson(raw, input);
}

function parseStagesJson(raw: string, input: GenerateStagesInput): CraftStage[] | null {
  let obj: unknown;
  try {
    obj = JSON.parse(raw);
  } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      obj = JSON.parse(m[0]);
    } catch {
      return null;
    }
  }
  const stagesRaw = (obj as { stages?: unknown }).stages;
  if (!Array.isArray(stagesRaw) || stagesRaw.length < 3) return null;

  const stages: CraftStage[] = stagesRaw.slice(0, 4).map((row, i) => {
    const r = row as { name?: unknown; goalLine?: unknown };
    const name = String(r.name ?? "").trim().slice(0, 20) || ["企画", "設計", "試作", "試す"][i] || "工程";
    const goalLine =
      i === 0
        ? String(r.goalLine ?? "").trim().slice(0, 120) || detailLineFor(input.genre, name, input.title)
        : "";
    return {
      id: newId("stage"),
      goalId: input.goalId,
      name,
      order: i,
      status: i === 0 ? "doing" : "todo",
      isDetailed: i === 0,
      goalLine,
    };
  });
  return stages;
}
