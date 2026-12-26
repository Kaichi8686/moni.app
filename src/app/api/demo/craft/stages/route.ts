import { NextResponse } from "next/server";
import { generateCraftStages } from "@/lib/demo/craft/generateStages";
import { newId, type CraftGenre } from "@/lib/demo/craft/types";

const GENRES: CraftGenre[] = ["app", "hardware", "service", "other"];

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      title?: string;
      genre?: string;
      goalId?: string;
    };
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 120) : "";
    const genre = GENRES.includes(body.genre as CraftGenre) ? (body.genre as CraftGenre) : null;
    const goalId = typeof body.goalId === "string" && body.goalId ? body.goalId : newId("goal");

    if (!title || !genre) {
      return NextResponse.json({ error: "title と genre が必要です。" }, { status: 400 });
    }

    const result = await generateCraftStages({ title, genre, goalId });
    return NextResponse.json({
      stages: result.stages,
      source: result.source,
      offline: result.source === "mock",
    });
  } catch {
    return NextResponse.json({ error: "stages API error" }, { status: 500 });
  }
}
