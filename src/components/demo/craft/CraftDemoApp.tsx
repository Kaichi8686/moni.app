"use client";

import { CraftBottomNav } from "@/components/demo/craft/CraftBottomNav";
import { CraftGoalSetup } from "@/components/demo/craft/CraftGoalSetup";
import { CraftPlaceholderTabs } from "@/components/demo/craft/CraftPlaceholderTabs";
import { CraftTimeline } from "@/components/demo/craft/CraftTimeline";
import { useCraftDemoStore } from "@/lib/demo/craft/store";

export function CraftDemoApp() {
  const {
    state,
    hydrated,
    busy,
    error,
    setError,
    setTab,
    resetAll,
    createGoal,
    selectOption,
    completeStage,
    ensureOptions,
  } = useCraftDemoStore();

  if (!hydrated) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-zinc-500">読み込み中…</div>
    );
  }

  return (
    <div className="relative min-h-[100dvh] bg-[radial-gradient(1200px_600px_at_50%_-10%,#FFE8D6_0%,#F7F4EF_45%,#F3F0EA_100%)]">
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/90 px-4 py-2.5 backdrop-blur-sm">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
          <p className="text-[12px] font-bold tracking-wide text-zinc-500">moni demo</p>
          <h1 className="text-[15px] font-bold text-zinc-900">作り方ロードマップ</h1>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">TEST</span>
        </div>
      </header>

      {state.tab === "town" ? <CraftPlaceholderTabs kind="town" /> : null}
      {state.tab === "rank" ? <CraftPlaceholderTabs kind="rank" /> : null}

      {state.tab === "roadmap" ? (
        state.goal ? (
          <CraftTimeline
            state={state}
            busy={busy}
            error={error}
            onSelectOption={selectOption}
            onCompleteStage={(stageId, learned, next) => {
              setError("");
              void completeStage(stageId, { learned, next });
            }}
            onEnsureOptions={(stage) => void ensureOptions(stage)}
            onReset={resetAll}
          />
        ) : (
          <CraftGoalSetup
            busy={busy}
            error={error}
            onSubmit={(title, genre) => {
              setError("");
              void createGoal(title, genre);
            }}
          />
        )
      ) : null}

      <CraftBottomNav tab={state.tab} onChange={setTab} />
    </div>
  );
}
