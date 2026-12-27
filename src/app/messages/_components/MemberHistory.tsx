"use client";

import { useEffect, useState } from "react";
import { fetchMemberEvents, type MemberEvent } from "@/lib/messages/memberEvents";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { supabase } from "@/lib/supabase";

/** グループ情報: いつ誰が入ったか・抜けたか（新しい順） */
export function MemberHistory({ conversationId }: { conversationId: string }) {
  const { locale, tx } = useI18n();
  const [events, setEvents] = useState<MemberEvent[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    void fetchMemberEvents(supabase, conversationId).then((rows) => {
      if (cancelled) return;
      setFailed(rows === null);
      setEvents(rows ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [conversationId]);

  if (!events) return null;

  const formatter = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "ja-JP", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-zinc-500">
        {tx("参加・退出の履歴", "Join and leave history")}
      </p>
      {failed || events.length === 0 ? (
        <p className="text-xs text-zinc-500">
          {failed
            ? tx("履歴を読み込めませんでした", "Could not load the history")
            : tx("まだ履歴がありません", "No history yet")}
        </p>
      ) : (
        <ul className="max-h-64 space-y-2 overflow-y-auto">
          {events.map((e) => {
            const name = e.name ?? tx("退会したユーザー", "Deleted user");
            return (
              <li key={e.id} className="text-sm">
                <span className="block break-words text-zinc-900">
                  {e.event === "joined"
                    ? tx(`${name} が参加しました`, `${name} joined`)
                    : tx(`${name} が抜けました`, `${name} left`)}
                </span>
                <time dateTime={e.createdAt} className="block text-xs text-zinc-500">
                  {formatter.format(new Date(e.createdAt))}
                </time>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
