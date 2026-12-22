"use client";

import { useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { RootCanvasFlow } from "@/components/axis-onboarding/RootCanvasFlow";
import {
  emptyAxisState,
  loadBestAxisState,
  saveAxisState,
} from "@/lib/axis-onboarding/storage";
import type { AxisOnboardingState } from "@/lib/axis-onboarding/types";
import { supabase, supabaseEnabled } from "@/lib/supabase";

type Props = {
  onExit: () => void;
};

export function AxisOnboardingApp({ onExit }: Props) {
  const reduceMotion = useReducedMotion();
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<AxisOnboardingState>(() => emptyAxisState());

  useEffect(() => {
    queueMicrotask(() => {
      setState(loadBestAxisState(null));
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!supabaseEnabled || !supabase) return;
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const uid = data.session?.user?.id ?? null;
      setOwnerId(uid);
      if (!uid) return;
      setState(loadBestAxisState(uid));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveAxisState(state, ownerId);
  }, [state, ownerId, hydrated]);

  const pause = useCallback(() => {
    setState((s) => ({
      ...s,
      phase: "paused",
      resumeMasu: 1,
      resumeStepId: s.masu[1].stepId,
    }));
  }, []);

  const resume = useCallback(() => {
    setState((s) => ({
      ...s,
      phase: s.why?.status === "confirmed" && s.masu[1].status === "cleared" ? "complete" : "in_progress",
      currentMasu: 1,
      masu: {
        ...s.masu,
        1: {
          ...s.masu[1],
          stepId: s.resumeStepId ?? s.masu[1].stepId,
        },
      },
    }));
  }, []);

  if (!hydrated) {
    return <main className="h-[100dvh] bg-[#10162B]" aria-busy="true" />;
  }

  if (state.phase === "paused") {
    return (
      <div className="flex h-[100dvh] flex-col items-center justify-center bg-[#10162B] px-6 text-center text-[#F6F1E8]">
        <p className="font-[family-name:var(--font-noto-serif-jp),serif] text-[26px] leading-snug">ここまで保存しました</p>
        <p className="mt-3 text-[13px] text-[#C9C2B6]">続きから、いつでも戻れます。</p>
        <button
          type="button"
          onClick={resume}
          className="mt-8 flex min-h-12 w-full max-w-sm items-center justify-center rounded-full bg-[#EE7430] text-[15px] font-semibold text-white"
        >
          続きから再開
        </button>
        <button type="button" onClick={onExit} className="mt-2 min-h-12 text-[13px] text-[#C9C2B6]">
          閉じる
        </button>
      </div>
    );
  }

  return (
    <RootCanvasFlow
      state={state}
      setState={setState}
      ownerId={ownerId}
      reduceMotion={Boolean(reduceMotion)}
      onPause={pause}
      onBackFromStart={onExit}
      onExit={onExit}
    />
  );
}
