"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  isProjectId,
  mailInboxHref,
  writeMailProjectScope,
} from "@/lib/messages/mailScope";
import { closeProjectCluster, openProjectCluster } from "@/lib/navigation/projectCluster";

const SLIDE_OUT_MS = 220;

type SlideNav = {
  requestBack: () => void;
};

const ConversationSlideNavContext = createContext<SlideNav | null>(null);

export function useConversationSlideBack(): SlideNav | null {
  return useContext(ConversationSlideNavContext);
}

/**
 * メッセージ一覧から会話へ入るとき右からスライドイン。
 * 戻るときは右へスライドアウトしてから inbox へ。
 */
export function ConversationSlideIn({ children }: { children: ReactNode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const projectFromUrl = searchParams.get("project");
  const projectId = isProjectId(projectFromUrl) ? projectFromUrl : null;
  const backHref = mailInboxHref(projectId);

  const [entered, setEntered] = useState(false);
  const [exiting, setExiting] = useState(false);
  const closingRef = useRef(false);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    return () => {
      if (exitTimer.current) clearTimeout(exitTimer.current);
    };
  }, []);

  const requestBack = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setExiting(true);
    if (projectId) {
      writeMailProjectScope(projectId);
      openProjectCluster();
    } else {
      writeMailProjectScope(null);
      closeProjectCluster();
    }
    exitTimer.current = setTimeout(() => {
      router.push(backHref);
    }, SLIDE_OUT_MS);
  }, [backHref, projectId, router]);

  const motionClass = exiting
    ? "issue-create-wizard-out"
    : entered
      ? "issue-create-wizard-in"
      : "translate-x-full";

  return (
    <ConversationSlideNavContext.Provider value={{ requestBack }}>
      <div
        className={`flex h-[100dvh] max-h-[100dvh] min-h-0 flex-col overflow-hidden bg-[#ffffff] ${motionClass}`}
      >
        {children}
      </div>
    </ConversationSlideNavContext.Provider>
  );
}
