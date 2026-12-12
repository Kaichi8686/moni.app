import { redirect } from "next/navigation";

/** 旧コンテスト入口 → Why 設定モードへ */
export default function ContestPage() {
  redirect("/idea?spark=axis");
}
