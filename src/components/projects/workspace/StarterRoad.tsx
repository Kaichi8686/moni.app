"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Check, Star } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { useSceneVeil } from "@/components/projects/workspace/SceneVeil";
import { StarterCelebration } from "@/components/projects/workspace/StarterCelebration";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { STARTER_SQUARES, type StarterSquare, type StarterSquareState } from "@/lib/projects/starterRoad";

type AskSquare = Exclude<StarterSquare, "step">;

type Props = {
  states: Record<StarterSquare, StarterSquareState>;
  /** すでに書いてある内容（マスの下に出し、書き直すときの初期値にする） */
  values: Record<AskSquare, string>;
  /** 最初の一歩を決められる状態か（権限の読み込み中は押せない） */
  stepReady: boolean;
  onSave: (square: AskSquare, value: string) => Promise<void>;
  onSkip: (square: AskSquare) => Promise<void>;
  /** 最初の一歩を決める画面を開く（画面の切り替えは呼び出し先が行う） */
  onDecideStep: () => void;
};

const GOALS: ReadonlyArray<readonly [string, string]> = [
  ["まわりの友達に見せられている", "I’ve shown it to my friends"],
  ["学校の人に使ってもらえている", "People at school are using it"],
  ["知らない人にも届いている", "It reaches people I don’t know"],
  ["お金を払ってくれる人がいる", "Someone is paying for it"],
];

const WHO: ReadonlyArray<readonly [string, string]> = [
  ["同世代の友達", "Friends my age"],
  ["クラスや部活の仲間", "Classmates or club mates"],
  ["学校の後輩", "Younger students"],
  ["家族", "My family"],
  ["地域の人", "People in my community"],
];

/**
 * はじめの道。空っぽの概要の代わりに、やることを順番に並べて、押していくだけで進められるようにする。
 * どのマスも先に押せて、質問は飛ばせる。
 */
export function StarterRoad({ states, values, stepReady, onSave, onSkip, onDecideStep }: Props) {
  const { tx } = useI18n();
  const [asking, setAsking] = useState<AskSquare | null>(null);
  /** できたマス。演出を出しているあいだだけ入る */
  const [cleared, setCleared] = useState<{ square: AskSquare; answer: string } | null>(null);
  /** 書きかけ。戻っても、もう一度開けば続きから書ける */
  const [drafts, setDrafts] = useState<Partial<Record<AskSquare, string>>>({});
  const { veil, runVeil } = useSceneVeil();

  const labels: Record<StarterSquare, { title: string; note: string }> = {
    idea: { title: tx("やりたいことを一言で", "Your idea in a few words"), note: tx("ざっくりでOK", "Rough is fine") },
    goal: { title: tx("どこまで行きたい？", "How far do you want to go?"), note: tx("近いものを選ぶだけ", "Just pick the closest") },
    who: { title: tx("誰に喜んでほしい？", "Who do you want to make happy?"), note: tx("思い浮かぶ人を選ぶ", "Pick who comes to mind") },
    step: { title: tx("最初の一歩を決める", "Decide your first step"), note: tx("候補から選べます", "You can pick from ideas") },
  };
  const clearedTitles: Record<AskSquare, string> = {
    idea: tx("いいね！\nやりたいことが決まった", "Nice! You know what you want to do"),
    goal: tx("行き先が決まった！", "You’ve got a destination!"),
    who: tx("喜ばせたい人が決まった！", "You know who it’s for!"),
  };
  const left = STARTER_SQUARES.filter((square) => states[square] === "current" || states[square] === "todo").length;
  const started = left < STARTER_SQUARES.length;

  function open(square: StarterSquare) {
    if (square === "step") onDecideStep();
    else runVeil(() => setAsking(square));
  }

  function close(square: AskSquare, text: string) {
    setDrafts((prev) => ({ ...prev, [square]: text }));
    runVeil(() => setAsking(null));
  }

  return (
    <section>
      <h2 className="text-[26px] font-black leading-snug text-[#202124]">
        {!started ? (
          tx("さあ、ここからスタート！", "Here’s where it starts!")
        ) : left === 1 ? (
          tx("準備できた！あとは動くだけ", "You’re ready to move!")
        ) : (
          tx(`いい調子！あと${left}つ`, `Nice! ${left} to go`)
        )}
      </h2>
      <p className="mt-1.5 text-[14px] text-[#5F6368]">
        {!started
          ? tx("4つ押すだけで始められます。", "Four taps and you’re off.")
          : tx("上から順に押していくだけ。", "Just press them from the top.")}
      </p>

      <ol className="mt-8">
        {STARTER_SQUARES.map((square, index) => {
          const state = states[square];
          const done = state === "done";
          const current = state === "current";
          const last = index === STARTER_SQUARES.length - 1;
          const disabled = square === "step" && !stepReady;
          const value = square === "step" ? "" : values[square];
          return (
            <li key={square} className="relative flex gap-4 pb-6">
              {last ? null : (
                <span
                  className={`absolute bottom-0 left-[24px] top-7 w-[5px] ${done ? "bg-[#FF9600]" : "bg-[#e9ebee]"}`}
                  aria-hidden
                />
              )}
              <span
                className={`relative grid h-[53px] w-[53px] shrink-0 place-items-center rounded-full text-[19px] font-black ${
                  done || current
                    ? "bg-[#FF9600] text-white shadow-[0_5px_0_#D97706]"
                    : "bg-[#e9ebee] text-[#80868b] shadow-[0_4px_0_#d5d8dc]"
                }`}
                aria-hidden
              >
                {/* 丸の下の厚み（5px）も含めた真ん中に、輪の中心を合わせる */}
                {current ? <span className="starter-ring" /> : null}
                {done ? (
                  <Check className="h-6 w-6" strokeWidth={3.5} />
                ) : last ? (
                  <Star className="h-6 w-6 fill-current" />
                ) : (
                  index + 1
                )}
              </span>
              {current ? (
                <div className="min-w-0 flex-1 rounded-[18px] border-2 border-[#FF9600] bg-[#FFF4E0] px-4 py-3.5 shadow-[0_4px_0_#F5C77E]">
                  <p className="text-[18px] font-extrabold leading-snug text-[#202124]">{labels[square].title}</p>
                  <p className="mt-0.5 text-[13px] text-[#5F6368]">{labels[square].note}</p>
                  <DuoButton fullWidth className="mt-3" disabled={disabled} onClick={() => open(square)}>
                    {tx("やる", "Go")}
                  </DuoButton>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => open(square)}
                  className="min-h-[53px] min-w-0 flex-1 text-left active:opacity-60"
                >
                  <span className={`block text-[16px] font-extrabold ${done ? "text-[#202124]" : "text-[#5F6368]"}`}>
                    {labels[square].title}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block break-words text-[13px] text-[#5F6368]">
                    {done && value ? value : state === "skipped" ? tx("あとで決める", "Later") : labels[square].note}
                  </span>
                </button>
              )}
            </li>
          );
        })}
      </ol>

      {asking ? (
        <StarterAskScreen
          key={asking}
          square={asking}
          title={labels[asking].title}
          saved={values[asking]}
          draft={drafts[asking]}
          onBack={(text) => close(asking, text)}
          onSave={async (value) => {
            const first = states[asking] !== "done";
            await onSave(asking, value);
            setDrafts((prev) => ({ ...prev, [asking]: undefined }));
            // 書き直しのときは、演出なしで戻る
            if (first) setCleared({ square: asking, answer: value });
            else runVeil(() => setAsking(null));
          }}
          onSkip={async () => {
            await onSkip(asking);
            runVeil(() => setAsking(null));
          }}
        />
      ) : null}
      {cleared ? (
        <StarterCelebration
          title={clearedTitles[cleared.square]}
          answer={cleared.answer}
          onDone={() =>
            runVeil(() => {
              setAsking(null);
              setCleared(null);
            })
          }
        />
      ) : null}
      {veil}
    </section>
  );
}

/** 1つの質問だけに集中する全画面。切り替えのベールは親が出す */
function StarterAskScreen({
  square,
  title,
  saved,
  draft,
  onBack,
  onSave,
  onSkip,
}: {
  square: AskSquare;
  title: string;
  /** 保存ずみの答え */
  saved: string;
  /** 前に戻ったときの書きかけ */
  draft?: string;
  onBack: (text: string) => void;
  onSave: (value: string) => Promise<void>;
  onSkip: () => Promise<void>;
}) {
  const { tx } = useI18n();
  const options = (square === "goal" ? GOALS : square === "who" ? WHO : []).map(([ja, en]) => tx(ja, en));
  const initial = draft || saved;
  const [text, setText] = useState(initial);
  const [writing, setWriting] = useState(options.length === 0 || Boolean(initial && !options.includes(initial)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const position = STARTER_SQUARES.indexOf(square);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.isComposing && !busy) onBack(text);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onBack, text]);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("保存に失敗しました", "Couldn’t save"));
      setBusy(false);
    }
  }

  const placeholder =
    square === "idea"
      ? tx("例：文化祭のお知らせが届くアプリをつくる", "e.g. An app that sends school festival news")
      : square === "goal"
        ? tx("例：文化祭までに、クラス全員が使えている", "e.g. My whole class uses it by the festival")
        : tx("例：行事をいつも見逃しちゃう子", "e.g. Someone who always misses events");

  return createPortal(
    <div
      className="fixed inset-0 z-[400] overflow-y-auto overscroll-contain bg-[#FFFCF8] bg-gradient-to-b from-orange-100/50 via-transparent to-orange-50/40"
      role="dialog"
      aria-modal
      aria-labelledby="starter-ask-title"
    >
      <div className="mx-auto w-full max-w-xl px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => onBack(text)}
            className="-ml-2.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-zinc-800 active:scale-95 active:bg-zinc-100 disabled:opacity-50"
            aria-label={tx("戻る", "Back")}
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={2.25} aria-hidden />
          </button>
          <div className="flex flex-1 gap-1.5" aria-hidden>
            {STARTER_SQUARES.map((item, index) => (
              <span
                key={item}
                className={`h-2 flex-1 rounded-full ${index <= position ? "bg-[#FF9600]" : "bg-[#F1E7DA]"}`}
              />
            ))}
          </div>
        </div>
        <h2 id="starter-ask-title" className="mt-9 text-[28px] font-black leading-snug text-[#202124]">
          {title}
        </h2>
        <p className="mt-2 text-[14px] text-[#5F6368]">{tx("あとでいつでも変えられます。", "You can change it any time.")}</p>
      {options.length > 0 ? (
        <div className="mt-7 flex flex-col gap-2.5">
          {options.map((option) => {
            const on = !writing && text === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={on}
                disabled={busy}
                onClick={() => {
                  setWriting(false);
                  setText(option);
                }}
                className={`min-h-[54px] w-full rounded-2xl border-2 px-4 py-2.5 text-left text-[16px] font-bold active:scale-[0.98] ${
                  on ? "border-[#FF9600] bg-[#FFF4E0] text-[#A85600]" : "border-[#eceef0] bg-white text-[#202124]"
                }`}
              >
                {option}
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={writing}
            disabled={busy}
            onClick={() => {
              if (!writing) setText("");
              setWriting(true);
            }}
            className={`min-h-[54px] w-full rounded-2xl border-2 px-4 py-2.5 text-left text-[16px] font-bold active:scale-[0.98] ${
              writing ? "border-[#FF9600] bg-[#FFF4E0] text-[#A85600]" : "border-[#eceef0] bg-white text-[#A85600]"
            }`}
          >
            {tx("自分の言葉で書く", "Write my own")}
          </button>
        </div>
      ) : null}
      {writing ? (
        <textarea
          autoFocus
          aria-labelledby="starter-ask-title"
          value={text}
          maxLength={200}
          rows={3}
          disabled={busy}
          placeholder={placeholder}
          onChange={(event) => setText(event.target.value)}
          className="mt-6 w-full resize-none rounded-2xl border border-orange-200 bg-white px-3.5 py-3 text-base leading-relaxed text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-orange-300 focus:ring-2 focus:ring-orange-100 disabled:opacity-60"
        />
      ) : null}
      {error ? (
        <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700" role="alert">
          {error}
        </p>
      ) : null}
      <DuoButton fullWidth className="mt-7" disabled={busy || !text.trim()} onClick={() => void run(() => onSave(text.trim()))}>
        {busy ? tx("保存中…", "Saving…") : tx("できた！", "Done!")}
      </DuoButton>
      <button
        type="button"
        disabled={busy}
        onClick={() => (saved ? onBack("") : void run(onSkip))}
        className="mt-2.5 min-h-11 w-full text-[14px] font-semibold text-[#5f6368] active:opacity-60 disabled:opacity-40"
      >
        {saved ? tx("変えない", "Keep as is") : tx("あとで決める", "Decide later")}
      </button>
      </div>
    </div>,
    document.body,
  );
}
