"use client";

import { pullCloudState } from "@/lib/cloudState";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AppBottomNav } from "@/components/AppBottomNav";
import { AppBrandHeader } from "@/components/AppBrandHeader";
import { IdeaGardenApp } from "@/components/idea-garden/IdeaGardenApp";
import { AxisOnboardingApp } from "@/components/axis-onboarding/AxisOnboardingApp";
import { AxisResumeCard } from "@/components/axis-onboarding/AxisResumeCard";
import { ShapeApp } from "@/components/shape/ShapeApp";
import { ShapeResumeCard } from "@/components/shape/ShapeResumeCard";
import { WhyApp } from "@/components/why/WhyApp";
import { WhyResumeCard } from "@/components/why/WhyResumeCard";
import { IdeaInterviewApp } from "@/components/idea-interview/IdeaInterviewApp";
import { IdeaQnAPanel } from "@/components/idea-hub/IdeaQnAPanel";
import { InterviewsComingSoon } from "@/components/idea-hub/InterviewsComingSoon";
import { WorkspacePageSkeleton } from "@/components/ui/Skeleton";
import { INTERVIEW_ARTICLE_MOCKS } from "@/lib/idea-hub/interviewMocks";
import { parseIdeaHubTab, type IdeaHubTab } from "@/lib/idea-hub/types";
import type { IdeaPersonalAiMode } from "@/lib/idea-interview/personalAi";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { loadBestWhyState } from "@/lib/why/storage";
import type { WhyPersistedState } from "@/lib/why/types";
import { supabase, supabaseEnabled } from "@/lib/supabase";

type HubView = "mine" | "chat" | "board" | "interviews";
type SparkMode = "grow" | "why" | "shape" | "ai" | "axis";

function viewFromTab(tab: IdeaHubTab, board: boolean): HubView {
  if (board) return "board";
  if (tab === "interviews") return "interviews";
  if (tab === "excavate" || tab === "qna") return "chat";
  return "mine";
}

function parseSparkMode(raw: string | null, tab: IdeaHubTab): SparkMode {
  if (tab === "excavate" || tab === "qna") return "ai";
  // 必須導線は根っこをつくる。旧 why / office 等も寄せる
  if (
    raw === "axis" ||
    raw === "why" ||
    raw === "office" ||
    raw === "league" ||
    raw === "contest"
  ) {
    return "axis";
  }
  if (raw === "shape") return "shape";
  return "grow";
}

function IdeaHubInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { tx } = useI18n();

  const urlTab = parseIdeaHubTab(searchParams.get("tab"));
  const qnaBoard = urlTab === "qna" && searchParams.get("view") === "board";
  const view = viewFromTab(urlTab, qnaBoard);
  const aiMode: IdeaPersonalAiMode = urlTab === "excavate" ? "excavate" : "consult";
  const urlSpark = parseSparkMode(searchParams.get("spark"), urlTab);

  const [sparkMode, setSparkModeState] = useState<SparkMode>(urlSpark);
  const [gardenKey, setGardenKey] = useState(0);
  const [openHistoryOnChat, setOpenHistoryOnChat] = useState(false);
  const [startFreshOnChat, setStartFreshOnChat] = useState(false);
  const [chatKey, setChatKey] = useState(0);
  const [gardenImmersive, setGardenImmersive] = useState(false);
  const [whyOwnerId, setWhyOwnerId] = useState<string | null>(null);
  const [whySnapshot, setWhySnapshot] = useState<WhyPersistedState | null>(() => {
    if (typeof window === "undefined") return null;
    if (urlSpark !== "shape") return null;
    return loadBestWhyState(null);
  });

  useEffect(() => {
    setSparkModeState(urlSpark);
  }, [urlSpark]);

  useEffect(() => {
    if (!supabaseEnabled || !supabase) return;
    let cancelled = false;
    void supabase.auth
      .getSession()
      .then(async (res) => {
        await pullCloudState(res.data.session?.user?.id ?? null);
        return res;
      })
      .then(({ data }) => {
      if (cancelled) return;
      const uid = data.session?.user?.id ?? null;
      setWhyOwnerId(uid);
      if (sparkMode === "shape" || urlSpark === "shape") {
        setWhySnapshot(loadBestWhyState(uid));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [sparkMode, urlSpark]);

  useEffect(() => {
    if (sparkMode !== "shape") return;
    // メモリ上で渡された確定Whyがあればそれを優先（上書きしない）
    setWhySnapshot((prev) => {
      if (prev?.statement?.confirmedAt) return prev;
      return loadBestWhyState(whyOwnerId);
    });
  }, [sparkMode, whyOwnerId]);

  const replaceParams = useCallback(
    (mutate: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(searchParams.toString());
      mutate(params);
      const qs = params.toString();
      router.replace(qs ? `/idea?${qs}` : "/idea", { scroll: false });
    },
    [router, searchParams],
  );

  const replaceTab = useCallback(
    (next: IdeaHubTab | null, opts?: { board?: boolean }) => {
      replaceParams((params) => {
        if (!next || next === "mine") {
          params.delete("tab");
          params.delete("view");
        } else {
          params.set("tab", next);
          if (opts?.board && next === "qna") params.set("view", "board");
          else params.delete("view");
        }
      });
    },
    [replaceParams],
  );

  const openAi = useCallback(
    (mode: IdeaPersonalAiMode = "consult") => {
      setGardenImmersive(false);
      setOpenHistoryOnChat(false);
      setStartFreshOnChat(true);
      setChatKey((k) => k + 1);
      setSparkModeState("ai");
      replaceParams((params) => {
        params.set("tab", mode === "consult" ? "qna" : "excavate");
        params.delete("view");
        params.delete("spark");
      });
    },
    [replaceParams],
  );

  const setSparkMode = useCallback(
    (mode: SparkMode) => {
      if (mode === "ai") {
        openAi("consult");
        return;
      }
      setGardenImmersive(false);
      setOpenHistoryOnChat(false);
      setStartFreshOnChat(false);
      setSparkModeState(mode);
      if (mode === "grow" && sparkMode === "ai") setGardenKey((k) => k + 1);
      replaceParams((params) => {
        params.delete("tab");
        params.delete("view");
        if (mode === "axis" || mode === "why") params.set("spark", "axis");
        else if (mode === "shape") params.set("spark", "shape");
        else params.delete("spark");
      });
    },
    [openAi, replaceParams, sparkMode],
  );

  const goHome = useCallback(() => {
    setSparkMode("grow");
  }, [setSparkMode]);

  const goShape = useCallback(
    (why?: WhyPersistedState) => {
      const next = why?.statement?.confirmedAt ? why : loadBestWhyState(whyOwnerId);
      setWhySnapshot(next);
      setSparkMode("shape");
    },
    [setSparkMode, whyOwnerId],
  );

  const setAiMode = useCallback(
    (mode: IdeaPersonalAiMode) => {
      setOpenHistoryOnChat(false);
      setStartFreshOnChat(true);
      setChatKey((k) => k + 1);
      setSparkModeState("ai");
      replaceTab(mode === "consult" ? "qna" : "excavate");
    },
    [replaceTab],
  );

  const inAiChat = view === "chat";
  const inAxis = view === "mine" && sparkMode === "axis";
  const inWhy = view === "mine" && sparkMode === "why";
  const inShape = view === "mine" && sparkMode === "shape";
  const hideBottomNav =
    inAiChat || inAxis || inWhy || inShape || (view === "mine" && gardenImmersive);
  const showSparkToggle =
    (view === "mine" && !gardenImmersive && !inAxis && !inWhy && !inShape) || inAiChat;

  const sparkToggle = showSparkToggle ? (
    <div className="grid grid-cols-3 gap-1 rounded-2xl bg-zinc-100/95 p-1 shadow-sm ring-1 ring-zinc-200/80 backdrop-blur">
      <button
        type="button"
        onClick={() => setSparkMode("grow")}
        className={`min-h-11 rounded-xl px-1 text-[12px] font-extrabold tracking-tight transition sm:text-sm ${
          sparkMode === "grow" ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-700"
        }`}
      >
        {tx("花", "Grow")}
      </button>
      <button
        type="button"
        onClick={() => setSparkMode("axis")}
        className={`min-h-11 rounded-xl px-1 text-[12px] font-extrabold tracking-tight transition sm:text-sm ${
          sparkMode === "axis" ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-700"
        }`}
      >
        軸
      </button>
      <button
        type="button"
        onClick={() => setSparkMode("ai")}
        className={`min-h-11 rounded-xl px-1 text-[12px] font-extrabold tracking-tight transition sm:text-sm ${
          sparkMode === "ai" ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-700"
        }`}
      >
        AI
      </button>
    </div>
  ) : null;

  return (
    <div
      className={`relative bg-white ${
        inAiChat || inAxis || inWhy || inShape
          ? "flex h-[100dvh] flex-col overflow-hidden"
          : `min-h-[100dvh] ${hideBottomNav ? "" : "pb-bottom-nav"}`
      }`}
    >
      {inAiChat ? (
        <header className="sticky top-0 z-30 shrink-0 border-b border-zinc-100 bg-white md:bg-white/95 md:backdrop-blur">
          <div className="mx-auto max-w-lg px-4 pb-2 pt-1 sm:px-5 sm:px-6 lg:px-8">
            <div>{sparkToggle}</div>
          </div>
        </header>
      ) : null}

      {view === "mine" && sparkMode === "grow" && showSparkToggle ? (
        <div className="pointer-events-none fixed inset-x-0 top-[max(0.4rem,env(safe-area-inset-top))] z-40 flex justify-center px-4">
          <div className="pointer-events-auto w-full max-w-sm">{sparkToggle}</div>
        </div>
      ) : null}

      {view === "board" || view === "interviews" ? (
        <header className="sticky top-0 z-30 border-b border-zinc-100 bg-white md:bg-white/95 md:backdrop-blur">
          <div className="mx-auto max-w-lg px-4 pb-1 pt-1">
            <AppBrandHeader bare />
          </div>
        </header>
      ) : null}

      {view === "mine" && sparkMode === "grow" ? (
        <div className={showSparkToggle ? "pt-14" : undefined}>
          <div className="mx-auto max-w-lg px-4 pt-2">
            <AxisResumeCard variant="banner" />
            <WhyResumeCard variant="banner" />
            <ShapeResumeCard variant="banner" />
          </div>
          <IdeaGardenApp key={gardenKey} onImmersiveChange={setGardenImmersive} />
        </div>
      ) : null}

      {inAxis ? <AxisOnboardingApp onExit={goHome} /> : null}

      {inWhy ? <WhyApp onExit={goHome} onContinueToShape={goShape} /> : null}

      {inShape && whySnapshot?.statement?.confirmedAt ? (
        <ShapeApp why={whySnapshot} onExit={goHome} />
      ) : null}

      {inShape && (!whySnapshot || !whySnapshot.statement?.confirmedAt) ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6">
          <p className="text-center text-sm text-zinc-600">
            先にWhyを確定してから、かたちを考えます。
          </p>
          <button
            type="button"
            onClick={() => setSparkMode("axis")}
            className="min-h-12 rounded-full bg-[var(--startup-accent)] px-6 text-sm font-semibold text-white"
          >
            軸づくりへ
          </button>
          <button type="button" onClick={goHome} className="min-h-12 text-sm text-zinc-500">
            閉じる
          </button>
        </div>
      ) : null}

      {inAiChat ? (
        <div className="min-h-0 flex-1">
          <IdeaInterviewApp
            key={`${aiMode}-${chatKey}`}
            variant="hub"
            initialMode={aiMode}
            onModeChange={setAiMode}
            openHistoryOnMount={openHistoryOnChat}
            startFreshOnMount={startFreshOnChat}
          />
        </div>
      ) : null}

      {view === "board" ? (
        <div>
          <div className="mx-auto max-w-lg px-4 pt-3">
            <button
              type="button"
              onClick={goHome}
              className="mb-2 text-[13px] font-semibold text-violet-700 hover:underline"
            >
              {tx("← アイデアの棚に戻る", "← Back to idea shelf")}
            </button>
          </div>
          <IdeaQnAPanel active />
        </div>
      ) : null}

      {view === "interviews" ? (
        <div>
          <div className="mx-auto max-w-lg px-4 pt-3">
            <button
              type="button"
              onClick={goHome}
              className="mb-2 text-[13px] font-semibold text-violet-700 hover:underline"
            >
              {tx("← アイデアの棚に戻る", "← Back to idea shelf")}
            </button>
          </div>
          <InterviewsComingSoon articles={INTERVIEW_ARTICLE_MOCKS} />
        </div>
      ) : null}

      {hideBottomNav ? null : <AppBottomNav />}
    </div>
  );
}

export function IdeaHub() {
  return (
    <Suspense
      fallback={<WorkspacePageSkeleton className="min-h-[100dvh] bg-white px-4 py-8" />}
    >
      <IdeaHubInner />
    </Suspense>
  );
}
