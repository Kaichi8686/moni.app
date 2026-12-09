"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { WhyHistorySheet } from "@/components/why/WhyHistorySheet";
import { WhyOptionList } from "@/components/why/WhyOptionList";
import { WhyPrimaryButton, WhyQuestionTitle, WhyShell } from "@/components/why/WhyShell";
import { WHY_CASES } from "@/lib/why/cases";
import { factById } from "@/lib/why/facts";
import {
  BENEFICIARY_OPTIONS,
  CASE_ROLE_OPTIONS,
  CAUSE_NOTES_BY_FACT,
  CAUSE_OPTIONS_BY_FACT,
  EMOTION_OPTIONS,
  FACING_OPTIONS,
  FACING_SOFT_NOTE,
  MOTIVE_QUESTIONS,
  REREAD_OPTIONS,
  UNREAL_WHY_OPTIONS,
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
): { multi: string[]; text: string; causeNote: boolean } {
  if (step.kind === "opening") {
    return {
      multi: state.beneficiaries.optionIds,
      text: state.beneficiaries.otherText,
      causeNote: false,
    };
  }
  if (step.kind === "fact" && step.refId) {
    const ans = state.answers[`emotion:${step.refId}`];
    return {
      multi: ans?.selectedOptionIds ?? [],
      text: ans?.freeText ?? "",
      causeNote: false,
    };
  }
  if (step.kind === "fact_unreal" && step.refId) {
    const ans = state.answers[`unreal:${step.refId}`];
    return {
      multi: ans?.selectedOptionIds ?? [],
      text: ans?.freeText ?? "",
      causeNote: false,
    };
  }
  if (step.kind === "cause" && step.refId) {
    const ans = state.answers[`cause:${step.refId}`];
    return {
      multi: ans?.selectedOptionIds ?? [],
      text: "",
      causeNote: Boolean(ans?.selectedOptionIds?.length),
    };
  }
  if (step.kind === "facing") {
    return {
      multi: state.answers.facing?.selectedOptionIds ?? [],
      text: "",
      causeNote: false,
    };
  }
  if (step.kind === "case_role") {
    const ans = state.answers.case_role;
    return {
      multi: ans?.selectedOptionIds ?? [],
      text: ans?.freeText ?? "",
      causeNote: false,
    };
  }
  if (step.kind === "motive" && step.refId) {
    const ans = state.answers[step.refId];
    return {
      multi: ans?.selectedOptionIds ?? [],
      text: ans?.freeText ?? "",
      causeNote: false,
    };
  }
  if (step.kind === "write" && step.refId) {
    const st = state.statement;
    return {
      multi: [],
      text: st?.[step.refId as WhyStatementField] ?? "",
      causeNote: false,
    };
  }
  if (step.kind === "reread") {
    return {
      multi: state.statement?.rereadResponse
        ? [state.statement.rereadResponse === "rewrite" ? "rewrite" : state.statement.rereadResponse]
        : [],
      text: "",
      causeNote: false,
    };
  }
  return { multi: [], text: "", causeNote: false };
}

export function WhyApp({ onExit }: Props) {
  const reduceMotion = useReducedMotion();
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [state, setState] = useState<WhyPersistedState>(initialWhyState);
  const [openingRevealed, setOpeningRevealed] = useState(false);
  /** null で初回レンダーでも下書きを同期する */
  const [draftStepId, setDraftStepId] = useState<string | null>(null);
  const [draftMulti, setDraftMulti] = useState<string[]>([]);
  const [draftText, setDraftText] = useState("");
  const [causeNoteVisible, setCauseNoteVisible] = useState(false);
  const [consistencyPairs, setConsistencyPairs] = useState<Array<[string, string]> | null>(null);
  const [reviewBaseline, setReviewBaseline] = useState<WhyStatementFields | null>(null);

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

  const step = stepById(state.currentStepId) ?? stepById("opening")!;
  const progress = progressRatio(state);

  // ステップ入場時に下書きを同期（effect ではなく render 時調整）
  if (draftStepId !== step.id) {
    const d = draftsForStep(step, state);
    setDraftStepId(step.id);
    setDraftMulti(d.multi);
    setDraftText(d.text);
    setCauseNoteVisible(d.causeNote);
    setConsistencyPairs(null);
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
    setState((s) => {
      const next = { ...s, currentStepId: stepId };
      const meta = stepById(stepId);
      if (meta?.session === 2 && s.phase === "session1") next.phase = "session2";
      return next;
    });
  }, []);

  /** 回答を書いた直後の state で次ステップを決める（条件スキップ用） */
  const commit = useCallback((updater: (s: WhyPersistedState) => WhyPersistedState) => {
    setState((s) => {
      const patched = updater(s);
      const nid = nextStepId(patched);
      if (!nid) return patched;
      const next = { ...patched, currentStepId: nid };
      const meta = stepById(nid);
      if (meta?.session === 2 && patched.phase === "session1") next.phase = "session2";
      return next;
    });
  }, []);

  const advance = useCallback(() => {
    commit((s) => s);
  }, [commit]);

  const goBack = useCallback(() => {
    const pid = prevStepId(state);
    if (pid) go(pid);
    else onExit();
  }, [go, onExit, state]);

  const hasOpeningAnswers =
    state.beneficiaries.optionIds.length > 0 || Boolean(state.beneficiaries.otherText.trim());
  const showOpeningChoices =
    step.kind !== "opening" ||
    Boolean(reduceMotion) ||
    openingRevealed ||
    hasOpeningAnswers ||
    state.currentStepId !== "opening";

  useEffect(() => {
    if (step.kind !== "opening" || showOpeningChoices) return;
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

  const selectSingle = (id: string) => setDraftMulti([id]);

  const beneficiariesLabel = useMemo(() => {
    const labels = state.beneficiaries.optionIds
      .map((id) => BENEFICIARY_OPTIONS.find((o) => o.id === id)?.label ?? id)
      .join("、");
    const other = state.beneficiaries.otherText.trim();
    return [labels, other].filter(Boolean).join(" / ") || "まだ分からない";
  }, [state.beneficiaries]);

  const hideChrome = step.kind === "opening" && !showOpeningChoices;

  let body: ReactNode = null;
  let footer: ReactNode = null;

  if (step.kind === "opening") {
    body = (
      <div className="flex flex-1 flex-col justify-center">
        <motion.p
          key="opening-q"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 2.0, ease: "easeOut" }}
          className="text-center font-[family-name:var(--font-noto-serif-jp),var(--font-display),serif] text-[1.85rem] font-medium leading-[1.4] tracking-tight text-zinc-900 sm:text-[2.15rem]"
        >
          あなたは、誰のためになりたい？
        </motion.p>

        {showOpeningChoices ? (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={transition}
            className="mt-10"
          >
            <WhyOptionList
              options={BENEFICIARY_OPTIONS}
              selectedIds={draftMulti}
              multi
              maxSelect={3}
              onToggle={(id) => toggleMulti(id, 3)}
            />
            <label className="mt-5 block">
              <span className="text-[12px] font-medium text-zinc-400">ほかにある</span>
              <input
                value={draftText}
                onChange={(e) => setDraftText(e.target.value.slice(0, 80))}
                className="mt-1.5 w-full border-0 border-b border-zinc-200 bg-transparent py-2 text-[15px] text-zinc-800 outline-none focus:border-zinc-400"
              />
            </label>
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
  } else if (step.kind === "fact" && step.refId) {
    const fact = factById(step.refId)!;
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-2 pb-2">
        <p className="text-[12px] font-medium tracking-wide text-zinc-400">世界を見る</p>
        {state.beneficiaries.optionIds.length || state.beneficiaries.otherText ? (
          <p className="mt-1.5 text-[12px] text-zinc-500">
            最初にあなたが選んだ人：{beneficiariesLabel}
          </p>
        ) : null}
        <p className="mt-4 font-[family-name:var(--font-noto-serif-jp),serif] text-[1.15rem] leading-[1.55] text-zinc-900 sm:text-[1.3rem]">
          {fact.text}
        </p>
        <p className="mt-3 text-[12px] leading-relaxed text-zinc-400">
          出典: {fact.source}
          {fact.retrievedAt ? ` · 取得 ${fact.retrievedAt}` : ""}
          {fact.valueTodo || fact.dummy ? " · 数値は確認中" : ""}
        </p>
        <div className="mt-6">
          <WhyQuestionTitle>これを知って、最初に浮かんだ感情は？</WhyQuestionTitle>
          <div className="mt-4">
            <WhyOptionList
              options={EMOTION_OPTIONS}
              selectedIds={draftMulti}
              onToggle={selectSingle}
            />
          </div>
          {draftMulti.includes("other") ? (
            <input
              value={draftText}
              onChange={(e) => setDraftText(e.target.value.slice(0, 80))}
              className="mt-4 w-full border-0 border-b border-zinc-200 bg-transparent py-2 text-[15px] outline-none"
              aria-label="別の感情"
            />
          ) : null}
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftMulti.length}
        onClick={() => {
          const ids = draftMulti;
          const text = draftText;
          commit((s) =>
            upsertAnswer(
              s,
              `emotion:${fact.id}`,
              ids,
              ids.includes("other") ? text : undefined,
            ),
          );
        }}
      />
    );
  } else if (step.kind === "fact_unreal" && step.refId) {
    body = (
      <div className="flex flex-1 flex-col pt-4">
        <WhyQuestionTitle>なぜ湧かないと思う？</WhyQuestionTitle>
        <div className="mt-8">
          <WhyOptionList
            options={UNREAL_WHY_OPTIONS}
            selectedIds={draftMulti}
            onToggle={selectSingle}
          />
        </div>
        {draftMulti.includes("other") ? (
          <input
            value={draftText}
            onChange={(e) => setDraftText(e.target.value.slice(0, 80))}
            className="mt-4 w-full border-0 border-b border-zinc-200 bg-transparent py-2 text-[15px] outline-none"
          />
        ) : null}
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftMulti.length}
        onClick={() => {
          const ids = draftMulti;
          const text = draftText;
          const factId = step.refId!;
          commit((s) =>
            upsertAnswer(s, `unreal:${factId}`, ids, ids.includes("other") ? text : undefined),
          );
        }}
      />
    );
  } else if (step.kind === "cause" && step.refId) {
    const fact = factById(step.refId)!;
    const options = CAUSE_OPTIONS_BY_FACT[fact.id] ?? [];
    body = (
      <div className="flex flex-1 flex-col overflow-hidden pt-2">
        <p className="line-clamp-2 text-[13px] leading-relaxed text-zinc-500">{fact.text}</p>
        <div className="mt-6">
          <WhyQuestionTitle>原因は何だと思う？</WhyQuestionTitle>
        </div>
        <div className="mt-5 min-h-0 flex-1 overflow-y-auto">
          <WhyOptionList
            options={options}
            selectedIds={draftMulti}
            multi
            onToggle={(id) => {
              toggleMulti(id);
              setCauseNoteVisible(true);
            }}
          />
          {causeNoteVisible && draftMulti.length ? (
            <p className="mt-5 text-[13px] leading-relaxed text-zinc-500">
              {CAUSE_NOTES_BY_FACT[fact.id]}
            </p>
          ) : null}
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftMulti.length}
        onClick={() => {
          const ids = draftMulti;
          commit((s) => upsertAnswer(s, `cause:${fact.id}`, ids));
        }}
      />
    );
  } else if (step.kind === "facing") {
    body = (
      <div className="flex flex-1 flex-col justify-center">
        <WhyQuestionTitle>簡単に解決できないと知っても、向き合いたい？</WhyQuestionTitle>
        <div className="mt-10">
          <WhyOptionList options={FACING_OPTIONS} selectedIds={draftMulti} onToggle={selectSingle} />
        </div>
        {draftMulti[0] ? (
          <p className="mt-6 text-[13px] leading-relaxed text-zinc-500">
            {FACING_SOFT_NOTE[draftMulti[0]]}
          </p>
        ) : null}
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftMulti.length}
        onClick={() => {
          const ids = draftMulti;
          commit((s) => upsertAnswer(s, "facing", ids));
        }}
      />
    );
  } else if (step.kind === "cases") {
    body = (
      <div className="flex flex-1 flex-col overflow-hidden pt-2">
        <WhyQuestionTitle>当事者は、すでに動いている</WhyQuestionTitle>
        <p className="mt-2 text-[13px] text-zinc-500">救われるのを待つだけの存在ではありません。</p>
        <ul className="mt-6 min-h-0 flex-1 space-y-5 overflow-y-auto">
          {WHY_CASES.map((c) => (
            <li key={c.id} className="border-t border-zinc-200/80 pt-4">
              <p className="font-[family-name:var(--font-noto-serif-jp),serif] text-[1.05rem] text-zinc-900">
                {c.title}
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-zinc-600">{c.summary}</p>
              <p className="mt-2 text-[11px] text-zinc-400">出典: {c.source}</p>
            </li>
          ))}
        </ul>
      </div>
    );
    footer = <WhyPrimaryButton label="次へ" onClick={advance} />;
  } else if (step.kind === "case_role") {
    body = (
      <div className="flex flex-1 flex-col pt-4">
        <WhyQuestionTitle>
          この人たちにとって、外から来る自分は、何ができる立場だと思う？
        </WhyQuestionTitle>
        <div className="mt-8">
          <WhyOptionList
            options={CASE_ROLE_OPTIONS}
            selectedIds={draftMulti}
            onToggle={selectSingle}
          />
        </div>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftMulti.length}
        onClick={() => {
          const ids = draftMulti;
          commit((s) => upsertAnswer(s, "case_role", ids));
        }}
      />
    );
  } else if (step.kind === "session_break") {
    body = (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <WhyQuestionTitle>ここまでが、「世界を知る」時間でした</WhyQuestionTitle>
        <p className="mt-4 max-w-sm text-[14px] leading-relaxed text-zinc-500">
          次は、自分の側の動機を掘ります。続けても、ひと休みしても大丈夫です。回答は保存してあります。
        </p>
      </div>
    );
    footer = (
      <div className="mx-auto flex w-full max-w-sm flex-col gap-2">
        <WhyPrimaryButton
          label="続ける"
          onClick={() => {
            commit((s) => ({ ...s, phase: "session2" }));
          }}
        />
        <button
          type="button"
          onClick={onExit}
          className="min-h-12 text-[14px] font-medium text-zinc-500"
        >
          ひと休みする
        </button>
      </div>
    );
  } else if (step.kind === "motive" && step.refId) {
    const q = MOTIVE_QUESTIONS.find((m) => m.id === step.refId)!;
    body = (
      <div className="flex flex-1 flex-col pt-4">
        <WhyQuestionTitle>{q.prompt}</WhyQuestionTitle>
        <div className="mt-8">
          <WhyOptionList
            options={q.options}
            selectedIds={draftMulti}
            onToggle={selectSingle}
          />
        </div>
        <label className="mt-5 block">
          <span className="text-[12px] font-medium text-zinc-400">一言あれば（任意）</span>
          <input
            value={draftText}
            onChange={(e) => setDraftText(e.target.value.slice(0, 120))}
            className="mt-1.5 w-full border-0 border-b border-zinc-200 bg-transparent py-2 text-[15px] outline-none"
          />
        </label>
      </div>
    );
    footer = (
      <WhyPrimaryButton
        label="次へ"
        disabled={!draftMulti.length}
        onClick={() => {
          const ids = draftMulti;
          const text = draftText;
          commit((s) => upsertAnswer(s, q.id, ids, text));
        }}
      />
    );
  } else if (step.kind === "write" && step.refId) {
    const field = WHY_WRITE_FIELDS.find((f) => f.id === step.refId)!;
    body = (
      <div className={`flex flex-1 flex-col pt-4 md:pr-[260px]`}>
        <p className="text-[12px] font-medium text-zinc-400">{field.title}</p>
        <WhyQuestionTitle>{field.prompt}</WhyQuestionTitle>
        <textarea
          value={draftText}
          onChange={(e) => setDraftText(e.target.value.slice(0, 500))}
          className="mt-8 min-h-[40vh] w-full flex-1 resize-none border-0 bg-white/60 p-4 text-[16px] leading-relaxed text-zinc-900 outline-none placeholder:text-transparent"
          autoFocus
        />
        <WhyHistorySheet state={state} />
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
        <p className="mt-2 text-[13px] text-zinc-500">書き直してから確定できます。評価はしません。</p>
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
            const fields = WHY_WRITE_FIELDS.map((f) => f.id);
            const empty = fields.filter((id) => !st[id].trim());
            if (empty.length) return;
            // 固定文のつながりの問いのみ（書き直し案は出さない）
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
          いつでも書き直せます。3日後に、もう一度読み返す案内を出します（任意です）。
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
        <WhyPrimaryButton
          label="編集する"
          onClick={() => go("review")}
        />
        <button type="button" onClick={onExit} className="min-h-12 text-[14px] font-medium text-zinc-500">
          閉じる
        </button>
      </div>
    );
  } else if (step.kind === "reread") {
    body = (
      <div className="flex flex-1 flex-col justify-center">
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
            onToggle={selectSingle}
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
              ? { ...s.statement, rereadResponse: choice === "rewrite" ? "rewrite" : choice }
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
          key={step.id + (step.kind === "opening" ? String(showOpeningChoices) : "")}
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
