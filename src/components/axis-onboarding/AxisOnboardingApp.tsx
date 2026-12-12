"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AxisClearCeremony } from "@/components/axis-onboarding/AxisClearCeremony";
import { WhyHistorySheet } from "@/components/why/WhyHistorySheet";
import { WhyOptionList } from "@/components/why/WhyOptionList";
import { WhyPrimaryButton, WhyQuestionTitle, WhyShell } from "@/components/why/WhyShell";
import { RoadmapPathNode } from "@/components/projects/workspace/roadmap/RoadmapPathNode";
import {
  axisLineOf,
  clearMasu,
  confirmWhy,
  emptyAxisState,
  loadBestAxisState,
  saveAxisState,
} from "@/lib/axis-onboarding/storage";
import {
  HEARING_QUESTIONS,
  HEARING_REQUEST_TEMPLATE,
  PAIN_CATEGORIES,
  RESEARCH_METHODS,
  TARGET_ATTRIBUTES,
  aggregatePainCategories,
} from "@/lib/axis-onboarding/research";
import {
  HOW_PROCESS,
  contributionLabel,
  methodsForForm,
} from "@/lib/axis-onboarding/howFixed";
import {
  changeTags,
  contributionTags,
  midOverlapAfterStory2,
  overlappingWords,
} from "@/lib/axis-onboarding/themes";
import {
  AXIS_MASU_META,
  type AxisMasuId,
  type AxisOnboardingState,
  type AxisStoryId,
  type AxisWhatCandidate,
} from "@/lib/axis-onboarding/types";
import { pickFixedWhatCandidates } from "@/lib/axis-onboarding/whatFixed";
import { Q0_OPTIONS } from "@/lib/why/questions";
import {
  STORY_ACTION_OPTIONS,
  STORY_CANT_REMEMBER_ID,
  STORY_FORGIVE_OPTIONS,
  STORY_OUTCOME_OPTIONS,
  STORY_RETRY_HINTS,
  STORY_WANT_OPTIONS,
  STORIES,
} from "@/lib/why/stories";
import { CHANGE_WORDS, CONTRIBUTION_WORDS, wordLabel } from "@/lib/why/words";
import { SHAPE_FORM_LABEL } from "@/lib/shape/options";
import { supabase, supabaseEnabled } from "@/lib/supabase";
import type { WhyPersistedState } from "@/lib/why/types";

type Props = {
  onExit: () => void;
};

const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } };

function FreeText({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <label className="mt-4 block">
      <span className="text-[12px] font-medium text-[var(--why-muted)]">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 200))}
        className="mt-1.5 min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 text-[15px] text-[var(--why-text)] outline-none focus:border-[var(--why-accent)]"
      />
    </label>
  );
}

/** WhyHistorySheet 互換の薄いアダプタ */
function toWhyCompat(state: AxisOnboardingState): WhyPersistedState {
  return {
    version: 3,
    sessionId: state.sessionId,
    startedAt: state.startedAt,
    completedAt: state.completedAt,
    currentStepId: "axis",
    resumeStepId: null,
    phase: state.phase === "complete" ? "complete" : "in_progress",
    answers: {},
    stories: {
      "1": {
        storyId: "1",
        primaryOptionId: state.stories["1"].primaryOptionId,
        note: state.stories["1"].note,
        secondaryOptionId: state.stories["1"].secondaryOptionId,
        feelingOptionId: null,
        retryHintId: state.stories["1"].retryHintId,
        skipped: state.stories["1"].skipped,
        updatedAt: state.stories["1"].updatedAt,
      },
      "2": {
        storyId: "2",
        primaryOptionId: state.stories["2"].primaryOptionId,
        note: state.stories["2"].note,
        secondaryOptionId: state.stories["2"].secondaryOptionId,
        feelingOptionId: null,
        retryHintId: state.stories["2"].retryHintId,
        skipped: state.stories["2"].skipped,
        updatedAt: state.stories["2"].updatedAt,
      },
      "3": {
        storyId: "3",
        primaryOptionId: state.stories["3"].primaryOptionId,
        note: state.stories["3"].note,
        secondaryOptionId: state.stories["3"].secondaryOptionId,
        feelingOptionId: null,
        retryHintId: state.stories["3"].retryHintId,
        skipped: state.stories["3"].skipped,
        updatedAt: state.stories["3"].updatedAt,
      },
    },
    theme: state.theme,
    statement: state.why
      ? {
          contribution: state.why.contribution,
          impact: state.why.impact,
          who: state.why.who,
          avoid: state.why.avoid,
          confirmedAt: state.why.confirmedAt,
          version: state.why.version,
          history: state.why.history,
          rereadAt: state.why.rereadAt,
          rereadResponse: state.why.rereadResponse,
        }
      : null,
    beneficiaries: state.beneficiaries,
  };
}

export function AxisOnboardingApp({ onExit }: Props) {
  const reduceMotion = useReducedMotion();
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [state, setState] = useState<AxisOnboardingState>(() => {
    if (typeof window === "undefined") return emptyAxisState();
    return loadBestAxisState(null);
  });
  const [draftMulti, setDraftMulti] = useState<string[]>([]);
  const [draftText, setDraftText] = useState("");
  const [draftContribution, setDraftContribution] = useState("");
  const [draftImpact, setDraftImpact] = useState("");
  const [draftWho, setDraftWho] = useState("");
  const [draftAvoid, setDraftAvoid] = useState("");
  const [axisConfirm, setAxisConfirm] = useState<string[]>([]);
  const [storyPhase, setStoryPhase] = useState<"primary" | "secondary" | "note" | "retry">(
    "primary",
  );
  const [midHint, setMidHint] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [rejectReasons, setRejectReasons] = useState<string[]>([]);

  useEffect(() => {
    if (!supabaseEnabled || !supabase) return;
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const uid = data.session?.user?.id ?? null;
      setOwnerId(uid);
      if (!uid) return;
      setState((cur) => {
        const loaded = loadBestAxisState(uid);
        if (cur.why?.confirmedAt || cur.overviewSeen) return cur;
        return loaded;
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    saveAxisState(state, ownerId);
  }, [state, ownerId]);

  const masuId = state.currentMasu;
  const stepId = state.masu[masuId].stepId;
  const stickyWhy = masuId >= 2 ? axisLineOf(state) : "";

  const setStep = useCallback((masu: AxisMasuId, step: string) => {
    setState((s) => ({
      ...s,
      currentMasu: masu,
      masu: {
        ...s.masu,
        [masu]: {
          ...s.masu[masu],
          stepId: step,
          status: s.masu[masu].status === "cleared" ? "cleared" : "in_progress",
        },
      },
      phase: "in_progress",
    }));
  }, []);

  const pause = useCallback(() => {
    setState((s) => ({
      ...s,
      phase: "paused",
      resumeMasu: s.currentMasu,
      resumeStepId: s.masu[s.currentMasu].stepId,
    }));
  }, []);

  const resume = useCallback(() => {
    setState((s) => ({
      ...s,
      phase: "in_progress",
      currentMasu: s.resumeMasu ?? s.currentMasu,
      masu: {
        ...s.masu,
        [s.resumeMasu ?? s.currentMasu]: {
          ...s.masu[s.resumeMasu ?? s.currentMasu],
          stepId: s.resumeStepId ?? s.masu[s.resumeMasu ?? s.currentMasu].stepId,
          status: "in_progress",
        },
      },
    }));
  }, []);

  const finishClear = useCallback(() => {
    setState((s) => {
      if (!s.clearingMasu) return s;
      const cleared = s.clearingMasu;
      const allDone = [1, 2, 3, 4].every((id) => s.masu[id as AxisMasuId].status === "cleared");
      if (allDone) {
        return {
          ...s,
          clearingMasu: null,
          currentMasu: 4,
          phase: "complete",
          masu: {
            ...s.masu,
            4: { ...s.masu[4], stepId: "circles", status: "cleared" },
          },
        };
      }
      const next = (cleared + 1) as AxisMasuId;
      const entryStep = next === 2 ? "target" : next === 3 ? "candidates" : "process";
      return {
        ...s,
        clearingMasu: null,
        currentMasu: next,
        masu: {
          ...s.masu,
          [next]: {
            ...s.masu[next],
            stepId: entryStep,
            status: "in_progress",
          },
        },
      };
    });
  }, []);

  const contribCounts = useMemo(() => contributionTags(state), [state]);
  const changeCounts = useMemo(() => changeTags(state), [state]);
  const contribOverlap = overlappingWords(contribCounts);
  const changeOverlap = overlappingWords(changeCounts);
  const themesFellBack = contribOverlap.length === 0 || changeOverlap.length === 0;

  let body: ReactNode = null;
  let footer: ReactNode = null;
  let onBack: (() => void) | undefined;
  let hideChrome = false;

  if (state.phase === "paused") {
    hideChrome = true;
    body = (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <WhyQuestionTitle>ここまで保存しました</WhyQuestionTitle>
        <p className="mt-3 text-[13px] text-[var(--why-muted)]">続きから、いつでも戻れます。</p>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <WhyPrimaryButton label="続きから再開" onClick={resume} />
        <button type="button" onClick={onExit} className="min-h-12 text-[13px] text-[var(--why-muted)]">
          閉じる
        </button>
      </div>
    );
  } else if (!state.overviewSeen || stepId === "overview") {
    hideChrome = true;
    body = (
      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto py-6">
        <WhyQuestionTitle>軸づくりロードマップ</WhyQuestionTitle>
        <p className="mt-3 text-center text-[13px] text-[var(--why-muted)]">
          今日は①だけでも大丈夫です。仮の答えで進められます。
        </p>
        <div className="mt-8 flex flex-col items-center gap-5">
          {AXIS_MASU_META.map((m) => (
            <div key={m.id} className="flex flex-col items-center">
              <RoadmapPathNode
                tone={m.id === 1 ? "active" : "upcoming"}
                sparkle={m.id === 1 && !reduceMotion}
              >
                <span className="text-[12px] font-bold text-white">{m.id}</span>
              </RoadmapPathNode>
              <p className="mt-2 text-[13px] font-medium text-[var(--why-text)]">{m.title}</p>
              <p className="text-[11px] text-[var(--why-muted)]">{m.minutes}</p>
            </div>
          ))}
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="① Why を始める"
        onClick={() =>
          setState((s) => ({
            ...s,
            overviewSeen: true,
            currentMasu: 1,
            masu: { ...s.masu, 1: { ...s.masu[1], stepId: "who", status: "in_progress" } },
          }))
        }
      />
    );
  } else if (masuId === 1 && stepId === "who") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col pt-2">
        <WhyQuestionTitle>あなたは、誰のためになりたい？</WhyQuestionTitle>
        <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">仮でOKです。3つまで選べます。</p>
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          <WhyOptionList
            options={Q0_OPTIONS}
            selectedIds={draftMulti.length ? draftMulti : state.beneficiaries.optionIds}
            multi
            maxSelect={3}
            onToggle={(id) =>
              setDraftMulti((prev) => {
                const base = prev.length ? prev : state.beneficiaries.optionIds;
                if (base.includes(id)) return base.filter((x) => x !== id);
                if (base.length >= 3) return base;
                return [...base, id];
              })
            }
          />
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!(draftMulti.length || state.beneficiaries.optionIds.length)}
        onClick={() => {
          const ids = draftMulti.length ? draftMulti : state.beneficiaries.optionIds;
          setState((s) => ({
            ...s,
            beneficiaries: { optionIds: ids, otherText: "" },
          }));
          setDraftMulti([]);
          setStep(1, "story:1");
          setStoryPhase("primary");
        }}
      />
    );
  } else if (masuId === 1 && stepId.startsWith("story:")) {
    const storyId = stepId.split(":")[1] as AxisStoryId;
    const storyDef = STORIES.find((s) => s.id === storyId)!;
    const record = state.stories[storyId];
    const isRegret = storyDef.kind === "regret";
    const primaryOpts = isRegret ? STORY_FORGIVE_OPTIONS : STORY_ACTION_OPTIONS;
    const secondaryOpts = isRegret ? STORY_WANT_OPTIONS : STORY_OUTCOME_OPTIONS;
    const primaryPrompt = isRegret ? "何が許せなかった？" : "何をしていた？";
    const secondaryPrompt = isRegret ? "本当はどうなってほしかった？" : "周りはどうなった？";

    body = (
      <div className="flex min-h-0 flex-1 flex-col pt-2">
        <p className="text-center text-[12px] text-[var(--why-muted)]">
          {storyId === "3" ? "物語3" : `物語${storyId} / 2`}
        </p>
        <WhyQuestionTitle>{storyDef.title}</WhyQuestionTitle>
        <p className="mt-2 text-center text-[13px] text-[var(--why-muted)]">
          {storyPhase === "primary"
            ? primaryPrompt
            : storyPhase === "secondary"
              ? secondaryPrompt
              : storyPhase === "note"
                ? "一言（任意）"
                : "きっかけを変えて、もう一度"}
        </p>
        {midHint && storyId === "2" && storyPhase === "primary" ? (
          <p className="mt-3 text-center text-[13px] text-[var(--why-accent)]">
            重なった言葉が見つかりました: {midHint}
          </p>
        ) : null}
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          {storyPhase === "primary" ? (
            <WhyOptionList
              options={primaryOpts}
              selectedIds={
                record.primaryOptionId && record.primaryOptionId !== STORY_CANT_REMEMBER_ID
                  ? [record.primaryOptionId]
                  : []
              }
              onToggle={(id) => {
                if (id === STORY_CANT_REMEMBER_ID) {
                  setState((s) => ({
                    ...s,
                    stories: {
                      ...s.stories,
                      [storyId]: { ...s.stories[storyId], primaryOptionId: id },
                    },
                  }));
                  setStoryPhase("retry");
                  return;
                }
                setState((s) => ({
                  ...s,
                  stories: {
                    ...s.stories,
                    [storyId]: {
                      ...s.stories[storyId],
                      primaryOptionId: id,
                      skipped: false,
                      updatedAt: new Date().toISOString(),
                    },
                  },
                }));
                setStoryPhase("secondary");
              }}
            />
          ) : null}
          {storyPhase === "secondary" ? (
            <WhyOptionList
              options={secondaryOpts}
              selectedIds={
                record.secondaryOptionId && record.secondaryOptionId !== STORY_CANT_REMEMBER_ID
                  ? [record.secondaryOptionId]
                  : []
              }
              onToggle={(id) => {
                if (id === STORY_CANT_REMEMBER_ID) {
                  setStoryPhase("retry");
                  return;
                }
                setState((s) => ({
                  ...s,
                  stories: {
                    ...s.stories,
                    [storyId]: {
                      ...s.stories[storyId],
                      secondaryOptionId: id,
                      skipped: false,
                      updatedAt: new Date().toISOString(),
                    },
                  },
                }));
                if (isRegret) {
                  setStep(1, "themes");
                  setStoryPhase("primary");
                } else {
                  setStoryPhase("note");
                }
              }}
            />
          ) : null}
          {storyPhase === "note" ? (
            <div>
              <FreeText
                label="どんな場面だった？（任意）"
                value={draftText || record.note}
                onChange={setDraftText}
              />
              <div className="mt-6">
                <WhyPrimaryButton
                  label="次へ"
                  onClick={() => {
                    const note = (draftText || record.note).trim();
                    setState((s) => {
                      const next = {
                        ...s,
                        stories: {
                          ...s.stories,
                          [storyId]: {
                            ...s.stories[storyId],
                            note,
                            updatedAt: new Date().toISOString(),
                          },
                        },
                      };
                      if (storyId === "1") {
                        return next;
                      }
                      const hint = midOverlapAfterStory2(next);
                      if (hint) setMidHint(hint.label);
                      return next;
                    });
                    setDraftText("");
                    if (storyId === "1") {
                      setStep(1, "story:2");
                      setStoryPhase("primary");
                    } else {
                      setStep(1, "story:3");
                      setStoryPhase("primary");
                    }
                  }}
                />
              </div>
            </div>
          ) : null}
          {storyPhase === "retry" ? (
            <WhyOptionList
              options={STORY_RETRY_HINTS}
              selectedIds={record.retryHintId ? [record.retryHintId] : []}
              onToggle={(id) => {
                setState((s) => ({
                  ...s,
                  stories: {
                    ...s.stories,
                    [storyId]: {
                      ...s.stories[storyId],
                      retryHintId: id,
                      primaryOptionId: null,
                      secondaryOptionId: null,
                      note: "",
                    },
                  },
                }));
                setStoryPhase("primary");
              }}
            />
          ) : null}
        </div>
      </div>
    );
    footer = (
      <button
        type="button"
        className="min-h-12 w-full text-[13px] text-[var(--why-muted)]"
        onClick={() => {
          setState((s) => ({
            ...s,
            stories: {
              ...s.stories,
              [storyId]: { ...s.stories[storyId], skipped: true },
            },
          }));
          if (storyId === "1") setStep(1, "story:2");
          else if (storyId === "2") setStep(1, "story:3");
          else setStep(1, "themes");
          setStoryPhase("primary");
        }}
      >
        あとで続ける
      </button>
    );
  } else if (masuId === 1 && stepId === "themes") {
    const contribPool =
      contribOverlap.length > 0
        ? contribOverlap
        : contribCounts.length
          ? contribCounts
          : CONTRIBUTION_WORDS.map((w) => ({
              wordId: w.id,
              label: w.label,
              count: 0,
              kind: "contribution" as const,
              sources: [] as string[],
            }));
    const changePool =
      changeOverlap.length > 0
        ? changeOverlap
        : changeCounts.length
          ? changeCounts
          : CHANGE_WORDS.map((w) => ({
              wordId: w.id,
              label: w.label,
              count: 0,
              kind: "change" as const,
              sources: [] as string[],
            }));
    body = (
      <div className="flex min-h-0 flex-1 flex-col pt-2">
        <WhyQuestionTitle>共通する言葉を見つける</WhyQuestionTitle>
        <p className="mt-2 text-center text-[13px] text-[var(--why-muted)]">
          {themesFellBack
            ? "重なりは見つかりませんでした。いちばん近いと感じるものを選んでください"
            : "重なった言葉です。それぞれ1つ選んでください。"}
        </p>
        <div className="mt-6 min-h-0 flex-1 overflow-y-auto">
          <p className="mb-2 text-[12px] text-[var(--why-muted)]">貢献の言葉</p>
          <div className="mb-6 flex flex-wrap justify-center gap-2">
            {contribPool.map((w) => (
              <button
                key={w.wordId}
                type="button"
                onClick={() =>
                  setState((s) => ({
                    ...s,
                    theme: { ...s.theme, contributionWordId: w.wordId, fellBack: themesFellBack },
                  }))
                }
                className={`min-h-12 rounded-full border px-4 text-[14px] ${
                  state.theme.contributionWordId === w.wordId
                    ? "border-[var(--why-accent)] bg-[var(--why-accent)] text-white"
                    : "border-[var(--why-line)]"
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
          <p className="mb-2 text-[12px] text-[var(--why-muted)]">変化の言葉</p>
          <div className="flex flex-wrap justify-center gap-2">
            {changePool.map((w) => (
              <button
                key={w.wordId}
                type="button"
                onClick={() =>
                  setState((s) => ({
                    ...s,
                    theme: { ...s.theme, changeWordId: w.wordId, fellBack: themesFellBack },
                  }))
                }
                className={`min-h-12 rounded-full border px-4 text-[14px] ${
                  state.theme.changeWordId === w.wordId
                    ? "border-[var(--why-accent)] bg-[var(--why-accent)] text-white"
                    : "border-[var(--why-line)]"
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!state.theme.contributionWordId || !state.theme.changeWordId}
        onClick={() => {
          setDraftContribution(
            state.theme.contributionWordId
              ? wordLabel("contribution", state.theme.contributionWordId)
              : "",
          );
          setDraftImpact(
            state.theme.changeWordId ? wordLabel("change", state.theme.changeWordId) : "",
          );
          setDraftWho(
            state.beneficiaries.optionIds
              .map((id) => Q0_OPTIONS.find((o) => o.id === id)?.label)
              .filter(Boolean)
              .join("・"),
          );
          setDraftAvoid(
            STORY_FORGIVE_OPTIONS.find((o) => o.id === state.stories["3"].primaryOptionId)?.label ??
              "",
          );
          setStep(1, "axis");
        }}
      />
    );
  } else if (masuId === 1 && stepId === "axis") {
    body = (
      <div className="relative flex min-h-0 flex-1 flex-col pt-2 md:pr-[240px]">
        <WhyQuestionTitle>軸の一文を、自分の言葉で書いてください</WhyQuestionTitle>
        <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">
          仮でOKです。あとで何度でも書き直せます。
        </p>
        <div className="mt-6 space-y-3">
          <input
            value={draftContribution}
            onChange={(e) => setDraftContribution(e.target.value.slice(0, 80))}
            className="min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 font-[family-name:var(--font-noto-serif-jp),serif] text-[18px] outline-none focus:border-[var(--why-accent)]"
          />
          <p className="text-center text-[14px] text-[var(--why-muted)]">ことで、</p>
          <input
            value={draftImpact}
            onChange={(e) => setDraftImpact(e.target.value.slice(0, 80))}
            className="min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 font-[family-name:var(--font-noto-serif-jp),serif] text-[18px] outline-none focus:border-[var(--why-accent)]"
          />
          <p className="text-center text-[14px] text-[var(--why-muted)]">になってほしい</p>
        </div>
        <FreeText label="誰のために（任意）" value={draftWho} onChange={setDraftWho} />
        <FreeText label="やらないこと（任意）" value={draftAvoid} onChange={setDraftAvoid} />
        <p className="mt-6 text-center text-[13px] text-[var(--why-muted)]">
          声に出して読んで、自分の言葉だと感じる？
        </p>
        <div className="mt-3">
          <WhyOptionList
            options={[
              { id: "yes", label: "はい" },
              { id: "somewhat", label: "少し違う" },
              { id: "rewrite", label: "書き直す" },
              { id: "draft", label: "仮のまま進む" },
            ]}
            selectedIds={axisConfirm}
            onToggle={(id) => setAxisConfirm([id])}
          />
        </div>
        <WhyHistorySheet state={toWhyCompat(state)} trigger="inline" />
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="Whyを保存する"
        disabled={
          axisConfirm[0] === "rewrite"
            ? false
            : !draftContribution.trim() || !draftImpact.trim() || !axisConfirm.length
        }
        onClick={() => {
          if (axisConfirm[0] === "rewrite") {
            setDraftContribution("");
            setDraftImpact("");
            setAxisConfirm([]);
            return;
          }
          const isDraft = axisConfirm[0] === "draft" || axisConfirm[0] === "somewhat";
          const fields = {
            contribution: draftContribution.trim(),
            impact: draftImpact.trim(),
            who: draftWho.trim(),
            avoid: draftAvoid.trim(),
          };
          setState((s) => {
            const withWhy = confirmWhy(s, fields, isDraft, s.why);
            const mark =
              wordLabel("contribution", s.theme.contributionWordId ?? "") ||
              fields.contribution.slice(0, 8);
            return clearMasu(withWhy, 1, mark);
          });
        }}
      />
    );
  } else if (masuId === 2 && (stepId === "target" || state.masu[2].status === "available")) {
    if (stepId === "target" || state.masu[2].stepId === "target") {
      body = (
        <div className="flex min-h-0 flex-1 flex-col pt-2">
          <WhyQuestionTitle>あなたが向き合いたいのは、どんな人？</WhyQuestionTitle>
          <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">
            選択肢で下書きをつくり、自分の言葉で一文にします（AIなし）。
          </p>
          <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
            <WhyOptionList
              options={TARGET_ATTRIBUTES}
              selectedIds={draftMulti}
              multi
              maxSelect={4}
              onToggle={(id) =>
                setDraftMulti((prev) =>
                  prev.includes(id)
                    ? prev.filter((x) => x !== id)
                    : prev.length >= 4
                      ? prev
                      : [...prev, id],
                )
              }
            />
            <FreeText
              label="ターゲットの一文"
              value={draftText}
              onChange={setDraftText}
            />
          </div>
        </div>
      );
      footer = (
        <WhyPrimaryButton
          label="次へ"
          disabled={!draftText.trim()}
          onClick={() => {
            setState((s) => ({
              ...s,
              target: {
                sentence: draftText.trim(),
                attributeIds: draftMulti,
                isDraft: false,
              },
            }));
            setDraftMulti([]);
            setDraftText("");
            setStep(2, "methods");
          }}
        />
      );
    }
  }

  // Masu 2 continued + 3 + 4 handled below if body still null
  if (!body && masuId === 2 && stepId === "methods") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col pt-2">
        <WhyQuestionTitle>調べ方を選ぶ</WhyQuestionTitle>
        <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">
          机上調査を最低1つ（最大3）。ヒアリングは任意です。
        </p>
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          <WhyOptionList
            options={RESEARCH_METHODS.map((m) => ({
              id: m.id,
              label: `${m.label}${m.optional ? "（任意）" : ""}`,
              scene: `${m.minutes} / ${m.difficulty} — ${m.scene}`,
            }))}
            selectedIds={draftMulti.length ? draftMulti : state.researchMethods}
            multi
            maxSelect={3}
            onToggle={(id) =>
              setDraftMulti((prev) => {
                const base = prev.length ? prev : state.researchMethods;
                if (base.includes(id)) return base.filter((x) => x !== id);
                if (base.length >= 3) return base;
                return [...base, id];
              })
            }
          />
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="調べる"
        disabled={
          !(draftMulti.length || state.researchMethods.length) ||
          !(draftMulti.length ? draftMulti : state.researchMethods).some(
            (id) => id !== "hearing",
          )
        }
        onClick={() => {
          const ids = (draftMulti.length ? draftMulti : state.researchMethods).filter(Boolean);
          setState((s) => ({ ...s, researchMethods: ids }));
          setDraftMulti([]);
          setStep(2, "record");
        }}
      />
    );
  } else if (!body && masuId === 2 && stepId === "record") {
    const method = RESEARCH_METHODS.find((m) => m.id === state.researchMethods[0]) ?? RESEARCH_METHODS[0];
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-2">
        <WhyQuestionTitle>調べて記録する</WhyQuestionTitle>
        <p className="mt-2 text-[13px] text-[var(--why-muted)]">{method.label}</p>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-[13px] text-[var(--why-text)]">
          {method.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        {method.links.map((l) => (
          <a
            key={l.url}
            href={l.url}
            target="_blank"
            rel="noreferrer"
            className="mt-2 block text-[12px] text-[var(--why-muted)] underline"
          >
            {l.label}（取得日 {l.retrievedAt}）
          </a>
        ))}
        {method.id === "hearing" ? (
          <div className="mt-4 rounded-xl border border-[var(--why-line)] p-3 text-[12px] text-[var(--why-muted)]">
            <p className="whitespace-pre-wrap">{HEARING_REQUEST_TEMPLATE}</p>
            <ul className="mt-2 list-disc pl-4">
              {HEARING_QUESTIONS.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
            <p className="mt-2">個人が特定できる情報は書かないでください。</p>
          </div>
        ) : null}
        <FreeText label="分かったこと" value={draftContribution} onChange={setDraftContribution} />
        <FreeText label="意外だったこと" value={draftImpact} onChange={setDraftImpact} />
        <FreeText label="まだ分からないこと" value={draftWho} onChange={setDraftWho} />
        <p className="mt-4 text-[12px] text-[var(--why-muted)]">困りごとカテゴリ（最大2）</p>
        <WhyOptionList
          options={PAIN_CATEGORIES}
          selectedIds={draftMulti}
          multi
          maxSelect={2}
          onToggle={(id) =>
            setDraftMulti((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 2 ? prev : [...prev, id],
            )
          }
        />
        <button
          type="button"
          disabled={loadingAi}
          onClick={async () => {
            setLoadingAi(true);
            try {
              const res = await fetch("/api/axis/research-sources", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                  axisLine: axisLineOf(state),
                  targetSentence: state.target?.sentence,
                  methodIds: state.researchMethods,
                }),
              });
              const data = (await res.json()) as {
                sources?: Array<{
                  id?: string;
                  title: string;
                  url: string;
                  note: string;
                  retrievedAt: string;
                  needsReview: boolean;
                }>;
              };
              setState((s) => ({
                ...s,
                researchSources: (data.sources ?? []).map((src, i) => ({
                  id: src.id ?? `src-${i}`,
                  title: src.title,
                  url: src.url,
                  note: src.note,
                  retrievedAt: src.retrievedAt,
                  needsReview: src.needsReview,
                })),
              }));
            } finally {
              setLoadingAi(false);
            }
          }}
          className="mt-4 min-h-12 text-[13px] font-medium text-[var(--why-accent)]"
        >
          {loadingAi ? "探しています…" : "調べ物を手伝ってもらう（任意）"}
        </button>
        {state.researchSources.length ? (
          <ul className="mt-3 space-y-2 text-[12px]">
            {state.researchSources.map((s) => (
              <li key={s.id} className="border-t border-[var(--why-line)] pt-2">
                <a href={s.url} target="_blank" rel="noreferrer" className="underline">
                  {s.title}
                </a>
                <p className="text-[var(--why-muted)]">
                  {s.note} / {s.retrievedAt}
                  {s.needsReview ? " / 要確認" : ""}
                </p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="記録して整理へ"
        disabled={!draftContribution.trim() || !draftMulti.length}
        onClick={() => {
          setState((s) => ({
            ...s,
            researchRecords: [
              ...s.researchRecords,
              {
                id: crypto.randomUUID(),
                methodId: method.id,
                learned: draftContribution.trim(),
                surprised: draftImpact.trim(),
                unknown: draftWho.trim(),
                categories: draftMulti,
                createdAt: new Date().toISOString(),
              },
            ],
          }));
          setDraftContribution("");
          setDraftImpact("");
          setDraftWho("");
          setDraftMulti([]);
          setStep(2, "pain");
        }}
      />
    );
  } else if (!body && masuId === 2 && stepId === "pain") {
    const ranked = aggregatePainCategories(state.researchRecords);
    const pool =
      ranked.filter((r) => r.count >= 2).slice(0, 3).length > 0
        ? ranked.filter((r) => r.count >= 2).slice(0, 3)
        : ranked;
    const options =
      pool.length > 0
        ? pool.map((p) => ({
            id: p.categoryId,
            label: PAIN_CATEGORIES.find((c) => c.id === p.categoryId)?.label ?? p.categoryId,
            scene: `${p.count}件の記録`,
          }))
        : PAIN_CATEGORIES;
    body = (
      <div className="flex min-h-0 flex-1 flex-col pt-2">
        <WhyQuestionTitle>いちばん向き合いたい困りごとは？</WhyQuestionTitle>
        <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">
          仮でOKです。記録が少なくても選べます。
        </p>
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          <WhyOptionList
            options={options}
            selectedIds={draftMulti}
            onToggle={(id) => setDraftMulti([id])}
          />
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="情報収集を終える"
        disabled={!draftMulti.length}
        onClick={() => {
          const selected = draftMulti[0];
          const label =
            PAIN_CATEGORIES.find((c) => c.id === selected)?.label ?? selected;
          setState((s) => {
            const pains = aggregatePainCategories(s.researchRecords).map((p) => ({
              categoryId: p.categoryId,
              count: p.count,
              selected: p.categoryId === selected,
            }));
            return clearMasu({ ...s, painPoints: pains }, 2, label);
          });
          setDraftMulti([]);
        }}
      />
    );
  } else if (!body && masuId === 3) {
    if (stepId === "candidates" || state.masu[3].status === "available") {
      const ensureCandidates = async () => {
        if (state.whatCandidates.length >= 3) return;
        setLoadingAi(true);
        try {
          const res = await fetch("/api/axis/what-candidates", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              axisLine: axisLineOf(state),
              targetSentence: state.target?.sentence,
              painLabel: PAIN_CATEGORIES.find(
                (c) => c.id === state.painPoints.find((p) => p.selected)?.categoryId,
              )?.label,
              rejectReasons,
            }),
          });
          const data = (await res.json()) as { candidates?: AxisWhatCandidate[] };
          setState((s) => ({
            ...s,
            whatCandidates: data.candidates?.length
              ? data.candidates
              : pickFixedWhatCandidates(),
            masu: { ...s.masu, 3: { ...s.masu[3], stepId: "candidates", status: "in_progress" } },
          }));
        } finally {
          setLoadingAi(false);
        }
      };
      if (!state.whatCandidates.length && !loadingAi) {
        void ensureCandidates();
      }
      body = (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-2">
          <WhyQuestionTitle>作るものの種（仮）を選ぶ</WhyQuestionTitle>
          <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">
            今の仮の答えでOKです。試しながら変えていきます。
          </p>
          <p className="mt-3 text-[12px] text-[var(--why-muted)]">
            困りごと:{" "}
            {PAIN_CATEGORIES.find(
              (c) => c.id === state.painPoints.find((p) => p.selected)?.categoryId,
            )?.label ?? "—"}
          </p>
          {loadingAi ? (
            <p className="mt-8 text-center text-[13px] text-[var(--why-muted)]">候補を用意しています…</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {state.whatCandidates.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setState((s) => ({
                        ...s,
                        what: {
                          form: c.form,
                          name: c.name,
                          text: c.summary,
                          baseCandidateId: c.id,
                          isDraft: true,
                        },
                      }));
                      setStep(3, "edit");
                    }}
                    className="min-h-12 w-full border-t border-[var(--why-line)] px-1 py-3 text-left"
                  >
                    <span className="block text-[11px] text-[var(--why-muted)]">
                      {SHAPE_FORM_LABEL[c.form]}
                      {c.needsReview ? " ・要確認" : ""}
                    </span>
                    <span className="mt-1 block font-[family-name:var(--font-noto-serif-jp),serif] text-[16px]">
                      {c.name}
                    </span>
                    <span className="mt-1 block text-[13px] text-[var(--why-muted)]">{c.summary}</span>
                    <a
                      href={c.exampleUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="mt-1 block text-[12px] underline"
                    >
                      近い実在例: {c.exampleName}
                    </a>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="mt-4 min-h-12 text-[13px] text-[var(--why-muted)]"
            disabled={state.whatRejectRounds >= 3 || loadingAi}
            onClick={() => {
              setRejectReasons(["wrong_way"]);
              setState((s) => ({
                ...s,
                whatCandidates: [],
                whatRejectRounds: s.whatRejectRounds + 1,
              }));
            }}
          >
            どれも違う（最大3回）
          </button>
        </div>
      );
    } else if (stepId === "edit" && state.what) {
      body = (
        <div className="flex min-h-0 flex-1 flex-col pt-2">
          <WhyQuestionTitle>自分の言葉に直す（任意）</WhyQuestionTitle>
          <FreeText
            label="名前"
            value={draftText || state.what.name}
            onChange={setDraftText}
          />
          <label className="mt-4 block">
            <span className="text-[12px] text-[var(--why-muted)]">一言</span>
            <textarea
              value={draftContribution || state.what.text}
              onChange={(e) => setDraftContribution(e.target.value.slice(0, 300))}
              rows={4}
              className="mt-1.5 min-h-[6rem] w-full rounded-xl border border-[var(--why-line)] bg-[var(--why-surface)] px-3 py-2 text-[15px]"
            />
          </label>
        </div>
      );
      footer = (
        <WhyPrimaryButton
          label="What（仮）を保存"
          onClick={() => {
            const name = (draftText || state.what!.name).trim();
            const text = (draftContribution || state.what!.text).trim();
            setState((s) =>
              clearMasu(
                {
                  ...s,
                  what: { ...s.what!, name, text, isDraft: true },
                },
                3,
                name.slice(0, 10),
              ),
            );
            setDraftText("");
            setDraftContribution("");
          }}
        />
      );
    }
  } else if (!body && masuId === 4) {
    if (stepId === "circles" || ([1, 2, 3, 4].every((id) => state.masu[id as AxisMasuId].status === "cleared") && stepId === "circles")) {
      body = (
        <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto pt-4">
          <WhyQuestionTitle>あなたの3つの輪</WhyQuestionTitle>
          <div className="mt-6 space-y-5 text-center">
            <div>
              <p className="text-[11px] text-[var(--why-accent)]">Why</p>
              <p className="mt-1 font-[family-name:var(--font-noto-serif-jp),serif] text-[16px]">
                {axisLineOf(state) || "—"}
                {state.why?.isDraft ? "（仮）" : ""}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--why-muted)]">What</p>
              <p className="mt-1 text-[14px]">
                {state.what?.name || "—"}
                {state.what?.isDraft ? "（仮）" : ""}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[var(--why-muted)]">How</p>
              <p className="mt-1 text-[14px]">
                {state.how?.label || "—"}
                {state.how?.isDraft ? "（仮）" : ""}
              </p>
            </div>
          </div>
          <p className="mt-8 text-[12px] text-[var(--why-muted)]">
            診断ではありません。あなたが選んだ言葉、書いた言葉です。
          </p>
        </div>
      );
      footer = (
        <div className="flex flex-col gap-2">
          <WhyPrimaryButton label="プロジェクトへ進む" onClick={onExit} />
          <button type="button" onClick={onExit} className="min-h-12 text-[13px] text-[var(--why-muted)]">
            閉じる
          </button>
        </div>
      );
    } else {
      const form = state.what?.form ?? "app";
      const process = HOW_PROCESS[form];
      const methods = methodsForForm(form);
      const hint = contributionLabel(state.theme.contributionWordId);
      body = (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-2">
          <WhyQuestionTitle>最初の一手を選ぶ</WhyQuestionTitle>
          <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">
            {process.label}: {process.stages.join(" → ")}
          </p>
          <ul className="mt-4">
            {methods.map((m) => {
              const near =
                hint &&
                m.contributionHints.some(
                  (h) => CONTRIBUTION_WORDS.find((w) => w.id === h)?.label === hint || h === state.theme.contributionWordId,
                );
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setState((s) =>
                        clearMasu(
                          {
                            ...s,
                            how: {
                              stageId: process.stageId,
                              optionId: m.id,
                              label: m.label,
                              steps: m.steps,
                              isDraft: false,
                            },
                          },
                          4,
                          m.label.slice(0, 12),
                        ),
                      );
                    }}
                    className="min-h-12 w-full border-t border-[var(--why-line)] px-1 py-3 text-left"
                  >
                    <span className="block text-[15px] font-medium">{m.label}</span>
                    {near ? (
                      <span className="mt-1 block text-[11px] text-[var(--why-accent)]">
                        あなたが選んだ「{hint}」に近い方法
                      </span>
                    ) : null}
                    <span className="mt-1 block text-[12px] text-[var(--why-muted)]">
                      {m.minutes} / {m.difficulty} / {m.cost}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      );
    }
  }

  if (!body) {
    // default: jump into current masu entry step
    body = (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <WhyQuestionTitle>{AXIS_MASU_META[masuId - 1]?.title}</WhyQuestionTitle>
        <p className="mt-3 text-[13px] text-[var(--why-muted)]">続きから進めます。</p>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="進む"
        onClick={() => {
          if (masuId === 2) setStep(2, "target");
          else if (masuId === 3) setStep(3, "candidates");
          else if (masuId === 4) setStep(4, "process");
          else setStep(1, "who");
        }}
      />
    );
  }

  const progress =
    ([1, 2, 3, 4].filter((id) => state.masu[id as AxisMasuId].status === "cleared").length +
      (state.masu[masuId].status === "in_progress" ? 0.35 : 0)) /
    4;

  return (
    <>
      <WhyShell
        progress={Math.min(1, progress)}
        hideChrome={hideChrome}
        onBack={
          hideChrome
            ? undefined
            : () => {
                if (masuId === 1 && stepId === "who") onExit();
                else onBack?.();
              }
        }
        onPause={hideChrome || state.clearingMasu ? undefined : pause}
        footer={footer}
        footerNote={
          stickyWhy ? (
            <p className="mb-2 line-clamp-2 text-[11px] text-[var(--why-muted)]">
              軸: {stickyWhy}
              {state.why?.isDraft ? "（仮）" : ""}
            </p>
          ) : null
        }
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={`${masuId}-${stepId}-${storyPhase}`}
            className="flex min-h-0 flex-1 flex-col"
            {...(reduceMotion ? {} : fade)}
          >
            {body}
          </motion.div>
        </AnimatePresence>
      </WhyShell>
      {state.clearingMasu ? (
        <AxisClearCeremony
          state={state}
          clearingMasu={state.clearingMasu}
          onDone={finishClear}
        />
      ) : null}
    </>
  );
}
