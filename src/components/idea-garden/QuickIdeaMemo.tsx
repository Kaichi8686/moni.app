"use client";

import { useEffect, useState } from "react";
import { Lightbulb } from "lucide-react";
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

type Props = { onSave: (texts: string[]) => void };

/** 花を育てずに、思いついたアイデアをすぐ書き留める → 花壇に花として並ぶ */
export function QuickIdeaMemo({ onSave }: Props) {
  const { tx } = useI18n();
  const [text, setText] = useState("");

  // 旧バージョンで保存したメモを花壇へ移す（1回だけ）
  useEffect(() => {
    const old = loadMemos();
    if (old.length === 0) return;
    saveMemos([]);
    window.localStorage.removeItem(STORAGE_KEY);
    onSave(old.slice().reverse().map((m) => m.text));
  }, [onSave]);

  const add = () => {
    const value = text.trim();
    if (!value) return;
    onSave([value]);
    setText("");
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
          {tx("書いたアイデアはそのまま花壇に並ぶよ", "Your note is planted on the shelf right away")}
        </p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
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
          {tx("花壇に植える", "Plant it")}
        </button>
      </div>
    </section>
  );
}
