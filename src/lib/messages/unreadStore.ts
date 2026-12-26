"use client";

import { useSyncExternalStore } from "react";
import { fetchUnread, type UnreadMap } from "@/lib/messages/unreadCount";
import { supabase } from "@/lib/supabase";

/**
 * 未読の数は、ここだけで持つ。
 * メッセージ一覧とタブバーが同じものを見るので、片方だけ赤くなることがない。
 */
const EMPTY: UnreadMap = new Map();
let current: UnreadMap = EMPTY;
let latestRequest = 0;
const listeners = new Set<() => void>();

function publish(next: UnreadMap) {
  current = next;
  listeners.forEach((listener) => listener());
}

export async function refreshUnread(): Promise<void> {
  const client = supabase;
  if (!client) return;
  const request = ++latestRequest;
  try {
    const { data } = await client.auth.getSession();
    const uid = data.session?.user.id;
    const next = uid ? await fetchUnread(client, uid) : EMPTY;
    // 先に始めた古い集計が後から返っても、新しい結果を上書きしない
    if (request === latestRequest) publish(next);
  } catch (error) {
    // 通信に失敗しただけなら、いまの表示のままにする
    console.warn("refreshUnread", error);
  }
}

/** 会話を開いたら、保存を待たずに消す */
export function clearUnread(conversationId: string) {
  latestRequest++;
  if (!current.has(conversationId)) return;
  const next = new Map(current);
  next.delete(conversationId);
  publish(next);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useUnread(): UnreadMap {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => EMPTY,
  );
}
