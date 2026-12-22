"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { subscribeTypingUsers, type TypingPresence } from "@/lib/messages/typing";

type Props = { conversationId: string; currentUserId: string | null };

export function TypingIndicator({ conversationId, currentUserId }: Props) {
  const { tx } = useI18n();
  const [typingUsers, setTypingUsers] = useState<TypingPresence[]>([]);

  useEffect(() => {
    if (!conversationId) return;
    return subscribeTypingUsers((users) => {
      // 自分自身の入力中は表示しない（相手の名前だけ）
      const others = users.filter(
        (u) => u.isTyping && u.userId && u.userId !== currentUserId && u.displayName.trim(),
      );
      // userId で一意化
      const unique = new Map<string, TypingPresence>();
      for (const u of others) unique.set(u.userId, u);
      setTypingUsers([...unique.values()]);
    });
  }, [conversationId, currentUserId]);

  if (typingUsers.length === 0) return null;

  const label =
    typingUsers.length === 1
      ? tx(`${typingUsers[0].displayName}が入力中...`, `${typingUsers[0].displayName} is typing…`)
      : tx(`${typingUsers.length}人が入力中...`, `${typingUsers.length} people are typing…`);

  return (
    <div className="mt-3 flex items-center gap-2 pl-10" role="status" aria-live="polite">
      <div className="flex shrink-0 gap-1 rounded-full bg-zinc-100 px-3.5 py-3" aria-hidden>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-1.5 w-1.5 rounded-full bg-zinc-400 motion-safe:animate-bounce"
            style={{ animationDelay: `${i * 150}ms` }}
          />
        ))}
      </div>
      <span className="truncate text-xs text-zinc-400">{label}</span>
    </div>
  );
}
