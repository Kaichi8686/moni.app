"use client";

import { useState } from "react";
import { readableAnswerHistory } from "@/lib/why/labels";
import type { WhyPersistedState, WhyStatementField } from "@/lib/why/types";

type Props = {
  state: WhyPersistedState;
  /** Why入力中は、対応する問いの回答を上位に出す */
  prioritizeField?: WhyStatementField;
  /**
   * inline: 入力欄の上などに置く（固定フローティングしない）。
   * floating: 旧・画面下部固定（非推奨。入力を塞ぐ）。
   */
  trigger?: "inline" | "floating";
};

/** スマホ: ボトムシート / md+: 横サイドの静かな列。要約や加工はしない */
export function WhyHistorySheet({
  state,
  prioritizeField,
  trigger = "inline",
}: Props) {
  const [open, setOpen] = useState(false);
  const lines = readableAnswerHistory(state, { prioritizeField });
  if (!lines.length) return null;

  const list = (
    <ul className="space-y-4">
      {lines.map((line, i) => (
        <li key={`${line.label}-${i}`}>
          <p className="text-[11px] font-medium tracking-wide text-zinc-400">{line.label}</p>
          <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-zinc-700">
            {line.text}
          </p>
        </li>
      ))}
    </ul>
  );

  const openButton = (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className={
        trigger === "floating"
          ? "fixed bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+4.5rem))] left-1/2 z-30 min-h-12 -translate-x-1/2 rounded-full border border-zinc-200 bg-white/95 px-4 text-[13px] font-medium text-zinc-600 shadow-sm"
          : "min-h-11 rounded-full border border-zinc-200 bg-white px-4 text-[13px] font-medium text-zinc-600"
      }
    >
      これまでの回答を見る
    </button>
  );

  return (
    <>
      <aside className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-[240px] overflow-y-auto border-l border-zinc-100 bg-white/70 p-4 backdrop-blur-sm md:pointer-events-auto md:block">
        <p className="mb-3 text-[11px] font-medium tracking-wide text-zinc-400">これまでの回答</p>
        {list}
      </aside>

      <div className="md:hidden">
        {trigger === "inline" ? (
          <div className="mt-3 flex justify-start">{openButton}</div>
        ) : (
          openButton
        )}

        {open ? (
          <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/25">
            <button
              type="button"
              className="min-h-12 flex-1"
              aria-label="閉じる"
              onClick={() => setOpen(false)}
            />
            <div className="max-h-[70dvh] overflow-y-auto rounded-t-2xl bg-[#fafaf8] px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[13px] font-medium text-zinc-600">これまでの回答</p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="min-h-12 px-2 text-[13px] text-zinc-500"
                >
                  閉じる
                </button>
              </div>
              {list}
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}
