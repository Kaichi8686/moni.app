"use client";

import { pullCloudState } from "@/lib/cloudState";
import { useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { RootCanvasFlow } from "@/components/axis-onboarding/RootCanvasFlow";
import { WhyPrimaryButton, WhyQuestionTitle, WhyShell } from "@/components/why/WhyShell";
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
    void supabase.auth
      .getSession()
      .then(async (res) => {
        await pullCloudState(res.data.session?.user?.id ?? null);
        return res;
      })
      .then(({ data }) => {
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
    return (
      <WhyShell progress={0} hideChrome>
        <div className="flex flex-1" aria-busy="true" />
      </WhyShell>
    );
  }

  if (state.phase === "paused") {
    return (
      <WhyShell
        progress={0}
        hideChrome
        footer={<WhyPrimaryButton label="続きから再開" onClick={resume} />}
      >
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <WhyQuestionTitle>ここまで保存しました</WhyQuestionTitle>
          <p className="mt-3 text-[13px] text-[var(--why-muted)]">続きから、いつでも戻れます。</p>
          <button type="button" onClick={onExit} className="mt-4 min-h-12 text-[13px] text-[var(--why-muted)]">
            閉じる
          </button>
        </div>
      </WhyShell>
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
