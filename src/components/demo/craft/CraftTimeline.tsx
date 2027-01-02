"use client";

import { useEffect, useMemo, useState } from "react";
import { CraftActiveWork } from "@/components/demo/craft/CraftActiveWork";
import { CraftOptionList } from "@/components/demo/craft/CraftOptionList";
import type {
  CraftDemoState,
  CraftOption,
  CraftStage,
} from "@/lib/demo/craft/types";
import { CRAFT_GENRE_LABEL } from "@/lib/demo/craft/types";

type Props = {
  state: CraftDemoState;
  busy: boolean;
  error: string;
  onSelectOption: (stageId: string, optionId: string) => void;
  onCompleteStage: (stageId: string, learned: string, next: string) => void;
  onEnsureOptions: (stage: CraftStage) => void;
  onReset: () => void;
};

function statusLabel(stage: CraftStage): string {
  if (stage.status === "done") return "完了";
  if (stage.status === "doing") return "進行中";
  if (!stage.isDetailed) return "もや";
  return "未着手";
}

export function CraftTimeline({
  state,
  busy,
  error,
  onSelectOption,
  onCompleteStage,
  onEnsureOptions,
  onReset,
}: Props) {
  const current = useMemo(
    () => state.stages.find((s) => s.status === "doing") ?? state.stages.find((s) => s.isDetailed),
    [state.stages],
  );
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (current?.isDetailed) onEnsureOptions(current);
  }, [current, onEnsureOptions]);

  useEffect(() => {
    setPicking(false);
  }, [current?.id]);

  if (!state.goal) return null;

  const options: CraftOption[] = current ? state.optionsByStage[current.id] ?? [] : [];
  const selection = current ? state.selections[current.id] : undefined;
  const selectedOption = options.find((o) => o.id === selection?.optionId);
  const showPicker = !selectedOption || picking;

  return (
    <div className="mx-auto w-full max-w-lg px-4 pb-28 pt-4">
      {/* 上部デモヘッダーの下に固定（top はヘッダー高さに合わせる） */}
      <div className="sticky top-[3.25rem] z-20 -mx-4 border-b border-zinc-100 bg-[#F7F4EF]/95 px-4 py-3 backdrop-blur-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#E85D04]">Goal</p>
            <h2 className="mt-0.5 truncate text-[17px] font-bold text-zinc-900">{state.goal.title}</h2>
            <p className="mt-0.5 text-[12px] font-medium text-zinc-500">
              {CRAFT_GENRE_LABEL[state.goal.genre]} · デモ版
            </p>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="shrink-0 rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-600"
          >
            やり直す
          </button>
        </div>
      </div>

      {error ? (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{error}</p>
      ) : null}

      <ol className="relative mt-5 list-none space-y-3 p-0">
        {state.stages.map((stage, index) => {
          const isLast = index === state.stages.length - 1;
          const isCurrent = current?.id === stage.id;
          const canExpand = isCurrent && stage.isDetailed;
          const foggy = !stage.isDetailed && stage.status !== "done";
          const numberClass =
            stage.status === "done" || stage.status === "doing"
              ? "bg-[#E85D04] text-white"
              : "bg-zinc-200 text-zinc-500";

          return (
            <li key={stage.id} className="relative flex gap-3">
              <div className="relative flex w-10 shrink-0 flex-col items-center pt-1">
                <span
                  className={`relative z-[1] flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold tabular-nums shadow-sm ${numberClass} ${
                    foggy ? "opacity-50" : ""
                  }`}
                >
                  {index + 1}
                </span>
                {!isLast ? (
                  <span className="absolute left-1/2 top-8 bottom-[-12px] w-px -translate-x-1/2 bg-zinc-200" aria-hidden />
                ) : null}
              </div>

              <div className={`min-w-0 flex-1 pb-1 ${foggy ? "opacity-55" : ""}`}>
                <div
                  className={`overflow-hidden rounded-2xl border bg-white ${
                    canExpand ? "border-[#E85D04]/40 shadow-[0_0_0_1px_rgba(232,93,4,0.08)]" : "border-zinc-200"
                  }`}
                >
                  <div className="flex items-center gap-2 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className={`text-[15px] font-semibold ${foggy ? "text-zinc-500 blur-[0.3px]" : "text-zinc-900"}`}>
                        {foggy ? "········" : stage.name}
                        {foggy ? (
                          <span className="ml-2 text-[12px] font-medium text-zinc-400">{stage.name}</span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-zinc-500">{statusLabel(stage)}</p>
                    </div>
                  </div>

                  {canExpand ? (
                    <div className="space-y-4 border-t border-zinc-100 px-4 py-4">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                          この工程のゴール
                        </p>
                        <p className="mt-1 text-[14px] leading-relaxed text-zinc-800">
                          {stage.goalLine || "（生成中）"}
                        </p>
                      </div>

                      {showPicker ? (
                        <div>
                          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
                            やり方を選ぶ
                          </p>
                          <CraftOptionList
                            options={options}
                            selection={selection}
                            onSelect={(id) => {
                              onSelectOption(stage.id, id);
                              setPicking(false);
                            }}
                          />
                        </div>
                      ) : selectedOption ? (
                        <CraftActiveWork
                          option={selectedOption}
                          busy={busy}
                          onComplete={(learned, next) => onCompleteStage(stage.id, learned, next)}
                          onSwitch={() => setPicking(true)}
                        />
                      ) : null}

                      {state.records[stage.id] ? (
                        <div className="rounded-xl bg-emerald-50 px-3 py-2 text-[12px] text-emerald-900">
                          <p>分かったこと: {state.records[stage.id].learned}</p>
                          <p className="mt-1">次にやること: {state.records[stage.id].next}</p>
                        </div>
                      ) : null}
                    </div>
                  ) : stage.status === "done" && state.records[stage.id] ? (
                    <div className="border-t border-zinc-100 px-4 py-3 text-[12px] text-zinc-600">
                      <p className="line-clamp-2">分かったこと: {state.records[stage.id].learned}</p>
                    </div>
                  ) : foggy ? (
                    <div className="border-t border-zinc-100 px-4 py-3">
                      <p className="text-[12px] text-zinc-400">詳細はまだ決まっていません（もや）</p>
                    </div>
                  ) : null}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
