"use client";

import { useState } from "react";
import { Check, Star } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { STARTER_SQUARES, type StarterSquare, type StarterSquareState } from "@/lib/projects/starterRoad";

type AskSquare = Exclude<StarterSquare, "step">;

type Props = {
  projectName: string;
  states: Record<StarterSquare, StarterSquareState>;
  /** すでに書いてある内容（マスの下に出し、書き直すときの初期値にする） */
  values: Record<AskSquare, string>;
  /** 最初の一歩を決められる状態か（権限の読み込み中は押せない） */
  stepReady: boolean;
  onSave: (square: AskSquare, value: string) => Promise<void>;
  onSkip: (square: AskSquare) => Promise<void>;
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
export function StarterRoad({ projectName, states, values, stepReady, onSave, onSkip, onDecideStep }: Props) {
  const { tx } = useI18n();
  const [asking, setAsking] = useState<AskSquare | null>(null);

  const labels: Record<StarterSquare, { title: string; note: string }> = {
    idea: { title: tx("やりたいことを一言で", "Your idea in a few words"), note: tx("ざっくりでOK", "Rough is fine") },
    goal: { title: tx("どこまで行きたい？", "How far do you want to go?"), note: tx("近いものを選ぶだけ", "Just pick the closest") },
    who: { title: tx("誰に喜んでほしい？", "Who do you want to make happy?"), note: tx("思い浮かぶ人を選ぶ", "Pick who comes to mind") },
    step: { title: tx("最初の一歩を決める", "Decide your first step"), note: tx("候補から選べます", "You can pick from ideas") },
  };
  const left = STARTER_SQUARES.filter((square) => states[square] === "current" || states[square] === "todo").length;
  const started = left < STARTER_SQUARES.length;

  function open(square: StarterSquare) {
    if (square === "step") onDecideStep();
    else setAsking(square);
  }

  return (
    <section>
      <h2 className="text-[26px] font-black leading-snug text-[#202124]">
        {!started ? (
          <>
            <span className="line-clamp-2 break-words">{projectName}</span>
            {tx("始めよう！", "Let’s start!")}
          </>
        ) : left === 1 ? (
          tx("準備できた！あとは動くだけ", "You’re ready to move!")
        ) : (
          tx(`いい調子！あと${left}つ`, `Nice! ${left} to go`)
        )}
      </h2>
      <p className="mt-1.5 text-[14px] text-[#5F6368]">
        {tx("上から順に押していくだけ。", "Just press them from the top.")}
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
                {current ? (
                  <span className="absolute left-1/2 top-[calc(50%+2.5px)] h-[76px] w-[76px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[4px] border-[#FFD84D]" />
                ) : null}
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
        <StarterAskSheet
          key={asking}
          square={asking}
          title={labels[asking].title}
          initial={values[asking]}
          onClose={() => setAsking(null)}
          onSave={async (value) => {
            await onSave(asking, value);
            setAsking(null);
          }}
          onSkip={async () => {
            await onSkip(asking);
            setAsking(null);
          }}
        />
      ) : null}
    </section>
  );
}

function StarterAskSheet({
  square,
  title,
  initial,
  onClose,
  onSave,
  onSkip,
}: {
  square: AskSquare;
  title: string;
  initial: string;
  onClose: () => void;
  onSave: (value: string) => Promise<void>;
  onSkip: () => Promise<void>;
}) {
  const { tx } = useI18n();
  const options = (square === "goal" ? GOALS : square === "who" ? WHO : []).map(([ja, en]) => tx(ja, en));
  const [text, setText] = useState(initial);
  const [writing, setWriting] = useState(options.length === 0 || Boolean(initial && !options.includes(initial)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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

  return (
    // 自分で書いている途中は、外側を押しても消えないようにする
    <MissionSheet
      labelledBy="starter-ask-title"
      onClose={onClose}
      locked={busy || (writing && text.trim() !== initial.trim())}
    >
      <h2 id="starter-ask-title" className="mt-5 text-[23px] font-black leading-snug text-[#202124]">
        {title}
      </h2>
      <p className="mt-1.5 text-[13px] text-[#5F6368]">{tx("あとでいつでも変えられます。", "You can change it any time.")}</p>
      {options.length > 0 ? (
        <div className="mt-5 flex flex-wrap gap-2.5">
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
                className={`min-h-11 rounded-full border-2 px-4 text-[14px] font-bold active:scale-[0.98] ${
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
            className={`min-h-11 rounded-full border-2 px-4 text-[14px] font-bold active:scale-[0.98] ${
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
          rows={2}
          disabled={busy}
          placeholder={placeholder}
          onChange={(event) => setText(event.target.value)}
          className="mt-4 w-full resize-none rounded-2xl border border-orange-200 bg-white px-3.5 py-3 text-base leading-relaxed text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-orange-300 focus:ring-2 focus:ring-orange-100 disabled:opacity-60"
        />
      ) : null}
      {error ? (
        <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-700" role="alert">
          {error}
        </p>
      ) : null}
      <DuoButton fullWidth className="mt-6" disabled={busy || !text.trim()} onClick={() => void run(() => onSave(text.trim()))}>
        {busy ? tx("保存中…", "Saving…") : tx("できた！", "Done!")}
      </DuoButton>
      <button
        type="button"
        disabled={busy}
        onClick={() => void (initial ? onClose() : run(onSkip))}
        className="mt-2.5 min-h-11 w-full text-[14px] font-semibold text-[#5f6368] active:opacity-60 disabled:opacity-40"
      >
        {initial ? tx("変えない", "Keep as is") : tx("あとで決める", "Decide later")}
      </button>
    </MissionSheet>
  );
}
