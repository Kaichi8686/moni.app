"use client";

import { useState } from "react";
import { Lightbulb, Trash2 } from "lucide-react";
import { createMyIdea } from "@/lib/idea-hub/myIdeas";
import { useI18n } from "@/lib/i18n/I18nProvider";

type QuickMemo = { id: string; text: string; createdAt: string };

const STORAGE_KEY = "idea-garden:quick-memos:v1";

function loadMemos(): QuickMemo[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as QuickMemo[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveMemos(memos: QuickMemo[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memos));
  } catch {
    /* storage full / private mode */
  }
}

/** 花を育てずに、思いついたアイデアをすぐ書き留めるメモ欄 */
export function QuickIdeaMemo() {
  const { tx } = useI18n();
  const [memos, setMemos] = useState<QuickMemo[]>(() =>
    typeof window === "undefined" ? [] : loadMemos(),
  );
  const [text, setText] = useState("");

  const add = () => {
    const value = text.trim();
    if (!value) return;
    const memo: QuickMemo = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      text: value,
      createdAt: new Date().toISOString(),
    };
    const next = [memo, ...memos];
    setMemos(next);
    saveMemos(next);
    setText("");
    const [first, ...rest] = value.split("\n");
    void createMyIdea({
      title: (first ?? value).slice(0, 80),
      memo: rest.join("\n"),
      source: "manual",
    }).catch(() => {
      /* offline / guest ok — local memo is kept */
    });
  };

  const remove = (id: string) => {
    const next = memos.filter((m) => m.id !== id);
    setMemos(next);
    saveMemos(next);
  };

  return (
    <section className="mx-auto mt-6 w-full max-w-md px-4 pb-6">
      <div className="rounded-3xl border-2 border-[#E5E5E5] bg-white p-4 shadow-[0_4px_0_#E5E5E5]">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-[#FF9600]" aria-hidden />
          <h2 className="text-[15px] font-extrabold text-[#3C3C3C]">
            {tx("ひらめきメモ", "Quick idea notes")}
          </h2>
        </div>
        <p className="mt-1 text-[12px] font-semibold text-zinc-500">
          {tx("花を咲かせなくても、思いついたらすぐ書き留めよう", "Jot ideas down anytime — no flower needed")}
        </p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) add();
          }}
          rows={3}
          placeholder={tx("思いついたアイデアを書く…", "Write down your idea…")}
          className="mt-3 w-full resize-none rounded-2xl border-2 border-[#E5E5E5] bg-[#F7F7F7] px-3 py-2 text-[15px] text-[#3C3C3C] outline-none focus:border-[#FF9600]"
        />
        <button
          type="button"
          onClick={add}
          disabled={!text.trim()}
          className="mt-2 w-full rounded-2xl bg-[#FF9600] py-3 text-[15px] font-extrabold text-white shadow-[0_4px_0_#CC7800] transition-[transform,box-shadow] duration-75 active:translate-y-[4px] active:shadow-none disabled:opacity-40"
        >
          {tx("メモする", "Save note")}
        </button>
        {memos.length > 0 ? (
          <ul className="mt-4 space-y-2">
            {memos.map((m) => (
              <li
                key={m.id}
                className="flex items-start gap-2 rounded-2xl bg-[#FFF7E6] px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="whitespace-pre-wrap break-words text-[14px] font-semibold text-[#3C3C3C]">
                    {m.text}
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-400">
                    {new Date(m.createdAt).toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => remove(m.id)}
                  aria-label={tx("削除", "Delete")}
                  className="rounded-full p-1 text-zinc-400 hover:text-[#FF4B4B]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
