import { redirect } from "next/navigation";

/** 旧アイデアリーグ入口 → Why 設定モードへ */
export default function LeaguePage() {
  redirect("/idea?spark=axis");
}
