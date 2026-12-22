"use client";

import { ChevronLeft } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type PointerEvent as ReactPointerEvent,
  type SetStateAction,
} from "react";
import {
  ROOT_CUSTOM_MAX,
  ROOT_KEEP_COUNT,
  ROOT_NICKNAME_MAX,
  ROOT_PLACE_MIN,
  ROOT_SENTENCE_MAX,
  clipChars,
  discardUnkept,
  glowAmount,
  keepSelection,
  keptWords,
  randomCanvasPoint,
  rootScreenOf,
  sentenceReady,
  touchRoot,
  withRootScreen,
  yearsAheadOf,
} from "@/lib/axis-onboarding/rootCanvas";
import { ROOT_FRAGMENT_BY_ID, ROOT_FRAGMENTS } from "@/lib/axis-onboarding/rootFragments";
import { confirmRoot, finishRoot, saveAxisState, statementLine } from "@/lib/axis-onboarding/storage";
import type { AxisOnboardingState, RootItem, RootScreen } from "@/lib/axis-onboarding/types";
import { postWhyLock } from "@/lib/axis-onboarding/whyLock";

type Props = {
  state: AxisOnboardingState;
  setState: Dispatch<SetStateAction<AxisOnboardingState>>;
  ownerId: string | null;
  reduceMotion: boolean;
  onBackFromStart: () => void;
  onPause: () => void;
  onExit: () => void;
};

const SERIF = "font-[family-name:var(--font-noto-serif-jp),serif]";
const YEARS = [5, 10, 30] as const;

function rootStyle(): CSSProperties {
  return {
    ["--root-bg" as string]: "#10162B",
    ["--root-bg-deep" as string]: "#0C1122",
    ["--root-text" as string]: "#F6F1E8",
    ["--root-muted" as string]: "#C9C2B6",
    ["--root-line" as string]: "rgba(246, 241, 232, 0.28)",
    ["--root-accent" as string]: "#EE7430",
    ["--root-canvas" as string]: "#161D36",
    ["--root-custom" as string]: "#F3C7A8",
    ["--root-disabled" as string]: "#3A4158",
    backgroundColor: "var(--root-bg)",
    color: "var(--root-text)",
  };
}

export function RootCanvasFlow({ state, setState, ownerId, reduceMotion, onBackFromStart, onPause, onExit }: Props) {
  const screen = state.why?.status === "confirmed" ? "sealed" : rootScreenOf(state);
  const root = state.root;

  const go = (next: RootScreen) => setState((s) => withRootScreen(s, next));

  const back = () => {
    if (screen === "sealed") {
      const next = finishRoot(state, keptWords(state.root)[0] || statementLine(state.why).slice(0, 8));
      saveAxisState(next, ownerId);
      setState(next);
      onExit();
      return;
    }
    if (screen === "place") {
      onBackFromStart();
      return;
    }
    const order: RootScreen[] = ["place", "keep", "write", "speak", "sign"];
    const index = order.indexOf(screen);
    go(order[Math.max(0, index - 1)] ?? "place");
  };

  return (
    <div className="root-flow relative flex h-[100dvh] flex-col overflow-hidden" style={rootStyle()}>
      <style>{`
        .root-flow { color-scheme: dark; }
        @media (prefers-color-scheme: light) {
          .root-flow {
            --root-bg: #10162B;
            --root-text: #F6F1E8;
            --root-muted: #C9C2B6;
          }
        }
        @media (prefers-color-scheme: dark) {
          .root-flow {
            --root-bg: #0E1428;
            --root-canvas: #151C34;
            --root-text: #F7F3EC;
          }
        }
        .root-flow textarea,
        .root-flow input {
          color-scheme: light;
        }
      `}</style>

      <header className="relative z-20 mx-auto flex w-full max-w-[560px] shrink-0 items-center justify-between px-5 pb-1 pt-[max(0.55rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={back}
          aria-label="戻る"
          className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-full text-[var(--root-text)]"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={onPause}
          className="min-h-12 rounded-full px-3 text-[13px] font-medium text-[var(--root-muted)]"
        >
          ひと休みする
        </button>
      </header>

      <div className="mx-auto flex min-h-0 w-full max-w-[560px] flex-1 flex-col px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {screen === "place" ? (
          <PlaceScreen state={state} setState={setState} reduceMotion={reduceMotion} onNext={() => go("keep")} />
        ) : null}
        {screen === "keep" ? (
          <KeepScreen state={state} setState={setState} reduceMotion={reduceMotion} onNext={() => go("write")} />
        ) : null}
        {screen === "write" ? (
          <WriteScreen state={state} setState={setState} ownerId={ownerId} onNext={() => go("speak")} />
        ) : null}
        {screen === "speak" ? <SpeakScreen text={root.draftText.trim()} onNext={() => go("sign")} /> : null}
        {screen === "sign" ? (
          <SignScreen state={state} setState={setState} ownerId={ownerId} reduceMotion={reduceMotion} />
        ) : null}
        {screen === "sealed" ? <SealedScreen state={state} setState={setState} ownerId={ownerId} onExit={onExit} /> : null}
      </div>
    </div>
  );
}

function PlaceScreen({
  state,
  setState,
  reduceMotion,
  onNext,
}: {
  state: AxisOnboardingState;
  setState: Dispatch<SetStateAction<AxisOnboardingState>>;
  reduceMotion: boolean;
  onNext: () => void;
}) {
  const [custom, setCustom] = useState("");
  const root = state.root;
  const used = useMemo(() => new Set(root.items.filter((item) => !item.isCustom).map((item) => item.id)), [root.items]);
  const glow = glowAmount(root.items.length);
  const ready = root.items.length >= ROOT_PLACE_MIN;
  const hint =
    root.items.length < ROOT_PLACE_MIN
      ? `あと${ROOT_PLACE_MIN - root.items.length}つ置くと、進めます。`
      : "置いたものは、動かせます。";

  const placeItem = (item: RootItem) => {
    setState((s) =>
      touchRoot(withRootScreen(s, "place"), {
        ...s.root,
        items: [...s.root.items, item],
      }),
    );
  };

  const placeFragment = (id: string) => {
    const fragment = ROOT_FRAGMENT_BY_ID.get(id);
    if (!fragment || used.has(id)) return;
    const point = randomCanvasPoint(root.items);
    placeItem({ id: fragment.id, text: fragment.label, isCustom: false, x: point.x, y: point.y });
  };

  const placeCustom = () => {
    const text = clipChars(custom.trim(), ROOT_CUSTOM_MAX);
    if (!text) return;
    const point = randomCanvasPoint(root.items);
    placeItem({
      id: `custom-${crypto.randomUUID()}`,
      text,
      isCustom: true,
      x: point.x,
      y: point.y,
    });
    setCustom("");
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <h1 className={`${SERIF} text-center text-[clamp(24px,6.4vw,30px)] font-medium leading-snug`}>
        {root.yearsAhead}年後の、ある1日。
      </h1>
      <div className="mt-3 flex justify-center gap-2">
        {YEARS.map((years) => {
          const selected = root.yearsAhead === years;
          return (
            <button
              key={years}
              type="button"
              onClick={() =>
                setState((s) => touchRoot(s, { ...s.root, yearsAhead: yearsAheadOf(years) }))
              }
              className="min-h-12 min-w-[4.75rem] rounded-full border px-3 text-[13px]"
              style={{
                borderColor: selected ? "var(--root-accent)" : "var(--root-line)",
                color: selected ? "var(--root-accent)" : "var(--root-text)",
              }}
            >
              {years}年後
            </button>
          );
        })}
      </div>

      <WordCanvas
        items={root.items}
        glow={glow}
        reduceMotion={reduceMotion}
        draggable
        onMove={(id, x, y) =>
          setState((s) =>
            touchRoot(s, {
              ...s.root,
              items: s.root.items.map((item) => (item.id === id ? { ...item, x, y } : item)),
            }),
          )
        }
        onRemove={(id) =>
          setState((s) =>
            touchRoot(s, {
              ...s.root,
              items: s.root.items.filter((item) => item.id !== id),
              keptIds: s.root.keptIds.filter((kept) => kept !== id),
            }),
          )
        }
      />

      <div className="mt-3 max-h-[20vh] overflow-y-auto">
        <div className="flex flex-wrap gap-2">
          {ROOT_FRAGMENTS.map((fragment) => {
            const taken = used.has(fragment.id);
            return (
              <button
                key={fragment.id}
                type="button"
                disabled={taken}
                onClick={() => placeFragment(fragment.id)}
                className="min-h-12 rounded-full border px-3 text-[13px] disabled:opacity-35"
                style={{ borderColor: "var(--root-line)", color: "var(--root-text)" }}
              >
                {fragment.label}
              </button>
            );
          })}
        </div>
      </div>

      <label className="mt-3 block text-[13px] text-[var(--root-muted)]">自分の言葉を置く</label>
      <div className="mt-1 flex items-center gap-2">
        <input
          value={custom}
          maxLength={ROOT_CUSTOM_MAX}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label="自分の言葉を置く"
          onChange={(e) => setCustom(clipChars(e.target.value, ROOT_CUSTOM_MAX))}
          className="min-h-12 min-w-0 flex-1 rounded-full border bg-transparent px-4 text-[15px] outline-none"
          style={{ borderColor: "var(--root-line)", color: "var(--root-text)" }}
        />
        <button
          type="button"
          onClick={placeCustom}
          className="min-h-12 shrink-0 rounded-full border px-4 text-[14px]"
          style={{ borderColor: "var(--root-line)" }}
        >
          置く
        </button>
      </div>

      <p className="mt-3 text-center text-[13px] text-[var(--root-muted)]">{hint}</p>
      <button
        type="button"
        disabled={!ready}
        onClick={onNext}
        className="mt-3 flex min-h-12 w-full items-center justify-center rounded-full text-[15px] font-semibold disabled:cursor-not-allowed"
        style={{
          backgroundColor: ready ? "var(--root-accent)" : "var(--root-disabled)",
          color: ready ? "#FFFFFF" : "var(--root-muted)",
        }}
      >
        これだけ残す
      </button>
    </div>
  );
}

function KeepScreen({
  state,
  setState,
  reduceMotion,
  onNext,
}: {
  state: AxisOnboardingState;
  setState: Dispatch<SetStateAction<AxisOnboardingState>>;
  reduceMotion: boolean;
  onNext: () => void;
}) {
  const kept = state.root.keptIds;
  const full = kept.length >= ROOT_KEEP_COUNT;
  const hint = full ? "この3つが、いまの本音。" : `あと${ROOT_KEEP_COUNT - kept.length}つ。`;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h1 className={`${SERIF} text-center text-[clamp(24px,6.4vw,30px)] font-medium leading-snug`}>外せないものを、3つ。</h1>
      <p className="mt-2 text-center text-[14px] text-[var(--root-muted)]">タップで残す。ほかは、手放す。</p>
      <WordCanvas
        items={state.root.items}
        glow={glowAmount(state.root.items.length)}
        reduceMotion={reduceMotion}
        keptIds={kept}
        fadeUnkept={full}
        onToggle={(id) =>
          setState((s) =>
            touchRoot(s, {
              ...s.root,
              keptIds: keepSelection(s.root.keptIds, id),
            }),
          )
        }
      />
      <p className="mt-3 text-center text-[13px] text-[var(--root-muted)]">{hint}</p>
      <button
        type="button"
        disabled={!full}
        onClick={() => {
          setState((s) => withRootScreen(touchRoot(s, discardUnkept(s.root)), "write"));
          onNext();
        }}
        className="mt-3 flex min-h-12 w-full items-center justify-center rounded-full text-[15px] font-semibold disabled:cursor-not-allowed"
        style={{
          backgroundColor: full ? "var(--root-accent)" : "var(--root-disabled)",
          color: full ? "#FFFFFF" : "var(--root-muted)",
        }}
      >
        残す
      </button>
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
  const words = keptWords(state.root);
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
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <p className={`${SERIF} text-center text-[20px] leading-relaxed`}>{words.join("・")}</p>
      <h1 className={`${SERIF} mt-5 text-center text-[clamp(24px,6.4vw,30px)] font-medium`}>夢を、一文に。</h1>
      <p className="mt-2 text-center text-[14px] text-[var(--root-muted)]">
        自分の言葉で書く。確定する前なら、何度でも書き直せます。
      </p>
      <textarea
        value={state.root.draftText}
        rows={4}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-label="一文"
        onChange={(e) => saveDraft(e.target.value)}
        className={`${SERIF} mt-5 min-h-[8.5rem] w-full resize-none rounded-2xl bg-white px-4 py-3 text-[18px] leading-relaxed text-[#1A1A1A] outline-none`}
      />
      <div className="mt-4 space-y-2">
        <CheckRow
          checked={state.root.checks.face}
          label="誰かの顔が浮かんでいる"
          onToggle={() =>
            setState((s) =>
              touchRoot(s, { ...s.root, checks: { ...s.root.checks, face: !s.root.checks.face } }),
            )
          }
        />
        <CheckRow
          checked={state.root.checks.noProduct}
          label="作るものの名前(アプリなど)は入っていない"
          onToggle={() =>
            setState((s) =>
              touchRoot(s, { ...s.root, checks: { ...s.root.checks, noProduct: !s.root.checks.noProduct } }),
            )
          }
        />
      </div>
      <button
        type="button"
        disabled={!ready}
        onClick={onNext}
        className="mt-5 flex min-h-12 w-full items-center justify-center rounded-full text-[15px] font-semibold disabled:cursor-not-allowed"
        style={{
          backgroundColor: ready ? "var(--root-accent)" : "var(--root-disabled)",
          color: ready ? "#FFFFFF" : "var(--root-muted)",
        }}
      >
        声に出す
      </button>
    </div>
  );
}

function CheckRow({ checked, label, onToggle }: { checked: boolean; label: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={checked}
      className="flex min-h-12 w-full items-center gap-3 rounded-xl border px-3 text-left text-[14px]"
      style={{
        borderColor: checked ? "var(--root-accent)" : "var(--root-line)",
        color: "var(--root-text)",
      }}
    >
      <span
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[12px]"
        style={{
          borderColor: checked ? "var(--root-accent)" : "var(--root-line)",
          backgroundColor: checked ? "var(--root-accent)" : "transparent",
          color: "#FFFFFF",
        }}
      >
        {checked ? "✓" : ""}
      </span>
      {label}
    </button>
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
      <p className="mt-4 text-[14px] text-[var(--root-muted)]">声に出して読む。</p>
      <button
        type="button"
        disabled={!ready}
        onClick={onNext}
        className="mt-8 flex min-h-12 w-full items-center justify-center rounded-full text-[15px] font-semibold disabled:cursor-not-allowed"
        style={{
          backgroundColor: ready ? "var(--root-accent)" : "var(--root-disabled)",
          color: ready ? "#FFFFFF" : "var(--root-muted)",
        }}
      >
        {ready ? "読んだ" : `読んだ（${left}）`}
      </button>
      <button
        type="button"
        onClick={onNext}
        className="mt-2 flex min-h-12 w-full items-center justify-center rounded-full border text-[15px]"
        style={{ borderColor: "var(--root-line)" }}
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
      <p className="mt-4 text-[14px] text-[var(--root-muted)]">名前を入れて、決める。</p>
      <input
        ref={inputRef}
        value={nickname}
        maxLength={ROOT_NICKNAME_MAX}
        autoComplete="nickname"
        aria-label="ニックネーム"
        onChange={(e) =>
          setState((s) => touchRoot(s, { ...s.root, nickname: clipChars(e.target.value, ROOT_NICKNAME_MAX) }))
        }
        className="mt-4 min-h-12 w-full rounded-full border bg-white px-4 text-center text-[16px] text-[#1A1A1A] outline-none"
        style={{ borderColor: "var(--root-line)" }}
      />
      <p className="mt-3 text-[13px] text-[var(--root-muted)]">確定すると、変更できません。</p>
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
}: {
  state: AxisOnboardingState;
  setState: Dispatch<SetStateAction<AxisOnboardingState>>;
  ownerId: string | null;
  onExit: () => void;
}) {
  const line = statementLine(state.why);
  const nickname = state.why?.nickname || state.root.nickname;
  const confirmedAt = state.why?.confirmedAt ? new Date(state.why.confirmedAt) : new Date();
  const dateLabel = confirmedAt.toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" });
  const mark = keptWords(state.root)[0] || line.slice(0, 8);

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
      <div
        className="relative w-full overflow-hidden rounded-3xl border px-5 py-8 text-center"
        style={{ borderColor: "var(--root-line)", backgroundColor: "var(--root-canvas)" }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24"
          style={{ background: "radial-gradient(ellipse at 50% 120%, rgba(238, 116, 48, 0.55), transparent 70%)" }}
        />
        <p className={`${SERIF} relative text-[clamp(22px,6vw,30px)] leading-relaxed`}>{line}</p>
        <p className="relative mt-5 text-[15px]">{nickname}</p>
        <p className="relative mt-1 text-[13px] text-[var(--root-muted)]">{dateLabel}</p>
      </div>
      <p className="mt-4 text-[13px] text-[var(--root-muted)]">確定済み。変更できません。</p>
      <button
        type="button"
        onClick={() => {
          const next = finishRoot(state, mark);
          saveAxisState(next, ownerId);
          setState(next);
          onExit();
        }}
        className="mt-6 flex min-h-12 w-full items-center justify-center rounded-full text-[15px] font-semibold text-white"
        style={{ backgroundColor: "var(--root-accent)" }}
      >
        閉じる
      </button>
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
      className="relative flex min-h-12 w-full items-center justify-center overflow-hidden rounded-full text-[15px] font-semibold text-white"
      style={{ backgroundColor: "var(--root-accent)", touchAction: "none" }}
    >
      <span
        aria-hidden
        className="absolute inset-y-0 left-0 bg-white/30"
        style={{
          width: `${Math.round(progress * 100)}%`,
          transition: reduceMotion || progress === 0 ? "none" : undefined,
        }}
      />
      <span className="relative">長押しで、決める</span>
    </button>
  );
}

function WordCanvas({
  items,
  glow,
  reduceMotion,
  draggable,
  keptIds,
  fadeUnkept,
  onMove,
  onRemove,
  onToggle,
}: {
  items: RootItem[];
  glow: number;
  reduceMotion: boolean;
  draggable?: boolean;
  keptIds?: string[];
  fadeUnkept?: boolean;
  onMove?: (id: string, x: number, y: number) => void;
  onRemove?: (id: string) => void;
  onToggle?: (id: string) => void;
}) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const pointFromEvent = (event: ReactPointerEvent, chip: HTMLElement) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const box = canvas.getBoundingClientRect();
    const chipBox = chip.getBoundingClientRect();
    const maxX = Math.max(0, box.width - chipBox.width);
    const maxY = Math.max(0, box.height - chipBox.height);
    const left = Math.min(maxX, Math.max(0, event.clientX - box.left - (drag.current?.dx ?? 0)));
    const top = Math.min(maxY, Math.max(0, event.clientY - box.top - (drag.current?.dy ?? 0)));
    return {
      x: maxX === 0 ? 0 : left / box.width,
      y: maxY === 0 ? 0 : top / box.height,
    };
  };

  return (
    <div
      ref={canvasRef}
      className="relative mt-4 min-h-[45dvh] flex-1 overflow-hidden rounded-2xl border"
      style={{
        borderColor: "var(--root-line)",
        backgroundColor: "var(--root-canvas)",
        touchAction: draggable ? "none" : "manipulation",
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3"
        style={{
          opacity: glow,
          transition: reduceMotion ? "none" : "opacity 600ms ease",
          background: "radial-gradient(ellipse at 50% 120%, rgba(238, 142, 72, 0.72), rgba(238, 116, 48, 0.18) 42%, transparent 70%)",
        }}
      />
      {items.map((item) => {
        const kept = keptIds?.includes(item.id) ?? false;
        const faded = Boolean(fadeUnkept && keptIds && !kept);
        return (
          <div
            key={item.id}
            className="absolute max-w-[70%]"
            style={{
              left: `min(${item.x * 100}%, calc(100% - 7.5rem))`,
              top: `min(${item.y * 100}%, calc(100% - 3.25rem))`,
              opacity: faded ? 0.22 : 1,
              transition: reduceMotion ? "none" : "opacity 600ms ease",
            }}
          >
            <div
              role={onToggle ? "button" : undefined}
              tabIndex={onToggle ? 0 : undefined}
              onClick={onToggle ? () => onToggle(item.id) : undefined}
              onKeyDown={
                onToggle
                  ? (event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        onToggle(item.id);
                      }
                    }
                  : undefined
              }
              onPointerDown={
                draggable
                  ? (event) => {
                      if ((event.target as HTMLElement).closest("[data-remove]")) return;
                      const chip = event.currentTarget;
                      const chipBox = chip.getBoundingClientRect();
                      drag.current = {
                        id: item.id,
                        dx: event.clientX - chipBox.left,
                        dy: event.clientY - chipBox.top,
                      };
                      chip.setPointerCapture(event.pointerId);
                    }
                  : undefined
              }
              onPointerMove={
                draggable
                  ? (event) => {
                      if (!drag.current || drag.current.id !== item.id) return;
                      const next = pointFromEvent(event, event.currentTarget);
                      if (next) onMove?.(item.id, next.x, next.y);
                    }
                  : undefined
              }
              onPointerUp={draggable ? () => { drag.current = null; } : undefined}
              onPointerCancel={draggable ? () => { drag.current = null; } : undefined}
              className={`relative inline-flex min-h-12 items-center rounded-full border px-3 pr-10 text-[14px] ${
                item.isCustom ? "border-dashed" : ""
              }`}
              style={{
                borderColor: kept ? "var(--root-accent)" : item.isCustom ? "var(--root-custom)" : "var(--root-line)",
                color: item.isCustom ? "var(--root-custom)" : "var(--root-text)",
                backgroundColor: "rgba(16, 22, 43, 0.72)",
                touchAction: "none",
                cursor: draggable ? "grab" : onToggle ? "pointer" : "default",
              }}
            >
              {item.text}
              {onRemove ? (
                <button
                  type="button"
                  data-remove="true"
                  aria-label={`${item.text}を外す`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onRemove(item.id);
                  }}
                  className="absolute right-0 top-1/2 inline-flex h-12 w-10 -translate-y-1/2 items-center justify-center text-[16px]"
                >
                  ×
                </button>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

