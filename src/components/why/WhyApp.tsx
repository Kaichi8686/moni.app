"use client";

import { pullCloudState } from "@/lib/cloudState";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { WhyHistorySheet } from "@/components/why/WhyHistorySheet";
import { WhyOptionList } from "@/components/why/WhyOptionList";
import { WhyPrimaryButton, WhyQuestionTitle, WhyShell } from "@/components/why/WhyShell";
import {
  beneficiariesLabel,
  confirmedAxisText,
  selectionChipParts,
} from "@/lib/why/labels";
import {
  AXIS_CONFIRM_OPTIONS,
  D_MONEY_OPTIONS,
  D_PRAISE_OPTIONS,
  Q0_OPTIONS,
  REREAD_OPTIONS,
  WHY_PROMPTS,
} from "@/lib/why/questions";
import {
  STORIES,
  STORY_ACTION_OPTIONS,
  STORY_CANT_REMEMBER_ID,
  STORY_FEELING_OPTIONS,
  STORY_FORGIVE_OPTIONS,
  STORY_OUTCOME_OPTIONS,
  STORY_RETRY_HINTS,
  STORY_WANT_OPTIONS,
  type StoryId,
} from "@/lib/why/stories";
import {
  confirmStatement,
  emptyWhyState,
  ensureStatement,
  loadBestWhyState,
  patchStatementField,
  patchStory,
  saveWhyState,
  statementFieldsOf,
  upsertAnswer,
} from "@/lib/why/storage";
import {
  findResumeStepId,
  formatAxisLine,
  nextStepId,
  prevStepId,
  progressRatio,
  shouldOfferReread,
  stepById,
  type WhyStep,
} from "@/lib/why/steps";
import {
  allAnsweredWords,
  changeTagsFromState,
  contributionTagsFromState,
  overlappingWords,
  rememberedStoryCount,
} from "@/lib/why/themes";
import type {
  StoryRecord,
  WhyOption,
  WhyPersistedState,
  WhyStatementFields,
} from "@/lib/why/types";
import { emptyStory } from "@/lib/why/types";
import { CHANGE_WORDS, CONTRIBUTION_WORDS, wordLabel } from "@/lib/why/words";
import { supabase, supabaseEnabled } from "@/lib/supabase";

type Props = {
  onExit: () => void;
  onContinueToShape?: (why: WhyPersistedState) => void;
};

const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

function initialWhyState(): WhyPersistedState {
  if (typeof window === "undefined") return emptyWhyState();
  const loaded = loadBestWhyState(null);
  if (loaded.phase === "paused") {
    return { ...loaded, currentStepId: "paused" };
  }
  return shouldOfferReread(loaded) ? { ...loaded, currentStepId: "reread" } : loaded;
}

function FreeTextLine({
  value,
  onChange,
  label = "一言あれば（任意）",
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
}) {
  return (
    <label className="mt-5 block">
      <span className="text-[12px] font-medium text-[var(--why-muted)]">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 120))}
        className="mt-1.5 min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 text-[15px] text-[var(--why-text)] outline-none focus:border-[var(--why-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)]"
      />
    </label>
  );
}

function SelectHint({
  count,
  max,
  atMax,
}: {
  count: number;
  max?: number;
  atMax?: boolean;
}) {
  let text = "1つ以上選ぶと進めます";
  if (typeof max === "number") {
    if (atMax) text = `選べるのは${max}つまでです。外してから選んでください`;
    else if (count > 0) text = `${max}つまで選べます`;
  }
  return <p className="mt-4 text-center text-[12px] text-[var(--why-muted)]">{text}</p>;
}

function SelectionChips({ parts }: { parts: string[] }) {
  const [expanded, setExpanded] = useState(false);
  if (!parts.length) return null;
  const full = `これまでの選択: ${parts.join(" / ")}`;
  const compact = full.length > 42 && !expanded ? `${full.slice(0, 40)}…` : full;
  return (
    <button
      type="button"
      onClick={() => setExpanded((v) => !v)}
      className="mb-2 w-full text-left text-[11px] leading-snug text-[var(--why-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)]"
    >
      {compact}
    </button>
  );
}

/** A. Golden Circle 開始アニメ（1回・1.2s） */
function GoldenCircleIntro({ reduceMotion }: { reduceMotion: boolean | null }) {
  return (
    <div className="mx-auto mt-6 flex h-40 w-40 items-center justify-center" aria-hidden>
      <svg viewBox="0 0 120 120" className="h-full w-full">
        <motion.circle
          cx="60"
          cy="60"
          r="14"
          fill="var(--why-accent)"
          initial={reduceMotion ? false : { scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.25 }}
        />
        <motion.circle
          cx="60"
          cy="60"
          r="28"
          fill="none"
          stroke="var(--why-accent)"
          strokeWidth="2.5"
          initial={reduceMotion ? false : { pathLength: 0, opacity: 0.3 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : 0.15 }}
        />
        <motion.circle
          cx="60"
          cy="60"
          r="44"
          fill="none"
          stroke="var(--why-line)"
          strokeWidth="1.5"
          initial={reduceMotion ? false : { pathLength: 0, opacity: 0.15 }}
          animate={{ pathLength: 1, opacity: 0.35 }}
          transition={{ duration: reduceMotion ? 0 : 0.4, delay: reduceMotion ? 0 : 0.45 }}
        />
        <motion.circle
          cx="60"
          cy="60"
          r="56"
          fill="none"
          stroke="var(--why-line)"
          strokeWidth="1.25"
          initial={reduceMotion ? false : { pathLength: 0, opacity: 0.1 }}
          animate={{ pathLength: 1, opacity: 0.22 }}
          transition={{ duration: reduceMotion ? 0 : 0.35, delay: reduceMotion ? 0 : 0.75 }}
        />
      </svg>
      <span className="sr-only">Why、How、What の3つの輪</span>
    </div>
  );
}

function AxisConfirmBurst({ reduceMotion }: { reduceMotion: boolean | null }) {
  if (reduceMotion) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center" aria-hidden>
      <motion.div
        className="h-4 w-4 rounded-full bg-[var(--why-accent)]"
        initial={{ scale: 1, opacity: 0.9 }}
        animate={{ scale: 28, opacity: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
      />
    </div>
  );
}

type StoryPhase = "primary" | "note" | "secondary" | "feeling" | "retry";

function storyPhaseOf(record: StoryRecord): StoryPhase {
  if (record.skipped) return "primary";
  if (!record.primaryOptionId) return "primary";
  if (record.primaryOptionId === STORY_CANT_REMEMBER_ID) return "retry";
  if (record.secondaryOptionId === null) return "note";
  if (record.secondaryOptionId === STORY_CANT_REMEMBER_ID) return "retry";
  if (!record.feelingOptionId) return "feeling";
  return "feeling";
}

export function WhyApp({ onExit, onContinueToShape }: Props) {
  const reduceMotion = useReducedMotion();
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [state, setState] = useState<WhyPersistedState>(initialWhyState);
  const [openingRevealed, setOpeningRevealed] = useState(false);
  const [draftStepId, setDraftStepId] = useState<string | null>(null);
  const [draftMulti, setDraftMulti] = useState<string[]>([]);
  const [draftText, setDraftText] = useState("");
  const [draftContribution, setDraftContribution] = useState("");
  const [draftImpact, setDraftImpact] = useState("");
  const [draftWho, setDraftWho] = useState("");
  const [draftAvoid, setDraftAvoid] = useState("");
  const [draftThemeContrib, setDraftThemeContrib] = useState<string | null>(null);
  const [draftThemeChange, setDraftThemeChange] = useState<string | null>(null);
  const [axisConfirm, setAxisConfirm] = useState<string[]>([]);
  const [showBurst, setShowBurst] = useState(false);
  const [reviewBaseline, setReviewBaseline] = useState<WhyStatementFields | null>(null);
  const [storyPhaseOverride, setStoryPhaseOverride] = useState<StoryPhase | null>(null);
  const autoAdvanceRef = useRef<number | null>(null);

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
      const loaded = loadBestWhyState(uid);
      setState((current) => {
        if (current.statement?.confirmedAt) return current;
        if (
          current.beneficiaries.optionIds.length ||
          Object.keys(current.answers).length ||
          Object.values(current.stories).some((s) => s.primaryOptionId || s.skipped)
        ) {
          if (
            !loaded.statement?.confirmedAt &&
            !loaded.beneficiaries.optionIds.length &&
            !Object.values(loaded.stories).some((s) => s.primaryOptionId || s.skipped)
          ) {
            return current;
          }
        }
        let next = loaded;
        if (loaded.phase === "paused") next = { ...loaded, currentStepId: "paused" };
        else if (shouldOfferReread(loaded)) next = { ...loaded, currentStepId: "reread" };
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    saveWhyState(state, ownerId);
    if (ownerId) saveWhyState(state, null);
  }, [state, ownerId]);

  const step: WhyStep = stepById(state.currentStepId) ?? { id: "intro", kind: "intro" };

  useEffect(() => {
    setDraftStepId(null);
    setStoryPhaseOverride(null);
    setAxisConfirm([]);
    if (step.kind === "q0") {
      setDraftMulti(state.beneficiaries.optionIds);
      setDraftText(state.beneficiaries.otherText);
    } else if (step.kind === "d_money") {
      setDraftMulti(state.answers.d_money?.selectedOptionIds ?? []);
    } else if (step.kind === "d_praise") {
      setDraftMulti(state.answers.d_praise?.selectedOptionIds ?? []);
    } else if (step.kind === "themes") {
      setDraftThemeContrib(state.theme.contributionWordId);
      setDraftThemeChange(state.theme.changeWordId);
    } else if (step.kind === "axis" || step.kind === "done") {
      const s = state.statement;
      setDraftContribution(
        s?.contribution ||
          (state.theme.contributionWordId
            ? wordLabel("contribution", state.theme.contributionWordId)
            : ""),
      );
      setDraftImpact(
        s?.impact ||
          (state.theme.changeWordId ? wordLabel("change", state.theme.changeWordId) : ""),
      );
      setDraftWho(s?.who || beneficiariesLabel(state));
      const forgiveLab =
        STORY_FORGIVE_OPTIONS.find((o) => o.id === state.stories["3"]?.primaryOptionId)?.label ?? "";
      setDraftAvoid(s?.avoid || forgiveLab);
      setReviewBaseline(statementFieldsOf(ensureStatement(state)));
    } else if (step.kind === "reread") {
      const r = state.statement?.rereadResponse;
      setDraftMulti(r ? [r === "rewrite" ? "rewrite" : r] : []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync drafts when step changes
  }, [step.id]);

  useEffect(() => {
    if (step.kind !== "q0") {
      setOpeningRevealed(true);
      return;
    }
    setOpeningRevealed(false);
    const t = window.setTimeout(() => setOpeningRevealed(true), reduceMotion ? 0 : 700);
    return () => window.clearTimeout(t);
  }, [step.kind, reduceMotion]);

  const goTo = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      currentStepId: id,
      phase: id === "paused" ? "paused" : s.phase === "complete" ? s.phase : "in_progress",
      resumeStepId: id === "paused" ? s.resumeStepId : s.resumeStepId,
    }));
  }, []);

  const pause = useCallback(() => {
    setState((s) => ({
      ...s,
      resumeStepId: s.currentStepId === "paused" ? s.resumeStepId : s.currentStepId,
      currentStepId: "paused",
      phase: "paused",
    }));
  }, []);

  const resume = useCallback(() => {
    setState((s) => ({
      ...s,
      currentStepId: findResumeStepId(s),
      phase: s.statement?.confirmedAt ? "complete" : "in_progress",
    }));
  }, []);

  const chipParts = useMemo(() => selectionChipParts(state), [state]);

  const commitMulti = useCallback(
    (ids: string[], questionId: string, advance: boolean) => {
      setState((s) => {
        let next = upsertAnswer(s, questionId, ids);
        if (questionId === "q0" || step.kind === "q0") {
          next = {
            ...next,
            beneficiaries: { optionIds: ids, otherText: draftText },
          };
        }
        if (advance) {
          const nid = nextStepId({ ...next, currentStepId: step.id });
          if (nid) next = { ...next, currentStepId: nid, phase: "in_progress" };
        }
        return next;
      });
    },
    [draftText, step.id, step.kind],
  );

  const onSingleAuto = useCallback(
    (id: string, questionId: string) => {
      setDraftMulti([id]);
      if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = window.setTimeout(() => {
        commitMulti([id], questionId, true);
      }, reduceMotion ? 0 : 220);
    },
    [commitMulti, reduceMotion],
  );

  useEffect(() => {
    return () => {
      if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current);
    };
  }, []);

  const storyId = (step.refId as StoryId | undefined) ?? "1";
  const storyDef = STORIES.find((s) => s.id === storyId) ?? STORIES[0];
  const storyRecord = state.stories[storyId] ?? emptyStory(storyId);
  const storyPhase =
    storyPhaseOverride ?? (step.kind === "story" ? storyPhaseOf(storyRecord) : "primary");

  const advanceFromStory = useCallback(
    (record: StoryRecord) => {
      setState((s) => {
        const patched = patchStory(s, storyId, record);
        const nid = nextStepId({ ...patched, currentStepId: step.id });
        return nid ? { ...patched, currentStepId: nid, phase: "in_progress" } : patched;
      });
      setStoryPhaseOverride(null);
    },
    [storyId, step.id],
  );

  const skipStory = useCallback(() => {
    advanceFromStory({
      ...storyRecord,
      skipped: true,
      primaryOptionId: null,
      secondaryOptionId: null,
      feelingOptionId: null,
    });
  }, [advanceFromStory, storyRecord]);

  const contribCounts = useMemo(() => contributionTagsFromState(state), [state]);
  const changeCounts = useMemo(() => changeTagsFromState(state), [state]);
  const contribOverlap = useMemo(() => overlappingWords(contribCounts), [contribCounts]);
  const changeOverlap = useMemo(() => overlappingWords(changeCounts), [changeCounts]);
  const themesFellBack = contribOverlap.length === 0 || changeOverlap.length === 0;
  const contribChoices = contribOverlap.length ? contribOverlap : allAnsweredWords(contribCounts);
  const changeChoices = changeOverlap.length ? changeOverlap : allAnsweredWords(changeCounts);
  const contribPool =
    contribChoices.length > 0
      ? contribChoices
      : CONTRIBUTION_WORDS.map((w) => ({
          kind: "contribution" as const,
          wordId: w.id,
          label: w.label,
          sources: [] as string[],
          count: 0,
        }));
  const changePool =
    changeChoices.length > 0
      ? changeChoices
      : CHANGE_WORDS.map((w) => ({
          kind: "change" as const,
          wordId: w.id,
          label: w.label,
          sources: [] as string[],
          count: 0,
        }));

  let body: ReactNode = null;
  let footer: ReactNode = null;
  let footerNote: ReactNode = <SelectionChips parts={chipParts} />;
  let onBack: (() => void) | undefined = () => {
    const pid = prevStepId(state);
    if (pid) goTo(pid);
  };
  let onPause: (() => void) | undefined = pause;

  if (step.kind === "intro") {
    onBack = undefined;
    footerNote = null;
    body = (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center pb-8 text-center">
        <GoldenCircleIntro reduceMotion={reduceMotion} />
        <WhyQuestionTitle>{WHY_PROMPTS.intro_title}</WhyQuestionTitle>
        <p className="mt-3 text-[13px] text-[var(--why-muted)]">{WHY_PROMPTS.intro_note}</p>
        <p className="mt-2 text-[12px] text-[var(--why-muted)]">{WHY_PROMPTS.intro_meta}</p>
        <div className="mt-6 flex gap-6 text-[11px] tracking-wide text-[var(--why-muted)]">
          <span className="font-semibold text-[var(--why-accent)]">Why</span>
          <span className="opacity-40">How</span>
          <span className="opacity-40">What</span>
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label={WHY_PROMPTS.intro_cta}
        onClick={() => goTo("q0")}
      />
    );
  } else if (step.kind === "q0") {
    body = (
      <div className="relative flex min-h-0 flex-1 flex-col pt-2">
        <WhyQuestionTitle>{WHY_PROMPTS.q0}</WhyQuestionTitle>
        <AnimatePresence>
          {openingRevealed ? (
            <motion.div
              key="q0opts"
              className="mt-4 min-h-0 flex-1 overflow-y-auto"
              {...(reduceMotion ? {} : fade)}
            >
              <WhyOptionList
                options={Q0_OPTIONS}
                selectedIds={draftMulti}
                multi
                maxSelect={3}
                onToggle={(id) => {
                  setDraftMulti((prev) => {
                    if (prev.includes(id)) return prev.filter((x) => x !== id);
                    if (prev.length >= 3) return prev;
                    return [...prev, id];
                  });
                }}
              />
              <SelectHint count={draftMulti.length} max={3} atMax={draftMulti.length >= 3} />
            </motion.div>
          ) : (
            <p className="mt-8 text-center text-[13px] text-[var(--why-muted)]">…</p>
          )}
        </AnimatePresence>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftMulti.length}
        onClick={() => commitMulti(draftMulti, "q0", true)}
      />
    );
  } else if (step.kind === "story") {
    const primaryOpts =
      storyDef.kind === "regret" ? STORY_FORGIVE_OPTIONS : STORY_ACTION_OPTIONS;
    const secondaryOpts =
      storyDef.kind === "regret" ? STORY_WANT_OPTIONS : STORY_OUTCOME_OPTIONS;
    const primaryPrompt =
      storyDef.kind === "regret" ? "何が許せなかった？" : "何をしていた？";
    const secondaryPrompt =
      storyDef.kind === "regret" ? "本当はどうなってほしかった？" : "周りはどうなった？";

    const phaseTitle =
      storyPhase === "primary"
        ? primaryPrompt
        : storyPhase === "note"
          ? WHY_PROMPTS.story_note_label
          : storyPhase === "secondary"
            ? secondaryPrompt
            : storyPhase === "feeling"
              ? "そのとき、自分はどう感じた？"
              : "きっかけを変えて、もう一度";

    body = (
      <div className="relative flex min-h-0 flex-1 flex-col pt-2">
        <p className="text-center text-[12px] font-medium text-[var(--why-muted)]">
          物語{storyId} / 3
        </p>
        <WhyQuestionTitle>{storyDef.title}</WhyQuestionTitle>
        <p className="mt-2 text-center text-[13px] text-[var(--why-muted)]">{phaseTitle}</p>
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          {storyPhase === "primary" ? (
            <WhyOptionList
              options={primaryOpts}
              selectedIds={
                storyRecord.primaryOptionId &&
                storyRecord.primaryOptionId !== STORY_CANT_REMEMBER_ID
                  ? [storyRecord.primaryOptionId]
                  : []
              }
              onToggle={(id) => {
                if (id === STORY_CANT_REMEMBER_ID) {
                  setState((s) =>
                    patchStory(s, storyId, {
                      primaryOptionId: STORY_CANT_REMEMBER_ID,
                      secondaryOptionId: null,
                      feelingOptionId: null,
                    }),
                  );
                  setStoryPhaseOverride("retry");
                  return;
                }
                setState((s) =>
                  patchStory(s, storyId, {
                    primaryOptionId: id,
                    skipped: false,
                  }),
                );
                setStoryPhaseOverride("note");
              }}
            />
          ) : null}
          {storyPhase === "note" ? (
            <div>
              <FreeTextLine
                label={WHY_PROMPTS.story_note_label}
                value={draftText || storyRecord.note}
                onChange={(v) => {
                  setDraftText(v);
                  setState((s) => patchStory(s, storyId, { note: v }));
                }}
              />
              <div className="mt-6">
                <WhyPrimaryButton
                  label="次へ"
                  onClick={() => {
                    setState((s) =>
                      patchStory(s, storyId, { note: (draftText || storyRecord.note).trim() }),
                    );
                    setDraftText("");
                    setStoryPhaseOverride("secondary");
                  }}
                />
              </div>
            </div>
          ) : null}
          {storyPhase === "secondary" ? (
            <WhyOptionList
              options={secondaryOpts}
              selectedIds={
                storyRecord.secondaryOptionId &&
                storyRecord.secondaryOptionId !== STORY_CANT_REMEMBER_ID
                  ? [storyRecord.secondaryOptionId]
                  : []
              }
              onToggle={(id) => {
                if (id === STORY_CANT_REMEMBER_ID) {
                  setState((s) =>
                    patchStory(s, storyId, { secondaryOptionId: STORY_CANT_REMEMBER_ID }),
                  );
                  setStoryPhaseOverride("retry");
                  return;
                }
                setState((s) =>
                  patchStory(s, storyId, { secondaryOptionId: id, skipped: false }),
                );
                setStoryPhaseOverride("feeling");
              }}
            />
          ) : null}
          {storyPhase === "feeling" ? (
            <WhyOptionList
              options={STORY_FEELING_OPTIONS}
              selectedIds={storyRecord.feelingOptionId ? [storyRecord.feelingOptionId] : []}
              onToggle={(id) => {
                const nextRecord: StoryRecord = {
                  ...storyRecord,
                  feelingOptionId: id,
                  skipped: false,
                };
                advanceFromStory(nextRecord);
              }}
            />
          ) : null}
          {storyPhase === "retry" ? (
            <div>
              <p className="mb-3 text-center text-[13px] text-[var(--why-muted)]">
                どの頃の場面を思い浮かべますか？
              </p>
              <WhyOptionList
                options={STORY_RETRY_HINTS}
                selectedIds={storyRecord.retryHintId ? [storyRecord.retryHintId] : []}
                onToggle={(id) => {
                  setState((s) =>
                    patchStory(s, storyId, {
                      retryHintId: id,
                      primaryOptionId: null,
                      secondaryOptionId: null,
                      feelingOptionId: null,
                      note: "",
                      skipped: false,
                    }),
                  );
                  setStoryPhaseOverride("primary");
                }}
              />
            </div>
          ) : null}
        </div>
        {rememberedStoryCount(state) === 0 && storyId === "3" && storyPhase === "primary" ? (
          <p className="mt-2 text-center text-[12px] text-[var(--why-muted)]">
            思い出せなくても大丈夫です
          </p>
        ) : null}
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        {storyPhase === "primary" || storyPhase === "retry" ? (
          <button
            type="button"
            onClick={skipStory}
            className="min-h-12 w-full text-[13px] font-medium text-[var(--why-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)]"
          >
            {WHY_PROMPTS.story_later}
          </button>
        ) : null}
      </div>
    );
  } else if (step.kind === "d_money") {
    body = (
      <div className="relative flex min-h-0 flex-1 flex-col pt-2">
        <WhyQuestionTitle>{WHY_PROMPTS.d_money}</WhyQuestionTitle>
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          <WhyOptionList
            options={D_MONEY_OPTIONS}
            selectedIds={draftMulti}
            multi
            maxSelect={2}
            onToggle={(id) => {
              setDraftMulti((prev) => {
                if (prev.includes(id)) return prev.filter((x) => x !== id);
                if (prev.length >= 2) return prev;
                return [...prev, id];
              });
            }}
          />
          <SelectHint count={draftMulti.length} max={2} atMax={draftMulti.length >= 2} />
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftMulti.length}
        onClick={() => commitMulti(draftMulti, "d_money", true)}
      />
    );
  } else if (step.kind === "d_praise") {
    body = (
      <div className="relative flex min-h-0 flex-1 flex-col pt-2">
        <WhyQuestionTitle>{WHY_PROMPTS.d_praise}</WhyQuestionTitle>
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          <WhyOptionList
            options={D_PRAISE_OPTIONS}
            selectedIds={draftMulti}
            onToggle={(id) => onSingleAuto(id, "d_praise")}
          />
        </div>
      </div>
    );
    footer = null;
  } else if (step.kind === "themes") {
    body = (
      <div className="relative flex min-h-0 flex-1 flex-col pt-2">
        <WhyQuestionTitle>{WHY_PROMPTS.themes_title}</WhyQuestionTitle>
        <p className="mt-2 text-center text-[13px] text-[var(--why-muted)]">
          {themesFellBack ? WHY_PROMPTS.themes_note_none : WHY_PROMPTS.themes_note_overlap}
        </p>
        <div className="mt-6 min-h-0 flex-1 overflow-y-auto">
          <p className="mb-2 text-[12px] font-medium text-[var(--why-muted)]">貢献の言葉</p>
          <div className="mb-6 flex flex-wrap justify-center gap-2">
            {contribPool.map((w) => {
              const selected = draftThemeContrib === w.wordId;
              const glow = !themesFellBack && w.count >= 2;
              return (
                <motion.button
                  key={w.wordId}
                  type="button"
                  onClick={() => setDraftThemeContrib(w.wordId)}
                  className={`min-h-12 rounded-full border px-4 text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)] ${
                    selected
                      ? "border-[var(--why-accent)] bg-[var(--why-accent)] text-white"
                      : "border-[var(--why-line)] text-[var(--why-text)]"
                  }`}
                  initial={
                    reduceMotion || !glow
                      ? false
                      : { opacity: 0.35, y: 8, scale: 0.96 }
                  }
                  animate={
                    reduceMotion || !glow
                      ? undefined
                      : { opacity: 1, y: 0, scale: 1 }
                  }
                  transition={{ duration: 0.55 }}
                >
                  {w.label}
                </motion.button>
              );
            })}
          </div>
          <p className="mb-2 text-[12px] font-medium text-[var(--why-muted)]">変化の言葉</p>
          <div className="flex flex-wrap justify-center gap-2">
            {changePool.map((w) => {
              const selected = draftThemeChange === w.wordId;
              const glow = !themesFellBack && w.count >= 2;
              return (
                <motion.button
                  key={w.wordId}
                  type="button"
                  onClick={() => setDraftThemeChange(w.wordId)}
                  className={`min-h-12 rounded-full border px-4 text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)] ${
                    selected
                      ? "border-[var(--why-accent)] bg-[var(--why-accent)] text-white"
                      : "border-[var(--why-line)] text-[var(--why-text)]"
                  }`}
                  initial={
                    reduceMotion || !glow
                      ? false
                      : { opacity: 0.35, y: 8, scale: 0.96 }
                  }
                  animate={
                    reduceMotion || !glow
                      ? undefined
                      : { opacity: 1, y: 0, scale: 1 }
                  }
                  transition={{ duration: 0.65, delay: 0.05 }}
                >
                  {w.label}
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftThemeContrib || !draftThemeChange}
        onClick={() => {
          setState((s) => {
            const next = {
              ...s,
              theme: {
                contributionWordId: draftThemeContrib,
                changeWordId: draftThemeChange,
                fellBack: themesFellBack,
              },
            };
            const nid = nextStepId({ ...next, currentStepId: "themes" });
            return nid ? { ...next, currentStepId: nid } : next;
          });
        }}
      />
    );
  } else if (step.kind === "axis") {
    body = (
      <div className="relative flex min-h-0 flex-1 flex-col pt-2 md:pr-[260px]">
        {showBurst ? <AxisConfirmBurst reduceMotion={reduceMotion} /> : null}
        <WhyQuestionTitle>{WHY_PROMPTS.axis_title}</WhyQuestionTitle>
        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="sr-only">貢献</span>
            <input
              value={draftContribution}
              onChange={(e) => setDraftContribution(e.target.value.slice(0, 80))}
              className="min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 font-[family-name:var(--font-noto-serif-jp),serif] text-[18px] text-[var(--why-text)] outline-none focus:border-[var(--why-accent)]"
            />
          </label>
          <p className="text-center text-[14px] text-[var(--why-muted)]">
            {WHY_PROMPTS.axis_form_mid}
          </p>
          <label className="block">
            <span className="sr-only">変化</span>
            <input
              value={draftImpact}
              onChange={(e) => setDraftImpact(e.target.value.slice(0, 80))}
              className="min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 font-[family-name:var(--font-noto-serif-jp),serif] text-[18px] text-[var(--why-text)] outline-none focus:border-[var(--why-accent)]"
            />
          </label>
          <p className="text-center text-[14px] text-[var(--why-muted)]">
            {WHY_PROMPTS.axis_form_end}
          </p>
        </div>
        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="text-[12px] font-medium text-[var(--why-muted)]">
              {WHY_PROMPTS.axis_who}（任意）
            </span>
            <input
              value={draftWho}
              onChange={(e) => setDraftWho(e.target.value.slice(0, 120))}
              className="mt-1 min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 text-[15px] text-[var(--why-text)] outline-none focus:border-[var(--why-accent)]"
            />
          </label>
          <label className="block">
            <span className="text-[12px] font-medium text-[var(--why-muted)]">
              {WHY_PROMPTS.axis_avoid}（任意）
            </span>
            <input
              value={draftAvoid}
              onChange={(e) => setDraftAvoid(e.target.value.slice(0, 120))}
              className="mt-1 min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 text-[15px] text-[var(--why-text)] outline-none focus:border-[var(--why-accent)]"
            />
          </label>
        </div>
        <p className="mt-6 text-center text-[13px] text-[var(--why-muted)]">
          {WHY_PROMPTS.axis_confirm}
        </p>
        <div className="mt-3">
          <WhyOptionList
            options={AXIS_CONFIRM_OPTIONS}
            selectedIds={axisConfirm}
            onToggle={(id) => setAxisConfirm([id])}
          />
        </div>
        <WhyHistorySheet state={state} trigger="inline" />
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label={WHY_PROMPTS.axis_save}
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
          setShowBurst(true);
          window.setTimeout(() => setShowBurst(false), 800);
          setState((s) => {
            let next = ensureStatement(s);
            next = patchStatementField(next, "contribution", draftContribution.trim(), false);
            next = patchStatementField(next, "impact", draftImpact.trim(), false);
            next = patchStatementField(next, "who", draftWho.trim(), false);
            next = patchStatementField(next, "avoid", draftAvoid.trim(), false);
            return confirmStatement(next, reviewBaseline);
          });
        }}
      />
    );
  } else if (step.kind === "done") {
    onPause = undefined;
    const line = confirmedAxisText(state);
    body = (
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center pt-2 text-center md:pr-[260px]">
        <p className="text-[12px] font-medium text-[var(--why-muted)]">{WHY_PROMPTS.done_title}</p>
        <p className="mt-4 font-[family-name:var(--font-noto-serif-jp),serif] text-[22px] leading-relaxed text-[var(--why-text)]">
          {line}
        </p>
        {state.statement?.who ? (
          <p className="mt-4 text-[13px] text-[var(--why-muted)]">誰のために: {state.statement.who}</p>
        ) : null}
        {state.statement?.avoid ? (
          <p className="mt-1 text-[13px] text-[var(--why-muted)]">やらないこと: {state.statement.avoid}</p>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(line);
            }}
            className="min-h-12 rounded-full border border-[var(--why-line)] px-4 text-[13px] font-medium text-[var(--why-text)]"
          >
            テキストをコピー
          </button>
          <button
            type="button"
            onClick={() => goTo("axis")}
            className="min-h-12 rounded-full border border-[var(--why-line)] px-4 text-[13px] font-medium text-[var(--why-muted)]"
          >
            編集する
          </button>
        </div>
        <WhyHistorySheet state={state} trigger="inline" />
      </div>
    );
    footer = onContinueToShape ? (
      <WhyPrimaryButton label={WHY_PROMPTS.done_cta} onClick={() => onContinueToShape(state)} />
    ) : (
      <WhyPrimaryButton label="閉じる" onClick={onExit} />
    );
  } else if (step.kind === "reread") {
    body = (
      <div className="relative flex min-h-0 flex-1 flex-col pt-2">
        <WhyQuestionTitle>今も、本当にそう感じますか？</WhyQuestionTitle>
        <p className="mt-4 text-center font-[family-name:var(--font-noto-serif-jp),serif] text-[18px] leading-relaxed">
          {confirmedAxisText(state)}
        </p>
        <div className="mt-6">
          <WhyOptionList
            options={REREAD_OPTIONS}
            selectedIds={draftMulti}
            onToggle={(id) => {
              setDraftMulti([id]);
              setState((s) => {
                if (!s.statement) return s;
                if (id === "rewrite") {
                  return {
                    ...s,
                    statement: { ...s.statement, rereadResponse: "rewrite" },
                    currentStepId: "axis",
                    phase: "in_progress",
                  };
                }
                return {
                  ...s,
                  statement: {
                    ...s.statement,
                    rereadResponse: id === "yes" ? "yes" : "somewhat",
                  },
                  currentStepId: "done",
                };
              });
            }}
          />
        </div>
      </div>
    );
    footer = null;
    onPause = undefined;
  } else if (step.kind === "paused") {
    onBack = undefined;
    onPause = undefined;
    footerNote = null;
    body = (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
        <WhyQuestionTitle>{WHY_PROMPTS.paused_title}</WhyQuestionTitle>
        <p className="mt-3 text-[13px] text-[var(--why-muted)]">{WHY_PROMPTS.paused_note}</p>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <WhyPrimaryButton label="続きから再開" onClick={resume} />
        <button
          type="button"
          onClick={onExit}
          className="min-h-12 text-[13px] font-medium text-[var(--why-muted)]"
        >
          閉じる
        </button>
      </div>
    );
  } else {
    body = <p className="pt-8 text-center text-[13px] text-[var(--why-muted)]">…</p>;
  }

  // silence unused helper in tree-shake edge cases
  void formatAxisLine;
  void draftStepId;
  void (null as WhyOption | null);

  return (
    <WhyShell
      progress={progressRatio(state)}
      onBack={onBack}
      onPause={step.kind === "done" || step.kind === "paused" || step.kind === "reread" ? undefined : onPause}
      footer={footer}
      footerNote={footerNote}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={step.id + (step.kind === "story" ? `:${storyPhase}` : "")}
          className="flex min-h-0 flex-1 flex-col"
          {...(reduceMotion ? {} : fade)}
        >
          {body}
        </motion.div>
      </AnimatePresence>
    </WhyShell>
  );
}
