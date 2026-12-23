import { redirect } from "next/navigation";

/** 旧コンテスト入口 → アイデアへ */
export default function ContestPage() {
  redirect("/idea");
}
