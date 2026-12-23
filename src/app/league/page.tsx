import { redirect } from "next/navigation";

/** 旧アイデアリーグ入口 → アイデアへ */
export default function LeaguePage() {
  redirect("/idea");
}
