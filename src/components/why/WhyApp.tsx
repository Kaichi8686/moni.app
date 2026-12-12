"use client";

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
import { WHY_FACT } from "@/lib/why/facts";
import {
  beneficiariesLabel,
  selectedWordsRows,
  selectionChipParts,
} from "@/lib/why/labels";
import {
  Q0_OPTIONS,
  Q1_OPTIONS,
  Q2_PLACE_OPTIONS,
  Q2_ROLE_OPTIONS,
  Q3_OPTIONS,
  Q4_OPTIONS,
  Q5_OPTIONS,
  Q6_OPTIONS,
  Q7_FIELD_OPTIONS,
  Q7_REASON_OPTIONS,
  Q8_OPTIONS,
  REREAD_OPTIONS,
  WHY_PROMPTS,
} from "@/lib/why/questions";
import {
  confirmStatement,
  emptyWhyState,
  ensureStatement,
  loadBestWhyState,
  patchStatementField,
  saveWhyState,
  statementFieldsOf,
  upsertAnswer,
} from "@/lib/why/storage";
import {
  findResumeStepId,
  nextStepId,
  prevStepId,
  progressRatio,
  shouldOfferReread,
  stepById,
  type WhyStep,
} from "@/lib/why/steps";
import {
  WHY_WRITE_FIELDS,
  type WhyOption,
  type WhyPersistedState,
  type WhyStatementField,
  type WhyStatementFields,
} from "@/lib/why/types";
import { supabase, supabaseEnabled } from "@/lib/supabase";

type Props = {
  onExit: () => void;
  /** Why確定後に「かたちを考える」へ進む（確定済み state を渡す） */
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

function draftsForStep(
  step: WhyStep,
  state: WhyPersistedState,
): { multi: string[]; text: string; place: string[]; role: string[] } {
  if (step.kind === "q0") {
    return {
      multi: state.beneficiaries.optionIds,
      text: state.beneficiaries.otherText,
      place: [],
      role: [],
    };
  }
  if (step.kind === "q2") {
    return {
      multi: [],
      text: "",
      place: state.answers.q2_place?.selectedOptionIds ?? [],
      role: state.answers.q2_role?.selectedOptionIds ?? [],
    };
  }
  if (step.kind === "write" && step.refId) {
    return {
      multi: [],
      text: state.statement?.[step.refId as WhyStatementField] ?? "",
      place: [],
      role: [],
    };
  }
  const map: Record<string, string> = {
    q1: "q1",
    q3: "q3",
    q4: "q4",
    q5: "q5",
    q6: "q6",
    q7_fact: "q7_field",
    q7_reason: "q7_reason",
    q8: "q8",
    reread: "reread",
  };
  const qid = map[step.kind];
  if (qid && step.kind !== "reread") {
    const ans = state.answers[qid];
    return {
      multi: ans?.selectedOptionIds ?? [],
      text: ans?.freeText ?? "",
      place: [],
      role: [],
    };
  }
  if (step.kind === "reread") {
    const r = state.statement?.rereadResponse;
    return {
      multi: r ? [r === "rewrite" ? "rewrite" : r] : [],
      text: "",
      place: [],
      role: [],
    };
  }
  return { multi: [], text: "", place: [], role: [] };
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
  const compact =
    full.length > 42 && !expanded ? `${full.slice(0, 40)}…` : full;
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

export function WhyApp({ onExit, onContinueToShape }: Props) {
  const reduceMotion = useReducedMotion();
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [state, setState] = useState<WhyPersistedState>(initialWhyState);
  const [openingRevealed, setOpeningRevealed] = useState(false);
  const [draftStepId, setDraftStepId] = useState<string | null>(null);
  const [draftMulti, setDraftMulti] = useState<string[]>([]);
  const [draftText, setDraftText] = useState("");
  const [draftPlace, setDraftPlace] = useState<string[]>([]);
  const [draftRole, setDraftRole] = useState<string[]>([]);
  const [consistencyPairs, setConsistencyPairs] = useState<Array<[string, string]> | null>(null);
  const [reviewBaseline, setReviewBaseline] = useState<WhyStatementFields | null>(null);
  const autoAdvanceRef = useRef<number | null>(null);

  useEffect(() => {
    if (!supabaseEnabled || !supabase) return;
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const uid = data.session?.user?.id ?? null;
      setOwnerId(uid);
      if (!uid) return;
      const loaded = loadBestWhyState(uid);
      setState((current) => {
        // 画面上ですでに確定・進行中なら、空の uid ストレージで上書きしない
        if (current.statement?.confirmedAt) return current;
        if (current.beneficiaries.optionIds.length || Object.keys(current.answers).length) {
          if (!loaded.statement?.confirmedAt && !loaded.beneficiaries.optionIds.length) {
            return current;
          }
        }
        let next = loaded;
        if (loaded.phase === "paused") {
          next = { ...loaded, currentStepId: "paused" };
        } else if (shouldOfferReread(loaded)) {
          next = { ...loaded, currentStepId: "reread" };
        }
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    saveWhyState(state, ownerId);
    // guest にもミラーして、入口側の読み込みずれを防ぐ
    if (ownerId) saveWhyState(state, null);
  }, [state, ownerId]);

  useEffect(() => {
    return () => {
      if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current);
    };
  }, []);

  const step = stepById(state.currentStepId) ?? stepById("intro")!;
  const progress = progressRatio(state);
  const chipParts = useMemo(() => selectionChipParts(state), [state]);
  const peopleLabel = useMemo(() => beneficiariesLabel(state), [state]);
  const wordsRows = useMemo(() => selectedWordsRows(state), [state]);
  const reselectingAfterQ8 =
    step.kind === "q0" && state.answers.q8?.selectedOptionIds.includes("changed");

  if (draftStepId !== step.id) {
    const d = draftsForStep(step, state);
    setDraftStepId(step.id);
    setDraftMulti(d.multi);
    setDraftText(d.text);
    setDraftPlace(d.place);
    setDraftRole(d.role);
    setConsistencyPairs(null);
    setReviewBaseline(
      step.kind === "review" && state.statement?.confirmedAt
        ? statementFieldsOf(state)
        : null,
    );
    if (step.kind === "q0") setOpeningRevealed(false);
  }

  const transition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const };

  const go = useCallback((stepId: string) => {
    setState((s) => ({ ...s, currentStepId: stepId, phase: s.phase === "paused" ? "in_progress" : s.phase }));
  }, []);

  const commit = useCallback((updater: (s: WhyPersistedState) => WhyPersistedState) => {
    setState((s) => {
      const patched = updater(s);
      const nid = nextStepId(patched);
      if (!nid) return patched;
      return { ...patched, currentStepId: nid };
    });
  }, []);

  const commitTo = useCallback(
    (stepId: string, updater: (s: WhyPersistedState) => WhyPersistedState) => {
      setState((s) => ({ ...updater(s), currentStepId: stepId, phase: "in_progress" }));
    },
    [],
  );

  const goBack = useCallback(() => {
    if (step.kind === "intro" || step.kind === "paused") {
      onExit();
      return;
    }
    const pid = prevStepId(state);
    if (pid) go(pid);
    else onExit();
  }, [go, onExit, state, step.kind]);

  const pauseSession = useCallback(() => {
    setState((s) => ({
      ...s,
      resumeStepId: s.currentStepId === "paused" ? s.resumeStepId : s.currentStepId,
      currentStepId: "paused",
      phase: "paused",
    }));
  }, []);

  const resumeSession = useCallback(() => {
    setState((s) => {
      const id = findResumeStepId(s);
      return { ...s, currentStepId: id, phase: "in_progress", resumeStepId: null };
    });
  }, []);

  const hasOpeningAnswers =
    state.beneficiaries.optionIds.length > 0 || Boolean(state.beneficiaries.otherText.trim());
  const showOpeningChoices =
    step.kind !== "q0" ||
    Boolean(reduceMotion) ||
    openingRevealed ||
    hasOpeningAnswers ||
    reselectingAfterQ8;

  useEffect(() => {
    if (step.kind !== "q0" || showOpeningChoices) return;
    const t = window.setTimeout(() => setOpeningRevealed(true), 2200);
    return () => window.clearTimeout(t);
  }, [step.kind, showOpeningChoices, state.sessionId]);

  const toggleMulti = (id: string, max?: number) => {
    setDraftMulti((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (typeof max === "number" && prev.length >= max) return prev;
      return [...prev, id];
    });
  };

  const scheduleAuto = useCallback(
    (fn: () => void) => {
      if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current);
      const delay = reduceMotion ? 0 : 350;
      autoAdvanceRef.current = window.setTimeout(fn, delay);
    },
    [reduceMotion],
  );

  const hideChrome =
    (step.kind === "q0" && !showOpeningChoices) ||
    step.kind === "intro" ||
    step.kind === "paused";

  const canPause =
    !hideChrome &&
    step.kind !== "done" &&
    step.kind !== "reread" &&
    step.kind !== "review" &&
    step.kind !== "words";

  let body: ReactNode = null;
  let footer: ReactNode = null;
  let footerNote: ReactNode = null;
  const showChips =
    chipParts.length > 0 &&
    step.kind !== "intro" &&
    step.kind !== "paused" &&
    step.kind !== "words" &&
    step.kind !== "done" &&
    step.kind !== "reread";

  if (showChips) {
    footerNote = <SelectionChips parts={chipParts} />;
  }

  const renderMultiQuestion = (
    prompt: string,
    options: WhyOption[],
    questionId: string,
    opts: { max: number; freeText?: boolean },
  ) => {
    const atMax = draftMulti.length >= opts.max;
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
        <WhyQuestionTitle>{prompt}</WhyQuestionTitle>
        <div className="mt-8">
          <WhyOptionList
            options={options}
            selectedIds={draftMulti}
            multi
            maxSelect={opts.max}
            onToggle={(id) => toggleMulti(id, opts.max)}
          />
        </div>
        <SelectHint count={draftMulti.length} max={opts.max} atMax={atMax} />
        {opts.freeText ? <FreeTextLine value={draftText} onChange={setDraftText} /> : null}
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftMulti.length}
        onClick={() => {
          const ids = draftMulti;
          const text = draftText;
          commit((s) => upsertAnswer(s, questionId, ids, opts.freeText ? text : undefined));
        }}
      />
    );
  };

  if (step.kind === "intro") {
    body = (
      <div className="flex flex-1 flex-col justify-center pb-8 pt-[max(2rem,env(safe-area-inset-top))]">
        <WhyQuestionTitle>{WHY_PROMPTS.intro_title}</WhyQuestionTitle>
        <p className="mt-6 text-center text-[14px] text-[var(--why-muted)]">{WHY_PROMPTS.intro_meta}</p>
        <p className="mt-2 text-center text-[13px] leading-relaxed text-[var(--why-muted)]">
          {WHY_PROMPTS.intro_note}
        </p>
      </div>
    );
    footer = <WhyPrimaryButton label="始める" onClick={() => go("q0")} />;
  } else if (step.kind === "paused") {
    body = (
      <div className="flex flex-1 flex-col justify-center pb-8 pt-[max(2rem,env(safe-area-inset-top))]">
        <WhyQuestionTitle>{WHY_PROMPTS.paused_title}</WhyQuestionTitle>
        <p className="mt-4 text-center text-[14px] leading-relaxed text-[var(--why-muted)]">
          {WHY_PROMPTS.paused_note}
        </p>
      </div>
    );
    footer = (
      <div className="flex flex-col gap-2">
        <WhyPrimaryButton label="続きから始める" onClick={resumeSession} />
        <button
          type="button"
          onClick={onExit}
          className="min-h-12 text-[14px] font-medium text-[var(--why-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)]"
        >
          閉じる
        </button>
      </div>
    );
  } else if (step.kind === "q0") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div
          className={`flex flex-col ${
            showOpeningChoices
              ? "pt-4 pb-2"
              : "flex-1 justify-center pt-[max(2rem,env(safe-area-inset-top))]"
          }`}
        >
          <motion.div
            key="opening-q"
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 1.6, ease: "easeOut" }}
          >
            <WhyQuestionTitle>{WHY_PROMPTS.q0}</WhyQuestionTitle>
          </motion.div>

          {showOpeningChoices ? (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={reduceMotion ? { duration: 0 } : { duration: 0.8, ease: "easeOut" }}
              className="mt-8"
            >
              <WhyOptionList
                options={Q0_OPTIONS}
                selectedIds={draftMulti}
                multi
                maxSelect={3}
                onToggle={(id) => toggleMulti(id, 3)}
              />
              <SelectHint
                count={draftMulti.length}
                max={3}
                atMax={draftMulti.length >= 3}
              />
            </motion.div>
          ) : null}
        </div>
      </div>
    );
    if (showOpeningChoices) {
      footer = (
        <WhyPrimaryButton
          label="次へ"
          disabled={!draftMulti.length}
          onClick={() => {
            const optionIds = draftMulti;
            const otherText = draftText.trim();
            if (reselectingAfterQ8) {
              commitTo("words", (s) => ({
                ...s,
                beneficiaries: { optionIds, otherText },
              }));
            } else {
              commit((s) => ({
                ...s,
                beneficiaries: { optionIds, otherText },
              }));
            }
          }}
        />
      );
    }
  } else if (step.kind === "q1") {
    renderMultiQuestion(WHY_PROMPTS.q1, Q1_OPTIONS, "q1", { max: 2 });
  } else if (step.kind === "q2") {
    const placeDone = draftPlace.length > 0;
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
        <WhyQuestionTitle>{WHY_PROMPTS.q2}</WhyQuestionTitle>
        <p className="mt-5 text-center text-[13px] font-medium text-[var(--why-muted)]">
          {WHY_PROMPTS.q2_place}
        </p>
        <div className="mt-3">
          <WhyOptionList
            variant="grid"
            options={Q2_PLACE_OPTIONS}
            selectedIds={draftPlace}
            onToggle={(id) => {
              setDraftPlace([id]);
              setDraftRole([]);
            }}
          />
        </div>
        {placeDone ? (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={transition}
            className="mt-8"
          >
            <p className="text-center text-[13px] font-medium text-[var(--why-muted)]">
              {WHY_PROMPTS.q2_role}
            </p>
            <div className="mt-3">
              <WhyOptionList
                variant="grid"
                options={Q2_ROLE_OPTIONS}
                selectedIds={draftRole}
                onToggle={(id) => {
                  setDraftRole([id]);
                  const place = draftPlace;
                  scheduleAuto(() => {
                    commit((s) =>
                      upsertAnswer(upsertAnswer(s, "q2_place", place), "q2_role", [id]),
                    );
                  });
                }}
              />
            </div>
          </motion.div>
        ) : null}
      </div>
    );
  } else if (step.kind === "q3") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
        <WhyQuestionTitle>{WHY_PROMPTS.q3}</WhyQuestionTitle>
        <div className="mt-8">
          <WhyOptionList
            options={Q3_OPTIONS}
            selectedIds={draftMulti}
            onToggle={(id) => {
              setDraftMulti([id]);
              scheduleAuto(() => {
                commit((s) => upsertAnswer(s, "q3", [id]));
              });
            }}
          />
        </div>
      </div>
    );
  } else if (step.kind === "q4") {
    renderMultiQuestion(WHY_PROMPTS.q4, Q4_OPTIONS, "q4", { max: 3, freeText: true });
  } else if (step.kind === "q5") {
    renderMultiQuestion(WHY_PROMPTS.q5, Q5_OPTIONS, "q5", { max: 3, freeText: true });
  } else if (step.kind === "q6") {
    renderMultiQuestion(WHY_PROMPTS.q6, Q6_OPTIONS, "q6", { max: 3 });
  } else if (step.kind === "q7_fact") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-2 pb-2">
        <p className="font-[family-name:var(--font-noto-serif-jp),serif] text-[1.15rem] leading-[1.55] text-[var(--why-text)] sm:text-[1.3rem]">
          {WHY_FACT.text}
        </p>
        <p className="mt-3 text-[12px] leading-relaxed text-[var(--why-muted)]">
          出典: {WHY_FACT.source}
          {WHY_FACT.retrievedAt ? ` · 取得 ${WHY_FACT.retrievedAt}` : ""}
          {WHY_FACT.valueTodo || WHY_FACT.dummy ? " · 数値は確認中" : ""}
        </p>
        <div className="mt-8">
          <WhyQuestionTitle>{WHY_PROMPTS.q7_field}</WhyQuestionTitle>
          <div className="mt-5">
            <WhyOptionList
              options={Q7_FIELD_OPTIONS}
              selectedIds={draftMulti}
              onToggle={(id) => {
                setDraftMulti([id]);
                scheduleAuto(() => {
                  commit((s) => upsertAnswer(s, "q7_field", [id]));
                });
              }}
            />
          </div>
        </div>
      </div>
    );
  } else if (step.kind === "q7_reason") {
    renderMultiQuestion(WHY_PROMPTS.q7_reason, Q7_REASON_OPTIONS, "q7_reason", {
      max: 2,
      freeText: true,
    });
  } else if (step.kind === "q8") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
        <WhyQuestionTitle>
          {WHY_PROMPTS.q8_prefix}
          {peopleLabel}
          {WHY_PROMPTS.q8_suffix}
        </WhyQuestionTitle>
        <div className="mt-8">
          <WhyOptionList
            options={Q8_OPTIONS}
            selectedIds={draftMulti}
            onToggle={(id) => {
              setDraftMulti([id]);
              scheduleAuto(() => {
                if (id === "changed") {
                  commitTo("q0", (s) => upsertAnswer(s, "q8", [id]));
                } else {
                  commit((s) => upsertAnswer(s, "q8", [id]));
                }
              });
            }}
          />
        </div>
      </div>
    );
  } else if (step.kind === "words") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
        <WhyQuestionTitle>{WHY_PROMPTS.words_title}</WhyQuestionTitle>
        <ul className="mt-8 space-y-5">
          {wordsRows.map((row) => (
            <li key={row.label} className="border-t border-[var(--why-line)] pt-4">
              <p className="text-[12px] font-medium text-[var(--why-muted)]">{row.label}</p>
              <p className="mt-1.5 font-[family-name:var(--font-noto-serif-jp),serif] text-[19px] font-medium leading-snug text-[var(--why-text)]">
                {row.text}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-8 text-[13px] leading-relaxed text-[var(--why-muted)]">
          {WHY_PROMPTS.words_note}
        </p>
      </div>
    );
    footer = <WhyPrimaryButton label="Whyを書く" onClick={() => go("write:who")} />;
  } else if (step.kind === "write" && step.refId) {
    const field = WHY_WRITE_FIELDS.find((f) => f.id === step.refId)!;
    body = (
      <div className="relative flex min-h-0 flex-1 flex-col pt-2 md:pr-[260px]">
        <p className="text-[12px] font-medium text-[var(--why-muted)]">{field.title}</p>
        <WhyQuestionTitle>{field.prompt}</WhyQuestionTitle>
        <WhyHistorySheet state={state} prioritizeField={field.id} trigger="inline" />
        <label className="mt-4 flex min-h-0 flex-1 flex-col">
          <span className="sr-only">{field.title}を書く</span>
          <textarea
            value={draftText}
            onChange={(e) => setDraftText(e.target.value.slice(0, 500))}
            rows={8}
            enterKeyHint="done"
            className="relative z-20 min-h-[12rem] w-full flex-1 resize-none rounded-xl border border-[var(--why-line)] bg-[var(--why-surface)] px-4 py-3 text-[16px] leading-relaxed text-[var(--why-text)] outline-none focus:border-[var(--why-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)]"
            aria-label={field.prompt}
          />
        </label>
        {!draftText.trim() ? (
          <p className="mt-2 text-[12px] text-[var(--why-muted)]">
            上の欄に、自分の言葉で書いてから次へ進みます
          </p>
        ) : null}
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftText.trim()}
        onClick={() => {
          const text = draftText.trim();
          commit((s) =>
            patchStatementField(s, field.id, text, Boolean(s.statement?.confirmedAt)),
          );
        }}
      />
    );
  } else if (step.kind === "review") {
    const st = ensureStatement(state).statement!;
    body = (
      <div className="flex flex-1 flex-col overflow-hidden pt-2">
        <WhyQuestionTitle>あなたのWhy</WhyQuestionTitle>
        <p className="mt-2 text-center text-[13px] text-[var(--why-muted)]">書き直してから確定できます。</p>
        <ul className="mt-6 min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
          {WHY_WRITE_FIELDS.map((f) => (
            <li key={f.id} className="border-t border-[var(--why-line)] pt-3">
              <label className="block">
                <span className="text-[12px] font-medium text-[var(--why-muted)]">{f.title}</span>
                <textarea
                  value={st[f.id]}
                  onChange={(e) =>
                    setState((s) =>
                      patchStatementField(s, f.id, e.target.value.slice(0, 500), false),
                    )
                  }
                  rows={3}
                  className="mt-1.5 min-h-12 w-full resize-none border-0 bg-transparent text-[15px] leading-relaxed text-[var(--why-text)] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--why-accent)]"
                />
              </label>
            </li>
          ))}
        </ul>
        {consistencyPairs?.length ? (
          <div className="shrink-0 space-y-2 border-t border-[var(--why-line)] py-3">
            {consistencyPairs.map(([a, b]) => (
              <p key={`${a}-${b}`} className="text-[13px] text-[var(--why-muted)]">
                「{WHY_WRITE_FIELDS.find((f) => f.id === a)?.title}」と「
                {WHY_WRITE_FIELDS.find((f) => f.id === b)?.title}」、つながっていますか？
              </p>
            ))}
          </div>
        ) : null}
      </div>
    );
    footer = (
      <div className="flex w-full flex-col gap-2">
        <WhyPrimaryButton
          label="確定する"
          onClick={() => {
            if (!consistencyPairs) {
              setConsistencyPairs([
                ["who", "change"],
                ["reason", "success"],
              ]);
              return;
            }
            setState((s) => confirmStatement(s, reviewBaseline));
          }}
        />
        {consistencyPairs ? (
          <button
            type="button"
            className="min-h-12 text-[14px] font-medium text-[var(--why-muted)]"
            onClick={() => setState((s) => confirmStatement(s, reviewBaseline))}
          >
            このまま確定する
          </button>
        ) : null}
      </div>
    );
  } else if (step.kind === "done") {
    const st = state.statement;
    body = (
      <div className="flex flex-1 flex-col justify-center overflow-y-auto">
        <WhyQuestionTitle>Whyを残しました</WhyQuestionTitle>
        <p className="mt-3 text-center text-[14px] leading-relaxed text-[var(--why-muted)]">
          いつでも書き直せます。3日後に、もう一度読み返す案内を出します。
        </p>
        {st ? (
          <ul className="mt-8 space-y-3 border-t border-[var(--why-line)] pt-5">
            {WHY_WRITE_FIELDS.map((f) => (
              <li key={f.id}>
                <p className="text-[11px] text-[var(--why-muted)]">{f.title}</p>
                <p className="mt-0.5 text-[15px] leading-relaxed text-[var(--why-text)]">{st[f.id]}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
    footer = (
      <div className="flex w-full flex-col gap-2">
        {onContinueToShape ? (
          <WhyPrimaryButton
            label="かたちを考える"
            onClick={() => onContinueToShape(state)}
          />
        ) : null}
        <WhyPrimaryButton label="編集する" onClick={() => go("review")} />
        <button
          type="button"
          onClick={() => {
            // 確認用: 指示があるまで何度でも最初からやり直せる
            setState(emptyWhyState());
            setOpeningRevealed(false);
            setDraftStepId(null);
          }}
          className="min-h-12 text-[14px] font-medium text-[var(--why-muted)]"
        >
          Whyを最初からやり直す
        </button>
        <button
          type="button"
          onClick={onExit}
          className="min-h-12 text-[14px] font-medium text-[var(--why-muted)]"
        >
          閉じる
        </button>
      </div>
    );
  } else if (step.kind === "reread") {
    body = (
      <div className="flex flex-1 flex-col justify-center overflow-y-auto">
        <WhyQuestionTitle>今も本当ですか？</WhyQuestionTitle>
        {state.statement ? (
          <ul className="mt-8 space-y-3 border-t border-[var(--why-line)] pt-5">
            {WHY_WRITE_FIELDS.map((f) => (
              <li key={f.id}>
                <p className="text-[11px] text-[var(--why-muted)]">{f.title}</p>
                <p className="mt-0.5 text-[15px] text-[var(--why-text)]">{state.statement?.[f.id]}</p>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-8">
          <WhyOptionList
            options={REREAD_OPTIONS}
            selectedIds={draftMulti}
            onToggle={(id) => setDraftMulti([id])}
          />
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftMulti.length}
        onClick={() => {
          const choice = draftMulti[0] as "yes" | "somewhat" | "rewrite";
          setState((s) => ({
            ...s,
            statement: s.statement
              ? {
                  ...s.statement,
                  rereadResponse: choice === "rewrite" ? "rewrite" : choice,
                }
              : s.statement,
            currentStepId: choice === "rewrite" ? "review" : "done",
          }));
        }}
      />
    );
  }

  // intro / paused / words / done などではチップを出さない
  if (
    step.kind === "intro" ||
    step.kind === "paused" ||
    step.kind === "words" ||
    step.kind === "done" ||
    step.kind === "reread" ||
    step.kind === "review"
  ) {
    footerNote = null;
  }

  return (
    <WhyShell
      progress={progress}
      hideChrome={hideChrome}
      onBack={hideChrome ? undefined : goBack}
      onPause={canPause ? pauseSession : undefined}
      footer={footer}
      footerNote={footerNote}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={step.id + (step.kind === "q0" ? String(showOpeningChoices) : "")}
          className="flex min-h-0 flex-1 flex-col"
          initial={reduceMotion ? false : fade.initial}
          animate={fade.animate}
          exit={reduceMotion ? undefined : fade.exit}
          transition={transition}
        >
          {body}
        </motion.div>
      </AnimatePresence>
    </WhyShell>
  );
}
