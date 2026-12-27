"use client";

import { Pin } from "lucide-react";
import { messageSummary } from "@/lib/messages/messageSummary";
import type { Message } from "@/lib/types/messages";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  messages: Message[];
  onJump: (id: string) => void;
};

export function PinnedMessages({ messages, onJump }: Props) {
  const { locale, tx } = useI18n();
  if (messages.length === 0) return null;

  return (
    <div className="flex items-center border-b border-zinc-100 bg-white pl-4">
      <Pin className="h-4 w-4 shrink-0 text-zinc-400" aria-label={tx("ピン留め", "Pinned")} />
      <div className="flex min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {messages.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onJump(m.id)}
            className={`truncate px-3 py-2.5 text-left text-[13px] text-zinc-700 active:bg-zinc-50 ${
              messages.length === 1 ? "min-w-0 flex-1" : "max-w-[60%] shrink-0"
            }`}
          >
            {messageSummary(m, locale)}
          </button>
        ))}
      </div>
    </div>
  );
}
