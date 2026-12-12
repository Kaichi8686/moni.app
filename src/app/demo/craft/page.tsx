import type { Metadata } from "next";
import { CraftDemoApp } from "@/components/demo/craft/CraftDemoApp";

export const metadata: Metadata = {
  title: "作り方ロードマップ（デモ） | moni",
  description: "既存アプリとは別の、工程×選択肢体験のテスト版です。",
  robots: { index: false, follow: false },
};

export default function CraftDemoPage() {
  return <CraftDemoApp />;
}
