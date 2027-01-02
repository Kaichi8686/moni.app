"use client";

import { useState } from "react";
import type { CraftOption } from "@/lib/demo/craft/types";

type Props = {
  option: CraftOption;
  busy: boolean;
  onComplete: (learned: string, next: string) => void;
  onSwitch: () => void;
};

export function CraftActiveWork({ option, busy, onComplete, onSwitch }: Props) {
  const [learned, setLearned] = useState("");
  const [next, setNext] = useState("");

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">今やること</p>
        <p className="mt-1 text-[15px] font-bold text-zinc-900">{option.title}</p>
        <button
          type="button"
          onClick={onSwitch}
          className="mt-1 text-[12px] font-semibold text-[#E85D04] underline-offset-2 hover:underline"
        >
          別のやり方に切り替える
        </button>
      </div>

      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">手順</p>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-[14px] leading-relaxed text-zinc-800">
          {option.steps.map((step, i) => (
            <li key={`${i}-${step.slice(0, 12)}`}>{step}</li>
          ))}
        </ol>
      </div>

      {option.knowledge.length > 0 ? (
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">必要な知識</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-zinc-700">
            {option.knowledge.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-3">
        <p className="text-[12px] font-bold text-zinc-800">工程を終えたら（2項目だけ）</p>
        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-zinc-500">分かったこと</span>
          <textarea
            value={learned}
            onChange={(e) => setLearned(e.target.value)}
            rows={2}
            className="w-full resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[15px] outline-none focus:border-[#E85D04]"
            placeholder="例: Figmaのフレームだけで画面の流れが伝わる"
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-zinc-500">次にやること</span>
          <textarea
            value={next}
            onChange={(e) => setNext(e.target.value)}
            rows={2}
            className="w-full resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[15px] outline-none focus:border-[#E85D04]"
            placeholder="例: 友人に画面を見せて主ボタンが分かるか聞く"
          />
        </label>
        <button
          type="button"
          disabled={busy || !learned.trim() || !next.trim()}
          onClick={() => onComplete(learned, next)}
          className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-zinc-900 text-sm font-bold text-white disabled:opacity-40"
        >
          {busy ? "保存中…" : "この工程を完了して次へ"}
        </button>
      </div>
    </div>
  );
}
