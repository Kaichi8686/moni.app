"use client";

import { Suspense, useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AppBottomNav } from "@/components/AppBottomNav";
import { InboxHeader, InboxList } from "@/app/messages/_components/InboxList";
import { InboxListSkeleton } from "@/components/ui/Skeleton";

const CONVERSATION_PATH_RE =
  /^\/messages\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const MAIL_CONVERSATION_HTML_CLASS = "moni-mail-conversation";

type Mode = "inbox" | "conversation" | "other";

function messagesMode(pathname: string): Mode {
  if (pathname === "/messages") return "inbox";
  if (CONVERSATION_PATH_RE.test(pathname)) return "conversation";
  return "other";
}

/**
 * メッセージ inbox を常にマウントし、会話は上に重ねてスライドさせる。
 * ルート切替で一覧が消えると白フラッシュになるのを防ぐ。
 * 1:1 / グループ会話中は下タブバーを隠す（fixed z-50 が会話の上に乗るため）。
 */
export function MessagesShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/messages";
  const mode = messagesMode(pathname);
  const conversationOpen = mode === "conversation";

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (conversationOpen) {
      root.classList.add(MAIL_CONVERSATION_HTML_CLASS);
    } else {
      root.classList.remove(MAIL_CONVERSATION_HTML_CLASS);
    }
    return () => {
      root.classList.remove(MAIL_CONVERSATION_HTML_CLASS);
    };
  }, [conversationOpen]);

  if (mode === "other") {
    return (
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col bg-[#ffffff]">
        {children}
      </div>
    );
  }

  return (
    <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col bg-[#ffffff]">
      <div
        className={conversationOpen ? "pointer-events-none max-h-[100dvh] overflow-hidden" : undefined}
        aria-hidden={conversationOpen || undefined}
      >
        <Suspense
          fallback={
            <div className="min-h-[100dvh] bg-[#ffffff] pb-bottom-nav">
              <InboxHeader />
              <div className="px-4 pb-2">
                <div className="h-10 rounded-[10px] bg-zinc-100" />
              </div>
              <InboxListSkeleton />
            </div>
          }
        >
          <InboxList />
        </Suspense>
        {!conversationOpen ? <AppBottomNav /> : null}
      </div>

      {conversationOpen ? (
        <div className="absolute inset-0 z-[60] flex min-h-0 flex-col overflow-hidden bg-[#ffffff]">
          {children}
        </div>
      ) : null}
    </div>
  );
}
