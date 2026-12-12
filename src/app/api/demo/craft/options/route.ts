import { NextResponse } from "next/server";
import { generateCraftOptions } from "@/lib/demo/craft/generateOptions";
import { newId, type CraftGenre } from "@/lib/demo/craft/types";

const GENRES: CraftGenre[] = ["app", "hardware", "service", "other"];

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      title?: string;
      genre?: string;
      stageId?: string;
      stageName?: string;
      stageGoal?: string;
    };
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 120) : "";
    const genre = GENRES.includes(body.genre as CraftGenre) ? (body.genre as CraftGenre) : null;
    const stageId = typeof body.stageId === "string" && body.stageId ? body.stageId : newId("stage");
    const stageName = typeof body.stageName === "string" ? body.stageName.trim().slice(0, 40) : "";
    const stageGoal = typeof body.stageGoal === "string" ? body.stageGoal.trim().slice(0, 200) : "";

    if (!title || !genre || !stageName) {
      return NextResponse.json({ error: "title / genre / stageName が必要です。" }, { status: 400 });
    }

    const result = await generateCraftOptions({
      title,
      genre,
      stageId,
      stageName,
      stageGoal,
    });

    return NextResponse.json({
      options: result.options,
      source: result.source,
      offline: result.source === "mock",
    });
  } catch {
    return NextResponse.json({ error: "options API error" }, { status: 500 });
  }
}
