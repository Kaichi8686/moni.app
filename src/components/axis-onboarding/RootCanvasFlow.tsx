"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { SlotSheet } from "@/components/axis-onboarding/SlotSheet";
import { WhyPrimaryButton, WhyQuestionTitle, WhyShell } from "@/components/why/WhyShell";
import {
  ROOT_ANSWER_MAX,
  ROOT_SENTENCE_MAX,
  clipChars,
  rootMark,
  rootScreenOf,
  sentenceReady,
  touchRoot,
  withRootScreen,
} from "@/lib/axis-onboarding/rootCanvas";
import { ROOT_QUESTION_BY_FIELD, ROOT_SENTENCE_REFS } from "@/lib/axis-onboarding/rootQuestions";
import { confirmRoot, finishRoot, saveAxisState, statementLine } from "@/lib/axis-onboarding/storage";
import type { AxisOnboardingState, RootAnswerField, RootScreen } from "@/lib/axis-onboarding/types";
import { postWhyLock } from "@/lib/axis-onboarding/whyLock";

type Props = {
  state: AxisOnboardingState;
  setState: Dispatch<SetStateAction<AxisOnboardingState>>;
  ownerId: string | null;
  reduceMotion: boolean;
  onBackFromStart: () => void;
  onPause: () => void;
  onExit: () => void;
  required?: boolean;
};

const ORDER: RootScreen[] = ["future", "who", "problem", "reason", "write", "speak", "sign"];
const SERIF = "font-[family-name:var(--font-noto-serif-jp),serif]";

function progressOf(screen: RootScreen): number {
  if (screen === "future") return 1 / 5;
  if (screen === "who") return 2 / 5;
  if (screen === "problem") return 3 / 5;
  if (screen === "reason") return 4 / 5;
  if (screen === "write") return 1;
  if (screen === "speak") return 1;
  return 1;
}

function stepLabel(screen: RootScreen): string | null {
  if (screen === "future") return "1/5";
  if (screen === "who") return "2/5";
  if (screen === "problem") return "3/5";
  if (screen === "reason") return "4/5";
  if (screen === "write") return "5/5";
  return null;
}

export function RootCanvasFlow({
  state,
  setState,
  ownerId,
  reduceMotion,
  onBackFromStart,
  onPause,
  onExit,
  required = false,
}: Props) {
  const screen = state.why?.status === "confirmed" ? "sealed" : rootScreenOf(state);
  const label = stepLabel(screen);

  const go = (next: RootScreen) => setState((s) => withRootScreen(s, next));

  const back = () => {
    if (screen === "sealed") {
      const next = finishRoot(state, rootMark(state.root) || statementLine(state.why).slice(0, 10));
      saveAxisState(next, ownerId);
      setState(next);
      onExit();
      return;
    }
    if (screen === "future") {
      onBackFromStart();
      return;
    }
    const index = ORDER.indexOf(screen);
    go(ORDER[Math.max(0, index - 1)] ?? "future");
  };

  const canLeaveStart = !required || screen !== "future";

  return (
    <WhyShell
      progress={progressOf(screen)}
      onBack={canLeaveStart ? back : undefined}
      onPause={required || screen === "sealed" ? undefined : onPause}
      footer={
        screen === "future" || screen === "who" || screen === "problem" || screen === "reason" ? (
          <WhyPrimaryButton
            label="次へ"
            disabled={!state.root[screen].trim()}
            onClick={() => {
              const index = ORDER.indexOf(screen);
              go(ORDER[index + 1] ?? "write");
            }}
          />
        ) : undefined
      }
    >
      {label ? <p className="pt-1 text-center text-[12px] text-[var(--why-muted)]">{label}</p> : null}
      {screen === "future" || screen === "who" || screen === "problem" || screen === "reason" ? (
        <QuestionScreen key={screen} field={screen} state={state} setState={setState} />
      ) : null}
      {screen === "write" ? (
        <WriteScreen state={state} setState={setState} ownerId={ownerId} onNext={() => go("speak")} />
      ) : null}
      {screen === "speak" ? <SpeakScreen text={state.root.draftText.trim()} onNext={() => go("sign")} /> : null}
      {screen === "sign" ? (
        <SignScreen state={state} setState={setState} ownerId={ownerId} reduceMotion={reduceMotion} />
      ) : null}
      {screen === "sealed" ? (
        <SealedScreen
          state={state}
          setState={setState}
          ownerId={ownerId}
          onExit={onExit}
          required={required}
        />
      ) : null}
    </WhyShell>
  );
}

function AnswerRefs({
  state,
  refs,
  row = false,
}: {
  state: AxisOnboardingState;
  refs: Array<{ field: RootAnswerField; label: string }>;
  row?: boolean;
}) {
  const rows = refs
    .map((ref) => ({ ...ref, value: state.root[ref.field].trim() }))
    .filter((ref) => ref.value);
  if (!rows.length) return null;
  return (
    <ul className={row ? "mt-4 flex flex-wrap gap-x-4 gap-y-1" : "mt-4 space-y-1"}>
      {rows.map((ref) => (
        <li key={ref.field} className="text-[12px] leading-snug text-[var(--why-muted)]">
          {ref.label}: {ref.value}
        </li>
      ))}
    </ul>
  );
}

function QuestionScreen({
  field,
  state,
  setState,
}: {
  field: RootAnswerField;
  state: AxisOnboardingState;
  setState: Dispatch<SetStateAction<AxisOnboardingState>>;
}) {
  const question = ROOT_QUESTION_BY_FIELD.get(field);
  const [showExamples, setShowExamples] = useState(false);
  if (!question) return null;

  const setAnswer = (value: string) => {
    const next = clipChars(value, ROOT_ANSWER_MAX);
    setState((s) => touchRoot(withRootScreen(s, field), { ...s.root, [field]: next }));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-4 pt-4">
      <WhyQuestionTitle>{question.prompt}</WhyQuestionTitle>
      <input
        value={state.root[field]}
        maxLength={ROOT_ANSWER_MAX}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-label={question.prompt}
        onChange={(e) => setAnswer(e.target.value)}
        className="mt-6 min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 text-[16px] text-[var(--why-text)] outline-none focus:border-[var(--why-accent)]"
      />
      <AnswerRefs state={state} refs={question.refs} />
      <button
        type="button"
        onClick={() => setShowExamples(true)}
        className="mt-4 min-h-12 self-start text-[13px] text-[var(--why-muted)] underline"
      >
        思いつかない
      </button>
      {showExamples ? (
        <ul className="mt-1">
          {question.examples.map((example) => (
            <li key={example}>
              <button
                type="button"
                onClick={() => setAnswer(example)}
                className="flex min-h-12 w-full items-center border-t border-[var(--why-line)] text-left text-[15px] text-[var(--why-text)]"
              >
                {example}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function WriteScreen({
  state,
  setState,
  ownerId,
  onNext,
}: {
  state: AxisOnboardingState;
  setState: Dispatch<SetStateAction<AxisOnboardingState>>;
  ownerId: string | null;
  onNext: () => void;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const ready = sentenceReady(state.root);

  const saveDraft = (text: string) => {
    const draftText = clipChars(text, ROOT_SENTENCE_MAX);
    setState((s) => {
      if (s.why?.status === "confirmed") return s;
      return touchRoot(s, { ...s.root, draftText });
    });
    void postWhyLock({
      action: "draft",
      ownerKey: ownerId ?? "guest",
      text: draftText,
      contribution: draftText,
      impact: "",
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pb-4 pt-3">
      <WhyQuestionTitle>夢を、一文にする。</WhyQuestionTitle>
      <p className="mt-2 text-center text-[13px] text-[var(--why-muted)]">確定する前なら、何度でも書き直せます。</p>
      <div className="hidden min-[640px]:block">
        <AnswerRefs state={state} refs={ROOT_SENTENCE_REFS} row />
      </div>
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        className="mt-3 min-h-12 self-start text-[13px] text-[var(--why-muted)] underline min-[640px]:hidden"
      >
        これまでの答えを見る
      </button>
      <textarea
        value={state.root.draftText}
        rows={4}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-label="夢を、一文にする。"
        onChange={(e) => saveDraft(e.target.value)}
        className={`${SERIF} mt-5 min-h-[8.5rem] w-full resize-none border-0 border-b border-[var(--why-line)] bg-transparent py-2 text-[18px] leading-relaxed text-[var(--why-text)] outline-none focus:border-[var(--why-accent)]`}
      />
      <button
        type="button"
        aria-pressed={state.root.checks.noProduct}
        onClick={() =>
          setState((s) => touchRoot(s, { ...s.root, checks: { noProduct: !s.root.checks.noProduct } }))
        }
        className="mt-4 flex min-h-12 w-full items-center gap-3 border-t border-[var(--why-line)] text-left text-[14px] text-[var(--why-text)]"
      >
        <span
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[12px]"
          style={{
            borderColor: state.root.checks.noProduct ? "var(--why-accent)" : "var(--why-line)",
            backgroundColor: state.root.checks.noProduct ? "var(--why-accent)" : "transparent",
            color: "var(--why-surface)",
          }}
        >
          {state.root.checks.noProduct ? "✓" : ""}
        </span>
        作るものの名前(アプリなど)は入っていない
      </button>
      <div className="mt-5">
        <WhyPrimaryButton label="次へ" disabled={!ready} onClick={onNext} />
      </div>
      <SlotSheet open={sheetOpen} position="" title="これまでの答えを見る" onClose={() => setSheetOpen(false)}>
        <AnswerRefs state={state} refs={ROOT_SENTENCE_REFS} />
      </SlotSheet>
    </div>
  );
}

function SpeakScreen({ text, onNext }: { text: string; onNext: () => void }) {
  const [left, setLeft] = useState(5);
  useEffect(() => {
    if (left <= 0) return;
    const timer = window.setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [left]);
  const ready = left <= 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center text-center">
      <p className={`${SERIF} leading-relaxed`} style={{ fontSize: "clamp(22px, 6vw, 30px)" }}>
        {text}
      </p>
      <p className="mt-4 text-[14px] text-[var(--why-muted)]">声に出して読む。</p>
      <button
        type="button"
        disabled={!ready}
        onClick={onNext}
        className="mt-8 flex min-h-12 w-full items-center justify-center rounded-full text-[15px] font-semibold disabled:cursor-not-allowed"
        style={{
          backgroundColor: ready ? "var(--why-accent)" : "var(--why-disabled-bg)",
          color: ready ? "#FFFFFF" : "var(--why-disabled-fg)",
        }}
      >
        {ready ? "読んだ" : `読んだ（${left}）`}
      </button>
      <button
        type="button"
        onClick={onNext}
        className="mt-2 flex min-h-12 w-full items-center justify-center rounded-full border border-[var(--why-line)] text-[15px] text-[var(--why-text)]"
      >
        黙読する
      </button>
    </div>
  );
}

function SignScreen({
  state,
  setState,
  ownerId,
  reduceMotion,
}: {
  state: AxisOnboardingState;
  setState: Dispatch<SetStateAction<AxisOnboardingState>>;
  ownerId: string | null;
  reduceMotion: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const nickname = state.root.nickname;
  const text = state.root.draftText.trim();

  const confirm = async () => {
    if (busy || state.why?.status === "confirmed") return;
    if (!nickname.trim()) {
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    const lock = await postWhyLock({
      action: "confirm",
      ownerKey: ownerId ?? "guest",
      text,
      contribution: text,
      impact: "",
    });
    if (!lock.ok) {
      setBusy(false);
      return;
    }
    setState((s) => confirmRoot(s, { text, nickname }));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto text-center">
      <p className={`${SERIF} mt-6 leading-relaxed`} style={{ fontSize: "clamp(22px, 6vw, 30px)" }}>
        {text}
      </p>
      <p className="mt-4 text-[14px] text-[var(--why-muted)]">名前を入れて、決める。</p>
      <input
        ref={inputRef}
        value={nickname}
        autoComplete="nickname"
        aria-label="ニックネーム"
        onChange={(e) => setState((s) => touchRoot(s, { ...s.root, nickname: e.target.value }))}
        className="mt-4 min-h-12 w-full border-0 border-b border-[var(--why-line)] bg-transparent py-2 text-center text-[16px] text-[var(--why-text)] outline-none focus:border-[var(--why-accent)]"
      />
      <p className="mt-3 text-[13px] text-[var(--why-muted)]">確定すると、変更できません。</p>
      <div className="mt-6 w-full">
        <HoldFillButton
          disabled={busy}
          reduceMotion={reduceMotion}
          canStart={() => {
            if (nickname.trim()) return true;
            window.requestAnimationFrame(() => inputRef.current?.focus());
            return false;
          }}
          onConfirmed={() => {
            void confirm();
          }}
        />
      </div>
    </div>
  );
}

function SealedScreen({
  state,
  setState,
  ownerId,
  onExit,
  required = false,
}: {
  state: AxisOnboardingState;
  setState: Dispatch<SetStateAction<AxisOnboardingState>>;
  ownerId: string | null;
  onExit: () => void;
  required?: boolean;
}) {
  const line = statementLine(state.why);
  const nickname = state.why?.nickname || state.root.nickname;
  const confirmedAt = state.why?.confirmedAt ? new Date(state.why.confirmedAt) : new Date();
  const dateLabel = confirmedAt.toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" });
  const mark = rootMark(state.root) || line.slice(0, 10);

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
      <div className="w-full rounded-3xl border border-[var(--why-line)] bg-[var(--why-surface)] px-5 py-8 text-center">
        <p className={`${SERIF} text-[clamp(22px,6vw,30px)] leading-relaxed`}>{line}</p>
        <p className="mt-5 text-[15px]">{nickname}</p>
        <p className="mt-1 text-[13px] text-[var(--why-muted)]">{dateLabel}</p>
      </div>
      <p className="mt-4 text-[13px] text-[var(--why-muted)]">確定済み。変更できません。</p>
      <div className="mt-6 w-full">
        <WhyPrimaryButton
          label={required ? "はじめる" : "閉じる"}
          onClick={() => {
            const next = finishRoot(state, mark);
            saveAxisState(next, ownerId);
            setState(next);
            onExit();
          }}
        />
      </div>
    </div>
  );
}

function HoldFillButton({
  disabled,
  reduceMotion,
  canStart,
  onConfirmed,
}: {
  disabled?: boolean;
  reduceMotion: boolean;
  canStart: () => boolean;
  onConfirmed: () => void;
}) {
  const [progress, setProgress] = useState(0);
  const frame = useRef<number | null>(null);
  const startAt = useRef<number | null>(null);
  const done = useRef(false);

  const stop = () => {
    startAt.current = null;
    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = null;
    if (!done.current) setProgress(0);
  };

  const tick = (now: number) => {
    if (startAt.current == null) return;
    const next = Math.min(1, (now - startAt.current) / 2000);
    setProgress(next);
    if (next >= 1) {
      done.current = true;
      onConfirmed();
      return;
    }
    frame.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => stop(), []);

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(event) => {
        if (disabled || done.current) return;
        if (!canStart()) {
          event.preventDefault();
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        startAt.current = performance.now();
        frame.current = requestAnimationFrame(tick);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      className="relative flex min-h-12 w-full items-center justify-center overflow-hidden rounded-full bg-[var(--why-accent)] text-[15px] font-semibold text-white"
      style={{ touchAction: "none" }}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 bg-[var(--why-surface)]/30"
        style={{
          width: `${Math.round(progress * 100)}%`,
          transition: reduceMotion || progress === 0 ? "none" : undefined,
        }}
      />
      <span className="relative">長押しで、決める</span>
    </button>
  );
}
