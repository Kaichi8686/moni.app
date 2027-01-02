"use client";

import { useState } from "react";
import { CRAFT_GENRE_LABEL, type CraftGenre } from "@/lib/demo/craft/types";

const GENRES: CraftGenre[] = ["app", "hardware", "service", "other"];

type Props = {
  busy: boolean;
  error: string;
  onSubmit: (title: string, genre: CraftGenre) => void;
};

export function CraftGoalSetup({ busy, error, onSubmit }: Props) {
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState<CraftGenre>("app");

  return (
    <div className="mx-auto w-full max-w-lg space-y-6 px-4 pb-28 pt-6">
      <div className="space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#E85D04]">Demo</p>
        <h2 className="text-2xl font-bold leading-tight text-zinc-900">何を作る？</h2>
        <p className="text-sm leading-relaxed text-zinc-600">
          ゴールを書いてジャンルを選ぶと、仮の工程が並びます。既存のプロジェクト機能とは別のテスト版です。
        </p>
      </div>

      <label className="block space-y-2">
        <span className="text-xs font-semibold text-zinc-600">作りたいもの</span>
        <textarea
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          rows={3}
          placeholder="例: 友人のシフト調整アプリ / 植物の自動水やり装置 / 週末の小さな料理教室"
          className="w-full resize-none rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-[16px] text-zinc-900 outline-none ring-[#E85D04]/20 placeholder:text-zinc-400 focus:border-[#E85D04] focus:ring-2"
        />
      </label>

      <div className="space-y-2">
        <p className="text-xs font-semibold text-zinc-600">ジャンル</p>
        <div className="grid grid-cols-2 gap-2">
          {GENRES.map((g) => {
            const active = genre === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setGenre(g)}
                className={`min-h-[48px] rounded-2xl border px-3 text-sm font-semibold transition ${
                  active
                    ? "border-[#E85D04] bg-[#FFF4EC] text-[#9A3412]"
                    : "border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50"
                }`}
              >
                {CRAFT_GENRE_LABEL[g]}
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{error}</p>
      ) : null}

      <button
        type="button"
        disabled={busy || !title.trim()}
        onClick={() => onSubmit(title, genre)}
        className="flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-[#E85D04] text-sm font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
      >
        {busy ? "工程を用意しています…" : "仮の工程をつくる"}
      </button>
    </div>
  );
}
