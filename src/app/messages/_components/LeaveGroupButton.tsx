"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { leaveGroupConversation } from "@/lib/messages/api";
import { mailInboxHref, readMailProjectScope } from "@/lib/messages/mailScope";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { supabase } from "@/lib/supabase";

/** グループ情報: 確認してからグループを抜け、メッセージ一覧へ戻る */
export function LeaveGroupButton({ conversationId, title }: { conversationId: string; title: string }) {
  const { tx } = useI18n();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function leave() {
    if (!supabase || busy) return;
    setBusy(true);
    setFailed(false);
    const ok = await leaveGroupConversation(supabase, conversationId);
    if (ok) {
      router.replace(mailInboxHref(readMailProjectScope()));
      return;
    }
    setBusy(false);
    setFailed(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFailed(false);
          setConfirming(true);
        }}
        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 text-sm font-semibold text-rose-600 hover:bg-rose-50"
      >
        <LogOut className="h-4 w-4" aria-hidden />
        {tx("グループを抜ける", "Leave group")}
      </button>

      {confirming ? (
        <div
          className="fixed inset-0 z-[240] flex items-center justify-center bg-black/45 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-group-title"
          onClick={() => {
            if (!busy) setConfirming(false);
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="leave-group-title" className="break-words text-[15px] font-bold text-zinc-950">
              {tx(`「${title}」を抜けますか？`, `Leave “${title}”?`)}
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-zinc-600">
              {tx(
                "このグループのメッセージを見られなくなります。もう一度入るには招待が必要です。抜けたことは履歴に残ります。",
                "You’ll no longer see this group’s messages and will need an invite to rejoin. The history will show that you left.",
              )}
            </p>
            {failed ? (
              <p className="mt-3 text-[13px] text-rose-600" role="alert">
                {tx("グループを抜けられませんでした。もう一度お試しください。", "Could not leave the group. Please try again.")}
              </p>
            ) : null}
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirming(false)}
                className="flex-1 rounded-full border border-zinc-200 py-3 text-[14px] font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
              >
                {tx("キャンセル", "Cancel")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void leave()}
                className="flex-1 rounded-full bg-rose-600 py-3 text-[14px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {busy ? tx("処理中…", "Leaving…") : tx("抜ける", "Leave")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
