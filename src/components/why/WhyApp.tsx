"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { WhyHistorySheet } from "@/components/why/WhyHistorySheet";
import { WhyOptionList } from "@/components/why/WhyOptionList";
import { WhyPrimaryButton, WhyQuestionTitle, WhyShell } from "@/components/why/WhyShell";
import { WHY_FACT } from "@/lib/why/facts";
import { beneficiariesLabel } from "@/lib/why/labels";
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
  loadWhyState,
  patchStatementField,
  saveWhyState,
  statementFieldsOf,
  upsertAnswer,
} from "@/lib/why/storage";
import {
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
};

const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};

function initialWhyState(): WhyPersistedState {
  if (typeof window === "undefined") return emptyWhyState();
  const loaded = loadWhyState(null);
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
      <span className="text-[12px] font-medium text-zinc-400">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.slice(0, 120))}
        className="mt-1.5 w-full border-0 border-b border-zinc-200 bg-transparent py-2 text-[15px] text-zinc-800 outline-none focus:border-zinc-400"
      />
    </label>
  );
}

export function WhyApp({ onExit }: Props) {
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
  const [q8Reselect, setQ8Reselect] = useState(false);

  useEffect(() => {
    if (!supabaseEnabled || !supabase) return;
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const uid = data.session?.user?.id ?? null;
      setOwnerId(uid);
      if (!uid) return;
      const loaded = loadWhyState(uid);
      const next = shouldOfferReread(loaded) ? { ...loaded, currentStepId: "reread" } : loaded;
      setState(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    saveWhyState(state, ownerId);
  }, [state, ownerId]);

  const step = stepById(state.currentStepId) ?? stepById("q0")!;
  const progress = progressRatio(state);

  if (draftStepId !== step.id) {
    const d = draftsForStep(step, state);
    setDraftStepId(step.id);
    setDraftMulti(d.multi);
    setDraftText(d.text);
    setDraftPlace(d.place);
    setDraftRole(d.role);
    setConsistencyPairs(null);
    setQ8Reselect(false);
    setReviewBaseline(
      step.kind === "review" && state.statement?.confirmedAt
        ? statementFieldsOf(state)
        : null,
    );
  }

  const transition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const };

  const go = useCallback((stepId: string) => {
    setState((s) => ({ ...s, currentStepId: stepId }));
  }, []);

  const commit = useCallback((updater: (s: WhyPersistedState) => WhyPersistedState) => {
    setState((s) => {
      const patched = updater(s);
      const nid = nextStepId(patched);
      if (!nid) return patched;
      return { ...patched, currentStepId: nid };
    });
  }, []);

  const goBack = useCallback(() => {
    const pid = prevStepId(state);
    if (pid) go(pid);
    else onExit();
  }, [go, onExit, state]);

  const hasOpeningAnswers =
    state.beneficiaries.optionIds.length > 0 || Boolean(state.beneficiaries.otherText.trim());
  const showOpeningChoices =
    step.kind !== "q0" ||
    Boolean(reduceMotion) ||
    openingRevealed ||
    hasOpeningAnswers ||
    state.currentStepId !== "q0";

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

  const toggleIn = (
    setter: Dispatch<SetStateAction<string[]>>,
    id: string,
    max?: number,
  ) => {
    setter((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (typeof max === "number" && prev.length >= max) return prev;
      return [...prev, id];
    });
  };

  const peopleLabel = useMemo(() => beneficiariesLabel(state), [state]);

  const hideChrome = step.kind === "q0" && !showOpeningChoices;

  let body: ReactNode = null;
  let footer: ReactNode = null;

  const renderChoiceQuestion = (
    prompt: string,
    options: WhyOption[],
    questionId: string,
    opts?: { multi?: boolean; max?: number },
  ) => {
    const multi = opts?.multi ?? true;
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
        <WhyQuestionTitle>{prompt}</WhyQuestionTitle>
        <div className="mt-8">
          <WhyOptionList
            options={options}
            selectedIds={draftMulti}
            multi={multi}
            maxSelect={opts?.max}
            onToggle={(id) => (multi ? toggleMulti(id, opts?.max) : setDraftMulti([id]))}
          />
        </div>
        <FreeTextLine value={draftText} onChange={setDraftText} />
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftMulti.length}
        onClick={() => {
          const ids = draftMulti;
          const text = draftText;
          commit((s) => upsertAnswer(s, questionId, ids, text));
        }}
      />
    );
  };

  if (step.kind === "q0") {
    body = (
      <div className="flex flex-1 flex-col justify-center">
        <motion.p
          key="opening-q"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 2.0, ease: "easeOut" }}
          className="text-center font-[family-name:var(--font-noto-serif-jp),var(--font-display),serif] text-[1.85rem] font-medium leading-[1.4] tracking-tight text-zinc-900 sm:text-[2.15rem]"
        >
          {WHY_PROMPTS.q0}
        </motion.p>

        {showOpeningChoices ? (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={transition}
            className="mt-10"
          >
            <WhyOptionList
              options={Q0_OPTIONS}
              selectedIds={draftMulti}
              multi
              maxSelect={3}
              onToggle={(id) => toggleMulti(id, 3)}
            />
            <FreeTextLine
              value={draftText}
              onChange={setDraftText}
              label="ほかにある"
            />
          </motion.div>
        ) : null}
      </div>
    );
    if (showOpeningChoices) {
      footer = (
        <WhyPrimaryButton
          label="次へ"
          disabled={!draftMulti.length && !draftText.trim()}
          onClick={() => {
            const optionIds = draftMulti;
            const otherText = draftText.trim();
            commit((s) => ({
              ...s,
              beneficiaries: { optionIds, otherText },
            }));
          }}
        />
      );
    }
  } else if (step.kind === "q1") {
    renderChoiceQuestion(WHY_PROMPTS.q1, Q1_OPTIONS, "q1", { max: 3 });
  } else if (step.kind === "q2") {
    const placeDone = draftPlace.length > 0;
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
        <WhyQuestionTitle>{WHY_PROMPTS.q2}</WhyQuestionTitle>
        <p className="mt-4 text-[13px] font-medium text-zinc-400">{WHY_PROMPTS.q2_place}</p>
        <div className="mt-3">
          <WhyOptionList
            options={Q2_PLACE_OPTIONS}
            selectedIds={draftPlace}
            multi
            maxSelect={2}
            onToggle={(id) => toggleIn(setDraftPlace, id, 2)}
          />
        </div>
        {placeDone ? (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={transition}
            className="mt-8"
          >
            <p className="text-[13px] font-medium text-zinc-400">{WHY_PROMPTS.q2_role}</p>
            <div className="mt-3">
              <WhyOptionList
                options={Q2_ROLE_OPTIONS}
                selectedIds={draftRole}
                multi
                maxSelect={2}
                onToggle={(id) => toggleIn(setDraftRole, id, 2)}
              />
            </div>
          </motion.div>
        ) : null}
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftPlace.length || !draftRole.length}
        onClick={() => {
          const place = draftPlace;
          const role = draftRole;
          commit((s) =>
            upsertAnswer(upsertAnswer(s, "q2_place", place), "q2_role", role),
          );
        }}
      />
    );
  } else if (step.kind === "q3") {
    renderChoiceQuestion(WHY_PROMPTS.q3, Q3_OPTIONS, "q3", { max: 2 });
  } else if (step.kind === "q4") {
    renderChoiceQuestion(WHY_PROMPTS.q4, Q4_OPTIONS, "q4", { max: 3 });
  } else if (step.kind === "q5") {
    renderChoiceQuestion(WHY_PROMPTS.q5, Q5_OPTIONS, "q5", { max: 3 });
  } else if (step.kind === "q6") {
    renderChoiceQuestion(WHY_PROMPTS.q6, Q6_OPTIONS, "q6", { max: 3 });
  } else if (step.kind === "q7_fact") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-2 pb-2">
        <p className="font-[family-name:var(--font-noto-serif-jp),serif] text-[1.15rem] leading-[1.55] text-zinc-900 sm:text-[1.3rem]">
          {WHY_FACT.text}
        </p>
        <p className="mt-3 text-[12px] leading-relaxed text-zinc-400">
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
              multi
              maxSelect={2}
              onToggle={(id) => toggleMulti(id, 2)}
            />
          </div>
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftMulti.length}
        onClick={() => {
          const ids = draftMulti;
          commit((s) => upsertAnswer(s, "q7_field", ids));
        }}
      />
    );
  } else if (step.kind === "q7_reason") {
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-4 pb-2">
        <WhyQuestionTitle>{WHY_PROMPTS.q7_reason}</WhyQuestionTitle>
        <div className="mt-8">
          <WhyOptionList
            options={Q7_REASON_OPTIONS}
            selectedIds={draftMulti}
            multi
            maxSelect={2}
            onToggle={(id) => toggleMulti(id, 2)}
          />
        </div>
        <FreeTextLine value={draftText} onChange={setDraftText} />
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftMulti.length}
        onClick={() => {
          const ids = draftMulti;
          const text = draftText;
          commit((s) => upsertAnswer(s, "q7_reason", ids, text));
        }}
      />
    );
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
              setQ8Reselect(id === "changed");
              if (id !== "changed") {
                setDraftPlace([]);
              }
            }}
          />
        </div>
        {q8Reselect || draftMulti.includes("changed") ? (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={transition}
            className="mt-8"
          >
            <p className="text-[13px] font-medium text-zinc-400">今の選択は</p>
            <div className="mt-3">
              <WhyOptionList
                options={Q0_OPTIONS}
                selectedIds={draftPlace}
                multi
                maxSelect={3}
                onToggle={(id) => toggleIn(setDraftPlace, id, 3)}
              />
            </div>
            <FreeTextLine
              value={draftText}
              onChange={setDraftText}
              label="ほかにある"
            />
          </motion.div>
        ) : null}
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={
          !draftMulti.length ||
          (draftMulti.includes("changed") && !draftPlace.length && !draftText.trim())
        }
        onClick={() => {
          const choice = draftMulti[0]!;
          const reselect = draftPlace;
          const otherText = draftText.trim();
          commit((s) => {
            let next = upsertAnswer(s, "q8", [choice]);
            if (choice === "changed") {
              next = {
                ...next,
                beneficiaries: {
                  optionIds: reselect,
                  otherText,
                },
              };
            }
            return next;
          });
        }}
      />
    );
  } else if (step.kind === "write" && step.refId) {
    const field = WHY_WRITE_FIELDS.find((f) => f.id === step.refId)!;
    body = (
      <div className="relative flex min-h-0 flex-1 flex-col pt-2 md:pr-[260px]">
        <p className="text-[12px] font-medium text-zinc-400">{field.title}</p>
        <WhyQuestionTitle>{field.prompt}</WhyQuestionTitle>
        <WhyHistorySheet state={state} prioritizeField={field.id} trigger="inline" />
        <label className="mt-4 flex min-h-0 flex-1 flex-col">
          <span className="sr-only">{field.title}を書く</span>
          <textarea
            value={draftText}
            onChange={(e) => setDraftText(e.target.value.slice(0, 500))}
            rows={8}
            enterKeyHint="done"
            className="relative z-20 min-h-[12rem] w-full flex-1 resize-none rounded-xl border border-zinc-200 bg-white px-4 py-3 text-[16px] leading-relaxed text-zinc-900 outline-none focus:border-zinc-400"
            // 例文は置かない（仕様）。入力可能であることだけ示す
            aria-label={field.prompt}
          />
        </label>
        {!draftText.trim() ? (
          <p className="mt-2 text-[12px] text-zinc-400">上の欄に、自分の言葉で書いてから次へ進みます</p>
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
        <p className="mt-2 text-[13px] text-zinc-500">書き直してから確定できます。</p>
        <ul className="mt-6 min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
          {WHY_WRITE_FIELDS.map((f) => (
            <li key={f.id} className="border-t border-zinc-200/80 pt-3">
              <label className="block">
                <span className="text-[12px] font-medium text-zinc-400">{f.title}</span>
                <textarea
                  value={st[f.id]}
                  onChange={(e) =>
                    setState((s) =>
                      patchStatementField(s, f.id, e.target.value.slice(0, 500), false),
                    )
                  }
                  rows={3}
                  className="mt-1.5 w-full resize-none border-0 bg-transparent text-[15px] leading-relaxed text-zinc-900 outline-none"
                />
              </label>
            </li>
          ))}
        </ul>
        {consistencyPairs?.length ? (
          <div className="shrink-0 space-y-2 border-t border-zinc-200 py-3">
            {consistencyPairs.map(([a, b]) => (
              <p key={`${a}-${b}`} className="text-[13px] text-zinc-600">
                「{WHY_WRITE_FIELDS.find((f) => f.id === a)?.title}」と「
                {WHY_WRITE_FIELDS.find((f) => f.id === b)?.title}」、つながっていますか？
              </p>
            ))}
          </div>
        ) : null}
      </div>
    );
    footer = (
      <div className="mx-auto flex w-full max-w-sm flex-col gap-2">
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
            className="min-h-12 text-[14px] font-medium text-zinc-500"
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
      <div className="flex flex-1 flex-col justify-center">
        <WhyQuestionTitle>Whyを残しました</WhyQuestionTitle>
        <p className="mt-3 text-[14px] leading-relaxed text-zinc-500">
          いつでも書き直せます。3日後に、もう一度読み返す案内を出します。
        </p>
        {st ? (
          <ul className="mt-8 space-y-3 border-t border-zinc-200 pt-5">
            {WHY_WRITE_FIELDS.map((f) => (
              <li key={f.id}>
                <p className="text-[11px] text-zinc-400">{f.title}</p>
                <p className="mt-0.5 text-[15px] leading-relaxed text-zinc-800">{st[f.id]}</p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
    footer = (
      <div className="mx-auto flex w-full max-w-sm flex-col gap-2">
        <WhyPrimaryButton label="編集する" onClick={() => go("review")} />
        <button type="button" onClick={onExit} className="min-h-12 text-[14px] font-medium text-zinc-500">
          閉じる
        </button>
      </div>
    );
  } else if (step.kind === "reread") {
    body = (
      <div className="flex flex-1 flex-col justify-center overflow-y-auto">
        <WhyQuestionTitle>今も本当ですか？</WhyQuestionTitle>
        {state.statement ? (
          <ul className="mt-8 space-y-3 border-t border-zinc-200 pt-5">
            {WHY_WRITE_FIELDS.map((f) => (
              <li key={f.id}>
                <p className="text-[11px] text-zinc-400">{f.title}</p>
                <p className="mt-0.5 text-[15px] text-zinc-800">{state.statement?.[f.id]}</p>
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

  return (
    <WhyShell
      progress={progress}
      hideChrome={hideChrome}
      onBack={hideChrome ? undefined : goBack}
      onPause={hideChrome ? undefined : onExit}
      footer={footer}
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
