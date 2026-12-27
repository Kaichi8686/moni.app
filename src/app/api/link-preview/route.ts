import { unstable_cache } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { getAuthedUserId } from "@/lib/auth/getAuthedUserId";
import { loadPreview } from "@/lib/linkPreview/loadPreview";
import { isAllowedUrl } from "@/lib/linkPreview/safeFetch";

export const runtime = "nodejs";
export const maxDuration = 20;

// 同じリンクは会話の全員で使い回す。失敗は例外なので残らず、次に開いたとき読み直す
const cachedPreview = unstable_cache(loadPreview, ["link-preview-v1"], { revalidate: 60 * 60 * 24 });

/** メッセージに貼られたリンクのタイトルと写真を返す */
export async function GET(req: NextRequest) {
  const auth = await getAuthedUserId(req);
  if (!auth.ok) return NextResponse.json({ error: auth.message }, { status: auth.status });
  const raw = req.nextUrl.searchParams.get("url") ?? "";
  if (raw.length > 2000 || !URL.canParse(raw) || !isAllowedUrl(new URL(raw))) {
    return NextResponse.json({ error: "このリンクは読めません" }, { status: 400 });
  }
  const url = new URL(raw);
  url.hash = "";
  try {
    return NextResponse.json(
      { preview: await cachedPreview(url.href) },
      { headers: { "Cache-Control": "private, max-age=3600" } },
    );
  } catch {
    return NextResponse.json({ preview: null });
  }
}
