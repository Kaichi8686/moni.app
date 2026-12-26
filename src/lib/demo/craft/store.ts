"use client";

import { useCallback, useEffect, useState } from "react";
import {
  EMPTY_CRAFT_STATE,
  newId,
  type CraftDemoState,
  type CraftGenre,
  type CraftOption,
  type CraftRecord,
  type CraftSelection,
  type CraftStage,
} from "@/lib/demo/craft/types";
import {
  detailLineFor,
  mockOptionsForStage,
  mockStagesForGenre,
  nextSkeletonStage,
} from "@/lib/demo/craft/mockCatalog";

const STORAGE_KEY = "moni:demo-craft:v1";

function readStorage(): CraftDemoState {
  if (typeof window === "undefined") return EMPTY_CRAFT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_CRAFT_STATE;
    const parsed = JSON.parse(raw) as CraftDemoState;
    if (parsed?.version !== 1) return EMPTY_CRAFT_STATE;
    return { ...EMPTY_CRAFT_STATE, ...parsed, version: 1 };
  } catch {
    return EMPTY_CRAFT_STATE;
  }
}

function writeStorage(state: CraftDemoState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

async function fetchJson<T>(url: string, body: unknown): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function useCraftDemoStore() {
  const [state, setState] = useState<CraftDemoState>(EMPTY_CRAFT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setState(readStorage());
    setHydrated(true);
  }, []);

  const commit = useCallback((next: CraftDemoState | ((prev: CraftDemoState) => CraftDemoState)) => {
    setState((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      writeStorage(resolved);
      return resolved;
    });
  }, []);

  const setTab = useCallback(
    (tab: CraftDemoState["tab"]) => {
      commit((s) => ({ ...s, tab }));
    },
    [commit],
  );

  const resetAll = useCallback(() => {
    writeStorage(EMPTY_CRAFT_STATE);
    setState(EMPTY_CRAFT_STATE);
    setError("");
  }, []);

  const createGoal = useCallback(
    async (title: string, genre: CraftGenre) => {
      const trimmed = title.trim();
      if (!trimmed) {
        setError("作りたいものを書いてください。");
        return;
      }
      setBusy(true);
      setError("");
      try {
        const goalId = newId("goal");
        const goal = { id: goalId, title: trimmed.slice(0, 120), genre };

        const ai = await fetchJson<{ stages?: CraftStage[]; offline?: boolean }>("/api/demo/craft/stages", {
          title: goal.title,
          genre,
          goalId,
        });

        let stages =
          ai?.stages && ai.stages.length >= 3
            ? ai.stages
            : mockStagesForGenre(genre, goalId, goal.title);

        // 先頭だけ詳細・進行中
        stages = stages.slice(0, 4).map((s, i) => ({
          ...s,
          goalId,
          order: i,
          status: i === 0 ? "doing" : "todo",
          isDetailed: i === 0,
          goalLine: i === 0 ? s.goalLine || detailLineFor(genre, s.name, goal.title) : "",
        }));

        const first = stages[0];
        let options: CraftOption[] = [];
        if (first) {
          const optAi = await fetchJson<{ options?: CraftOption[] }>("/api/demo/craft/options", {
            title: goal.title,
            genre,
            stageId: first.id,
            stageName: first.name,
            stageGoal: first.goalLine,
          });
          options =
            optAi?.options && optAi.options.length >= 3
              ? optAi.options.map((o) => ({ ...o, stageId: first.id }))
              : mockOptionsForStage({ genre, stageId: first.id, stageName: first.name });
        }

        commit({
          version: 1,
          goal,
          stages,
          optionsByStage: first ? { [first.id]: options } : {},
          selections: {},
          records: {},
          tab: "roadmap",
        });
      } finally {
        setBusy(false);
      }
    },
    [commit],
  );

  const selectOption = useCallback(
    (stageId: string, optionId: string) => {
      commit((s) => ({
        ...s,
        selections: {
          ...s.selections,
          [stageId]: { stageId, optionId, status: "active" } satisfies CraftSelection,
        },
      }));
    },
    [commit],
  );

  const completeStage = useCallback(
    async (stageId: string, record: Pick<CraftRecord, "learned" | "next">) => {
      const learned = record.learned.trim();
      const nextText = record.next.trim();
      if (!learned || !nextText) {
        setError("「分かったこと」と「次にやること」の両方を書いてください。");
        return;
      }
      setBusy(true);
      setError("");
      try {
        const prev = readStorage();
        if (!prev.goal) return;

        const stages = prev.stages.map((st) => {
          if (st.id === stageId) return { ...st, status: "done" as const };
          return st;
        });
        const idx = stages.findIndex((st) => st.id === stageId);
        let nextStages = [...stages];
        const nextIdx = idx + 1;

        if (nextIdx >= nextStages.length) {
          const extra = nextSkeletonStage(prev.goal.genre, prev.goal.id, nextStages.length);
          if (extra) nextStages = [...nextStages, extra];
        }

        nextStages = nextStages.map((st, i) => {
          if (i === nextIdx) {
            return {
              ...st,
              status: "doing" as const,
              isDetailed: true,
              goalLine: st.goalLine || detailLineFor(prev.goal!.genre, st.name, prev.goal!.title),
            };
          }
          if (i > nextIdx && st.status !== "done") {
            return { ...st, status: "todo" as const, isDetailed: false };
          }
          return st;
        });

        const selections = { ...prev.selections };
        if (selections[stageId]) {
          selections[stageId] = { ...selections[stageId], status: "done" };
        }

        const nextState: CraftDemoState = {
          ...prev,
          stages: nextStages,
          selections,
          records: {
            ...prev.records,
            [stageId]: { stageId, learned: learned.slice(0, 400), next: nextText.slice(0, 400) },
          },
        };
        writeStorage(nextState);
        setState(nextState);

        const doing = nextStages.find((st) => st.status === "doing");
        if (doing && prev.goal && !nextState.optionsByStage[doing.id]?.length) {
          const optAi = await fetchJson<{ options?: CraftOption[] }>("/api/demo/craft/options", {
            title: prev.goal.title,
            genre: prev.goal.genre,
            stageId: doing.id,
            stageName: doing.name,
            stageGoal: doing.goalLine,
          });
          const options =
            optAi?.options && optAi.options.length >= 3
              ? optAi.options.map((o) => ({ ...o, stageId: doing.id }))
              : mockOptionsForStage({
                  genre: prev.goal.genre,
                  stageId: doing.id,
                  stageName: doing.name,
                });
          commit((s) => ({
            ...s,
            optionsByStage: { ...s.optionsByStage, [doing.id]: options },
          }));
        }
      } finally {
        setBusy(false);
      }
    },
    [commit],
  );

  const ensureOptions = useCallback(
    async (stage: CraftStage) => {
      if (!state.goal) return;
      if (state.optionsByStage[stage.id]?.length) return;
      setBusy(true);
      try {
        const optAi = await fetchJson<{ options?: CraftOption[] }>("/api/demo/craft/options", {
          title: state.goal.title,
          genre: state.goal.genre,
          stageId: stage.id,
          stageName: stage.name,
          stageGoal: stage.goalLine,
        });
        const options =
          optAi?.options && optAi.options.length >= 3
            ? optAi.options.map((o) => ({ ...o, stageId: stage.id }))
            : mockOptionsForStage({
                genre: state.goal.genre,
                stageId: stage.id,
                stageName: stage.name,
              });
        commit((s) => ({
          ...s,
          optionsByStage: { ...s.optionsByStage, [stage.id]: options },
        }));
      } finally {
        setBusy(false);
      }
    },
    [commit, state.goal, state.optionsByStage],
  );

  return {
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
  };
}
