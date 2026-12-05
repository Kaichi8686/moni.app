"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AppBottomNav } from "@/components/AppBottomNav";
import { InboxList } from "@/app/messages/_components/InboxList";
import { InboxListSkeleton } from "@/components/ui/Skeleton";

const CONVERSATION_PATH_RE =
  /^\/messages\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

type Mode = "inbox" | "conversation" | "other";

function messagesMode(pathname: string): Mode {
  if (pathname === "/messages") return "inbox";
  if (CONVERSATION_PATH_RE.test(pathname)) return "conversation";
  return "other";
}

/**
 * メッセージ inbox を常にマウントし、会話は上に重ねてスライドさせる。
 * ルート切替で一覧が消えると白フラッシュになるのを防ぐ。
 */
export function MessagesShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/messages";
  const mode = messagesMode(pathname);

  if (mode === "other") {
    return (
      <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col bg-[#ffffff]">
        {children}
      </div>
    );
  }

  const conversationOpen = mode === "conversation";

  return (
    <div className="relative mx-auto flex min-h-[100dvh] w-full max-w-lg flex-col bg-[#ffffff]">
      <div
        className={conversationOpen ? "pointer-events-none max-h-[100dvh] overflow-hidden" : undefined}
        aria-hidden={conversationOpen || undefined}
      >
        <Suspense
          fallback={
            <div className="min-h-[100dvh] bg-[#ffffff] pb-bottom-nav">
              <div className="border-b border-zinc-100 px-4 py-2">
                <div className="h-10 animate-pulse rounded-xl bg-zinc-100" />
              </div>
              <InboxListSkeleton />
            </div>
          }
        >
          <InboxList />
        </Suspense>
        <AppBottomNav />
      </div>

      {conversationOpen ? (
        <div className="absolute inset-0 z-30 flex min-h-0 flex-col overflow-hidden">
          {children}
        </div>
      ) : null}
    </div>
  );
}
