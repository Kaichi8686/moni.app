"use client";

import { useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { RootCanvasFlow } from "@/components/axis-onboarding/RootCanvasFlow";
import { WhyPrimaryButton, WhyQuestionTitle, WhyShell } from "@/components/why/WhyShell";
import {
  decidedAxisLine,
  emptyAxisState,
  loadBestAxisState,
  saveAxisState,
} from "@/lib/axis-onboarding/storage";
import type { AxisOnboardingState } from "@/lib/axis-onboarding/types";
import { saveProfileAxisLine } from "@/lib/profile/profileData";
import { supabase, supabaseEnabled } from "@/lib/supabase";

type Props = {
  onExit: () => void;
  /** アプリ開始時の必須軸決め。閉じる・中断で飛ばせない */
  required?: boolean;
};

function resumeState(s: AxisOnboardingState): AxisOnboardingState {
  return {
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
  };
}

export function AxisOnboardingApp({ onExit, required = false }: Props) {
  const reduceMotion = useReducedMotion();
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<AxisOnboardingState>(() => emptyAxisState());

  useEffect(() => {
    queueMicrotask(() => {
      const loaded = loadBestAxisState(null);
      setState(required && loaded.phase === "paused" ? resumeState(loaded) : loaded);
      setHydrated(true);
    });
  }, [required]);

  useEffect(() => {
    if (!supabaseEnabled || !supabase) return;
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const uid = data.session?.user?.id ?? null;
      setOwnerId(uid);
      if (!uid) return;
      const loaded = loadBestAxisState(uid);
      setState(required && loaded.phase === "paused" ? resumeState(loaded) : loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [required]);

  useEffect(() => {
    if (!hydrated) return;
    saveAxisState(state, ownerId);
  }, [state, ownerId, hydrated]);

  const pause = useCallback(() => {
    if (required) return;
    setState((s) => ({
      ...s,
      phase: "paused",
      resumeMasu: 1,
      resumeStepId: s.masu[1].stepId,
    }));
  }, [required]);

  const resume = useCallback(() => {
    setState((s) => resumeState(s));
  }, []);

  const finish = useCallback(() => {
    const line = decidedAxisLine(ownerId);
    if (supabase && ownerId && line) {
      void saveProfileAxisLine(supabase, ownerId, line);
    }
    onExit();
  }, [onExit, ownerId]);

  if (!hydrated) {
    return (
      <WhyShell progress={0} hideChrome>
        <div className="flex flex-1" aria-busy="true" />
      </WhyShell>
    );
  }

  if (state.phase === "paused" && !required) {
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
      required={required}
      onPause={pause}
      onBackFromStart={required ? () => undefined : onExit}
      onExit={finish}
    />
  );
}
