"use client";

import { Home, Map, Trophy } from "lucide-react";
import type { CraftDemoState } from "@/lib/demo/craft/types";

type Props = {
  tab: CraftDemoState["tab"];
  onChange: (tab: CraftDemoState["tab"]) => void;
};

const ITEMS: Array<{ id: CraftDemoState["tab"]; label: string; icon: typeof Home }> = [
  { id: "town", label: "街", icon: Home },
  { id: "roadmap", label: "ロードマップ", icon: Map },
  { id: "rank", label: "順位", icon: Trophy },
];

export function CraftBottomNav({ tab, onChange }: Props) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 backdrop-blur-sm"
      style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
      aria-label="デモナビ"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-around px-2 pt-1">
        {ITEMS.map((item) => {
          const active = tab === item.id;
          const Icon = item.icon;
          return (
            <li key={item.id} className="flex-1">
              <button
                type="button"
                onClick={() => onChange(item.id)}
                className={`flex w-full flex-col items-center gap-0.5 rounded-xl px-2 py-2 text-[11px] font-semibold transition ${
                  active ? "text-[#E85D04]" : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "stroke-[2.25]" : ""}`} aria-hidden />
                {item.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
