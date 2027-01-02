"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Lightbulb, X } from "lucide-react";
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

type Props = { open: boolean; onClose: () => void; onSave: (items: { title?: string; text: string }[]) => void };

/** 棚の＋から開く、アイデアを書いてすぐ花壇に植えるシート */
export function QuickIdeaMemo({ open, onClose, onSave }: Props) {
  const { tx } = useI18n();
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");

  // 旧バージョンで保存したメモを花壇へ移す（1回だけ）
  useEffect(() => {
    const old = loadMemos();
    if (old.length === 0) return;
    saveMemos([]);
    window.localStorage.removeItem(STORAGE_KEY);
    onSave(old.slice().reverse().map((m) => ({ text: m.text })));
  }, [onSave]);

  const add = () => {
    const value = text.trim();
    const name = title.trim();
    if (!value || !name) return;
    onSave([{ title: name, text: value }]);
    setText("");
    setTitle("");
    onClose();
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="quick-memo"
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ y: 40 }}
            animate={{ y: 0 }}
            exit={{ y: 40 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl"
          >
            <div className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-[#FF9600]" aria-hidden />
              <h2 className="flex-1 text-[16px] font-extrabold text-[#3C3C3C]">
                {tx("アイデアを書く", "Write an idea")}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={tx("閉じる", "Close")}
                className="rounded-full p-1 text-zinc-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-[12px] font-semibold text-zinc-500">
              {tx("書いたアイデアはそのまま花壇に並ぶよ", "Your idea is planted on the shelf right away")}
            </p>
            <label className="mt-3 block text-[12px] font-extrabold text-zinc-500">
              {tx("タイトル", "Title")}
            </label>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={40}
              placeholder={tx("アイデアに名前をつけよう", "Give your idea a name")}
              className="mt-1 w-full rounded-2xl border-2 border-[#E5E5E5] bg-[#F7F7F7] px-3 py-2.5 text-[16px] font-bold text-[#3C3C3C] outline-none focus:border-[#FF9600]"
            />
            <label className="mt-3 block text-[12px] font-extrabold text-zinc-500">
              {tx("説明", "Description")}
            </label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
              placeholder={tx("思いついたアイデアを書く…", "Write down your idea…")}
              className="mt-1 w-full resize-none rounded-2xl border-2 border-[#E5E5E5] bg-[#F7F7F7] px-3 py-2 text-[16px] text-[#3C3C3C] outline-none focus:border-[#FF9600]"
            />
            <button
              type="button"
              onClick={add}
              disabled={!text.trim() || !title.trim()}
              className="mt-3 w-full rounded-2xl bg-[#FF9600] py-3 text-[15px] font-extrabold text-white shadow-[0_4px_0_#CC7800] transition-[transform,box-shadow] duration-75 active:translate-y-[4px] active:shadow-none disabled:opacity-40"
            >
              {tx("花壇に植える", "Plant it")}
            </button>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
