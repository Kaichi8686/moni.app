/**
 * 選択肢生成（差し替えポイント）。
 * 実在ツール名必須・direction混在・JSON固定。パース失敗時は呼び出し側で再試行。
 */
import { mockOptionsForStage } from "@/lib/demo/craft/mockCatalog";
import {
  newId,
  type CraftGenre,
  type CraftOption,
  type OptionDirection,
} from "@/lib/demo/craft/types";

export type GenerateOptionsInput = {
  title: string;
  genre: CraftGenre;
  stageId: string;
  stageName: string;
  stageGoal?: string;
};

export type GenerateOptionsResult = {
  options: CraftOption[];
  source: "mock" | "openai";
};

const DIRECTIONS: OptionDirection[] = ["diy", "tool", "hire", "ready_made"];

const OPTIONS_JSON_SCHEMA_HINT = `JSONのみ:
{
  "options": [
    {
      "title": "実在するツールや手法の固有名を含む案",
      "duration": "所要時間（初心者感覚）",
      "difficulty": "易しい|普通|やや難",
      "requirements": "必要なもの",
      "cost": "費用。不確かなら要確認と明記",
      "direction": "diy|tool|hire|ready_made",
      "steps": ["手順1", "手順2", "手順3"],
      "knowledge": ["必要な知識1", "必要な知識2"]
    }
  ]
}
ルール:
- 必ず3〜4案。direction は diy/tool/hire/ready_made をできるだけ混ぜる（重複させない）
- 抽象的な「学ぶ」「調べる」「任せる」だけは禁止。Figma / Arduino / JLCPCB / Notion / Vercel / Peatix など実名
- 似た案を並べない
- steps は3〜5個。knowledge は1〜3個
- 費用・時間は初心者向けに現実的に。不確かな情報は「要確認」`;

export async function generateCraftOptions(input: GenerateOptionsInput): Promise<GenerateOptionsResult> {
  const offline = mockOptionsForStage({
    genre: input.genre,
    stageId: input.stageId,
    stageName: input.stageName,
  });

  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const parsed = await callOpenAiOptions(openaiKey, input);
        if (parsed && validateOptions(parsed)) {
          return { options: parsed, source: "openai" };
        }
      } catch {
        /* retry */
      }
    }
  }

  return { options: offline, source: "mock" };
}

function validateOptions(options: CraftOption[]): boolean {
  if (options.length < 3 || options.length > 4) return false;
  const dirs = new Set(options.map((o) => o.direction));
  if (dirs.size < 3) return false;
  return options.every(
    (o) =>
      o.title.trim().length > 0 &&
      o.steps.length >= 3 &&
      o.steps.length <= 5 &&
      DIRECTIONS.includes(o.direction),
  );
}

async function callOpenAiOptions(apiKey: string, input: GenerateOptionsInput): Promise<CraftOption[] | null> {
  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(40_000),
    body: JSON.stringify({
      model,
      temperature: 0.5,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `あなたはものづくりの具体策コーチ。実在ツール名で選択肢を出す。\n${OPTIONS_JSON_SCHEMA_HINT}`,
        },
        {
          role: "user",
          content: `ジャンル: ${input.genre}
作りたいもの: ${input.title.slice(0, 200)}
いまの工程: ${input.stageName}
工程ゴール: ${(input.stageGoal ?? "").slice(0, 200)}
選択肢をJSONで。`,
        },
      ],
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = data.choices?.[0]?.message?.content?.trim() ?? "";
  return parseOptionsJson(raw, input.stageId);
}

function parseOptionsJson(raw: string, stageId: string): CraftOption[] | null {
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
  const list = (obj as { options?: unknown }).options;
  if (!Array.isArray(list)) return null;

  const options: CraftOption[] = [];
  for (const row of list.slice(0, 4)) {
    const r = row as Record<string, unknown>;
    const direction = normalizeDirection(r.direction);
    const steps = Array.isArray(r.steps)
      ? r.steps.map((s) => String(s).trim()).filter(Boolean).slice(0, 5)
      : [];
    const knowledge = Array.isArray(r.knowledge)
      ? r.knowledge.map((s) => String(s).trim()).filter(Boolean).slice(0, 3)
      : [];
    const title = String(r.title ?? "").trim().slice(0, 80);
    if (!title || steps.length < 3 || !direction) continue;
    options.push({
      id: newId("opt"),
      stageId,
      title,
      duration: String(r.duration ?? "要確認").trim().slice(0, 40),
      difficulty: String(r.difficulty ?? "普通").trim().slice(0, 20),
      requirements: String(r.requirements ?? "要確認").trim().slice(0, 120),
      cost: String(r.cost ?? "要確認").trim().slice(0, 60),
      direction,
      steps,
      knowledge: knowledge.length ? knowledge : ["基本操作"],
    });
  }
  return options.length >= 3 ? options : null;
}

function normalizeDirection(v: unknown): OptionDirection | null {
  const s = String(v ?? "").trim();
  if (s === "diy" || s === "tool" || s === "hire" || s === "ready_made") return s;
  if (s.includes("自分")) return "diy";
  if (s.includes("ツール") || s.includes("tool")) return "tool";
  if (s.includes("人") || s.includes("頼") || s.includes("外注")) return "hire";
  if (s.includes("既製") || s.includes("代用")) return "ready_made";
  return null;
}
