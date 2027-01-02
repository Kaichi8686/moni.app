"use client";

import { useState } from "react";
import { AppBottomNav } from "@/components/AppBottomNav";
import { MyBookView } from "@/components/mybook/MyBookView";
import type { MyBookEntry } from "@/lib/mybook/types";
import type { MyBookPlan } from "@/lib/mybook/myBookPlans";

const mk = (id: string, d: string, title: string, body: string, mood: MyBookEntry["mood"]): MyBookEntry => ({
  id, userId: "u", entryDate: d, title, body, mood, isPrivate: true, createdAt: d, updatedAt: d,
});
const ENTRIES = [
  mk("1", "2026-12-27", "年末の振り返り", "今年やってきたことを整理した。", "think"),
  mk("2", "2026-12-29", "散歩", "近所を歩いて頭がすっきり。", "calm"),
  mk("3", "2026-12-30", "いい感じ", "アイデアがまとまってきた。", "think"),
  mk("4", "2026-12-31", "大晦日", "来年の目標を3つ決めた。", "excited"),
  mk("5", "2027-01-01", "新年", "初日の出を見た！", "happy"),
  mk("6", "2027-01-02", "楽しい", "今日はめっちゃ進んだ\nマイブックのUIを作り直して、しおりや判子を付けた。\n明日はもっと書いてみる。", "happy"),
];

export default function Preview() {
  const [sel, setSel] = useState<string | null>("6");
  const [plans, setPlans] = useState<MyBookPlan[]>([
    { id: "p1", planDate: "2027-01-02", planTime: "19:00", title: "友達とごはん" },
    { id: "p2", planDate: "2027-01-05", planTime: "", title: "始業式" },
  ]);
  return (
    <div className="mybook-shell pb-bottom-nav">
      <header className="mybook-header">
        <div className="mybook-back" />
        <div className="min-w-0 flex-1 text-center">
          <h1 className="mybook-title">マイブック</h1>
          <p className="mb2-ornament">── ◆ ──</p>
        </div>
        <div className="mybook-action" />
      </header>
      <div className="mybook-inset">
        <MyBookView entries={ENTRIES} selectedId={sel} onSelect={setSel} onWrite={() => {}} onDelete={() => {}} today="2027-01-02" plans={plans} onAddPlan={(p) => setPlans((l) => [...l, { ...p, id: String(Date.now()) }])} onDeletePlan={(id) => setPlans((l) => l.filter((p) => p.id !== id))} />
      </div>
      <AppBottomNav />
    </div>
  );
}
