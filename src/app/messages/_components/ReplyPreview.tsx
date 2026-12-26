"use client";

import { X } from "lucide-react";
import { messageSummary } from "@/lib/messages/messageSummary";
import type { Message } from "@/lib/types/messages";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  message: Message;
  onCancel: () => void;
};

export function ReplyPreview({ message, onCancel }: Props) {
  const { locale, tx } = useI18n();
  return (
    <div className="flex items-center gap-2 border-t border-zinc-100 bg-white py-2 pl-4 pr-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-zinc-900">
          {tx(`${message.sender.displayName}に返信`, `Replying to ${message.sender.displayName}`)}
        </p>
        <p className="truncate text-[13px] text-zinc-500">{messageSummary(message, locale)}</p>
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-500 active:bg-zinc-100"
        aria-label={tx("返信をやめる", "Cancel reply")}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}
