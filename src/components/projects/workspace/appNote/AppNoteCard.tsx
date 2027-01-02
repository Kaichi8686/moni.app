"use client";

import { FileText } from "lucide-react";
import { useAppNote } from "@/components/projects/workspace/appNote/useAppNote";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** 概要の下。アプリについて自分の言葉でまとめるドキュメントへの入口 */
export function AppNoteCard() {
  const { tx } = useI18n();
  const note = useAppNote();
  if (!note.visible) return null;
  return (
    <div className="mb-4">
      <button
        type="button"
        disabled={note.busy}
        onClick={() => void note.openNote()}
        className="flex w-full items-center gap-3 rounded-[16px] border border-[#e8eaed] bg-white px-4 py-3 text-left transition active:scale-[0.98] disabled:opacity-60"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e8f0fe] text-[#1a73e8]">
          <FileText className="h-4 w-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-bold text-[#202124]">
            {note.busy
              ? tx("用意しています…", "Getting it ready…")
              : note.exists
                ? tx("アプリのまとめを開く", "Open the app note")
                : tx("アプリのまとめを書く", "Write about your app")}
          </span>
          <span className="block text-[12px] text-[#5f6368]">
            {tx("どんなアプリか、できること、こだわりを自分でまとめよう", "Sum up what it is, what it does and what you care about")}
          </span>
        </span>
      </button>
      {note.error ? <p className="mt-1 text-[12px] text-[#c5221f]">{note.error}</p> : null}
    </div>
  );
}
