"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, Flag, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  open: boolean;
  /** ゴール（中間地点がそこから外れないよう上に出す） */
  goal?: string;
  onClose: () => void;
  /** 中間地点の文を保存する */
  onSubmit: (title: string) => Promise<void>;
};

const WHO: ReadonlyArray<readonly [string, string]> = [
  ["同世代の友達", "Friends my age"],
  ["クラスや部活の仲間", "Classmates or club mates"],
  ["学校の後輩", "Younger students"],
  ["地域の人", "People in my community"],
];

const KINDS: ReadonlyArray<{ ja: string; en: string; exJa: string; exEn: string }> = [
  {
    ja: "行動",
    en: "Actions",
    exJa: "自分のやりたいことを人に話せている",
    exEn: "can talk to others about what they want to do",
  },
  {
    ja: "気持ち",
    en: "Feelings",
    exJa: "やってみたいと思えている",
    exEn: "feel like giving it a try",
  },
  {
    ja: "状況",
    en: "Situation",
    exJa: "相談できる場所がある",
    exEn: "have somewhere to ask for help",
  },
];

const OTHER = -1;

/**
 * 中間地点を決める。AIは使わず、2つの質問に答えると1つの文になる。
 * 手段ではなく「誰が、どうなっている状態か」で書く。
 */
export function RoadmapWaypointCreateSheet({ open, goal, onClose, onSubmit }: Props) {
  const { tx } = useI18n();
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [whoIndex, setWhoIndex] = useState<number | null>(null);
  const [whoOther, setWhoOther] = useState("");
  const [kindIndex, setKindIndex] = useState<number | null>(null);
  const [detail, setDetail] = useState("");
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setClosing(false);
      setVisible(true);
      setStage(0);
      setWhoIndex(null);
      setWhoOther("");
      setKindIndex(null);
      setDetail("");
      setTitle("");
      setError("");
      return;
    }
    if (!open && visible) {
      setClosing(true);
      const t = window.setTimeout(() => {
        setVisible(false);
        setClosing(false);
      }, 220);
      return () => window.clearTimeout(t);
    }
    // visible は閉じアニメ用。open の変化だけで動かす
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const whoLabel =
    whoIndex === OTHER
      ? whoOther.trim()
      : whoIndex !== null && WHO[whoIndex]
        ? tx(WHO[whoIndex][0], WHO[whoIndex][1])
        : "";

  const next = () => {
    if (stage === 0) {
      if (whoIndex === null) {
        setError(tx("誰かを選んでください", "Pick who"));
        return;
      }
      if (whoIndex === OTHER && !whoOther.trim()) {
        setError(tx("誰かを入力してください", "Write who"));
        return;
      }
      setError("");
      setStage(1);
      return;
    }
    if (stage === 1) {
      if (kindIndex === null) {
        setError(tx("変化の種類を選んでください", "Pick the kind of change"));
        return;
      }
      const d = detail.trim();
      if (!d) {
        setError(tx("どんな状態か、ひとことで書いてください", "Describe the state in a few words"));
        return;
      }
      const sentence = tx(
        `${whoLabel}が、${d}${/状態$/.test(d) ? "" : "状態"}`,
        `${whoLabel}: ${d}`,
      );
      setTitle(sentence);
      setError("");
      setStage(2);
      return;
    }
    void save();
  };

  const save = async () => {
    const value = title.trim();
    if (!value) {
      setError(tx("中間地点を入力してください", "Write the waypoint"));
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSubmit(value);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("保存できませんでした", "Could not save"));
    } finally {
      setSaving(false);
    }
  };

  if (!visible) return null;

  const goalText = (goal ?? "").trim();
  const kind = kindIndex !== null ? KINDS[kindIndex] : null;
  const ctaLabel =
    stage === 2
      ? saving
        ? tx("保存しています…", "Saving…")
        : tx("この目印で進む", "Use this waypoint")
      : tx("次へ", "Next");

  return (
    <div
      className={`fixed inset-0 z-[210] flex items-end justify-center ${
        closing ? "roadmap-phase-sheet-root-out" : "roadmap-phase-sheet-root-in"
      }`}
      role="presentation"
    >
      <button
        type="button"
        className={`absolute inset-0 border-0 bg-black/40 ${
          closing ? "roadmap-phase-sheet-backdrop-out" : "roadmap-phase-sheet-backdrop-in"
        }`}
        aria-label={tx("閉じる", "Close")}
        onClick={onClose}
      />
      <div
        className={`relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-[0_-12px_40px_rgba(0,0,0,0.15)] sm:mx-4 sm:mb-4 sm:rounded-2xl ${
          closing ? "roadmap-phase-sheet-panel-out" : "roadmap-phase-sheet-panel-in"
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="roadmap-waypoint-create-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-zinc-200 sm:hidden" aria-hidden />
        <div className="flex shrink-0 items-center gap-2 px-4 pb-1 pt-3">
          {stage > 0 ? (
            <button
              type="button"
              onClick={() => {
                setError("");
                setStage((s) => (s === 2 ? 1 : 0));
              }}
              className="-ml-1 rounded-full p-1.5 text-zinc-500 hover:bg-zinc-100"
              aria-label={tx("戻る", "Back")}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          ) : null}
          <h2 id="roadmap-waypoint-create-title" className="flex-1 text-[13px] font-bold text-orange-700">
            {tx("中間地点を決める", "Set a waypoint")}
          </h2>
          <div className="flex items-center gap-1" aria-hidden>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-1.5 w-6 rounded-full"
                style={{ background: i <= stage ? "#C24A22" : "#E4E4E7" }}
              />
            ))}
          </div>
          <button
            type="button"
            className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100"
            onClick={onClose}
            aria-label={tx("閉じる", "Close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
          {goalText ? (
            <div className="border-b border-zinc-100 pb-3">
              <p className="text-[11px] font-semibold text-orange-600">{tx("ゴール", "Goal")}</p>
              <p className="mt-0.5 text-[14px] leading-relaxed text-zinc-800">{goalText}</p>
            </div>
          ) : null}

          {stage === 0 ? (
            <div className="pt-3">
              <p className="text-[11px] font-semibold text-zinc-400">{tx("質問 1/2", "Question 1/2")}</p>
              <p className="mt-1 text-[18px] font-semibold leading-snug text-zinc-950">
                {tx("ゴールに近づいた時、誰が変わっている？", "As you near the goal, who has changed?")}
              </p>
              <div className="mt-2">
                {WHO.map(([ja, en], i) => (
                  <button
                    key={ja}
                    type="button"
                    onClick={() => {
                      setWhoIndex(i);
                      setError("");
                    }}
                    className={`flex w-full items-center justify-between border-b border-zinc-100 py-3.5 text-left text-[15px] transition active:scale-[0.98] active:brightness-[0.85] ${
                      whoIndex === i ? "font-semibold text-orange-700" : "text-zinc-800"
                    }`}
                  >
                    {tx(ja, en)}
                    <span className={`text-orange-600 ${whoIndex === i ? "" : "invisible"}`} aria-hidden>
                      ✓
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setWhoIndex(OTHER);
                    setError("");
                  }}
                  className={`flex w-full items-center justify-between border-b border-zinc-100 py-3.5 text-left text-[15px] transition active:scale-[0.98] active:brightness-[0.85] ${
                    whoIndex === OTHER ? "font-semibold text-orange-700" : "text-zinc-800"
                  }`}
                >
                  {tx("ほかの人", "Someone else")}
                  <span className={`text-orange-600 ${whoIndex === OTHER ? "" : "invisible"}`} aria-hidden>
                    ✓
                  </span>
                </button>
              </div>
              {whoIndex === OTHER ? (
                <input
                  type="text"
                  value={whoOther}
                  onChange={(e) => {
                    setWhoOther(e.target.value);
                    setError("");
                  }}
                  placeholder={tx("たとえば、同じ悩みをもつ中学生", "e.g. Middle schoolers with the same worry")}
                  className="mt-3 min-h-[42px] w-full rounded-xl border border-zinc-200 px-3 text-[15px] outline-none focus:border-orange-400"
                />
              ) : null}
            </div>
          ) : null}

          {stage === 1 ? (
            <div className="pt-3">
              <p className="text-[11px] font-semibold text-zinc-400">{tx("質問 2/2", "Question 2/2")}</p>
              <p className="mt-1 text-[18px] font-semibold leading-snug text-zinc-950">
                {tx(`${whoLabel}の何が変わっている？`, `What has changed for ${whoLabel}?`)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {KINDS.map((k, i) => (
                  <button
                    key={k.ja}
                    type="button"
                    onClick={() => {
                      setKindIndex(i);
                      setError("");
                    }}
                    className={`rounded-full px-4 py-2 text-[14px] font-medium transition active:scale-[0.98] active:brightness-[0.85] ${
                      kindIndex === i ? "bg-orange-500 text-white" : "bg-zinc-100 text-zinc-800"
                    }`}
                  >
                    {tx(k.ja, k.en)}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={detail}
                onChange={(e) => {
                  setDetail(e.target.value);
                  setError("");
                }}
                placeholder={
                  kind
                    ? tx(`例：${kind.exJa}`, `e.g. ${kind.exEn}`)
                    : tx("種類を選ぶと、例が出ます", "Pick a kind to see an example")
                }
                className="mt-3 min-h-[42px] w-full rounded-xl border border-zinc-200 px-3 text-[15px] outline-none focus:border-orange-400"
              />
              <p className="mt-2 text-[12px] leading-relaxed text-zinc-500">
                {tx(
                  "思いつかなくても大丈夫。進めながら見直せます。",
                  "It’s okay if you’re not sure. You can review it as you go.",
                )}
              </p>
            </div>
          ) : null}

          {stage === 2 ? (
            <div className="pt-3">
              <p className="text-[18px] font-semibold leading-snug text-zinc-950">
                {tx("これが、いまの目印", "This is your waypoint for now")}
              </p>
              <div className="mt-3 flex items-start gap-2.5 border-y border-zinc-100 py-3">
                <Flag className="mt-1 h-5 w-5 shrink-0 text-orange-500" aria-hidden />
                <textarea
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setError("");
                  }}
                  rows={3}
                  className="min-w-0 flex-1 resize-none bg-transparent text-[16px] leading-relaxed text-zinc-900 outline-none"
                  aria-label={tx("中間地点", "Waypoint")}
                />
              </div>
              <p className="mt-3 text-[12px] leading-relaxed text-zinc-500">
                {tx(
                  "文は直接直せます。進めながら、いつでも見直せます。",
                  "You can edit the sentence directly, and review it any time as you go.",
                )}
              </p>
            </div>
          ) : null}

          {error ? <p className="mt-2 text-[12px] text-red-600">{error}</p> : null}
        </div>

        <div className="shrink-0 border-t border-zinc-100 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            onClick={next}
            disabled={saving}
            className="min-h-[46px] w-full rounded-xl bg-orange-500 text-[15px] font-semibold text-white transition hover:bg-orange-600 active:scale-[0.98] active:brightness-[0.85] disabled:opacity-60"
          >
            {ctaLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
