"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Plus, Sparkles } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionSheet } from "@/components/projects/workspace/missions/MissionSheet";
import { MissionSizeChips } from "@/components/projects/workspace/missions/MissionSizeChips";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { fetchMissionIdeas, type MissionIdea, type MissionIdeaContext } from "@/lib/workspace/missionIdeas";
import type { MissionSize } from "@/lib/workspace/missionSize";

/** 最初から選んでおく数。1ステップにミッション3つくらいがちょうどいい */
const PRESELECT = 3;

type Row = { key: number; title: string; days: MissionSize; on: boolean; own: boolean };

type Props = {
  context: MissionIdeaContext;
  /** ステップを決めた直後 */
  justDecided: boolean;
  /** 1週間より長いミッションを分けるとき */
  splitTitle?: string;
  onClose: () => void;
  /** 1つ作れるたびに onCreated を呼ぶ（途中で失敗しても、作れた分を二重に作らないため） */
  onSubmit: (missions: MissionIdea[], onCreated: (index: number) => void) => Promise<void>;
};

/** ステップのために何をするかを、2日〜1週間のミッションに分けて決める */
export function MissionPlanSheet({ context, justDecided, splitTitle, onClose, onSubmit }: Props) {
  const { tx } = useI18n();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const nextKey = useRef(0);
  const seen = useRef<string[]>([]);
  const alive = useRef(true);
  const started = useRef(false);
  const focusKey = useRef<number | null>(null);

  const load = useCallback(
    async (first: boolean) => {
      setLoading(true);
      setNote("");
      try {
        const { ideas, offline } = await fetchMissionIdeas(context, { avoid: seen.current, splitTitle });
        if (!alive.current) return;
        if (ideas.length === 0) {
          setNote(tx("いまはほかの案が出せないみたい。自分で書いてみよう", "No more ideas right now. Try writing your own"));
          return;
        }
        seen.current = [...seen.current, ...ideas.map((idea) => idea.title)];
        if (offline) {
          setNote(
            tx(
              "AIが使えないので、よくある進め方を出しています。自由に書きかえてね",
              "AI is unavailable, so these are common ways to start. Edit them freely",
            ),
          );
        }
        // 選んだもの・自分で書いたものは残し、選んでいない案だけ入れかえる
        setRows((prev) => {
          const kept = prev.filter((row) => row.on || row.own);
          return [
            ...kept,
            ...ideas.map((idea, index) => ({
              key: nextKey.current++,
              ...idea,
              on: first && (Boolean(splitTitle) || index < PRESELECT),
              own: false,
            })),
          ];
        });
      } catch {
        if (alive.current) {
          setNote(tx("案を出せなかった。自分で書くか、もう一度ためしてね", "Couldn’t get ideas. Write your own or try again"));
        }
      } finally {
        if (alive.current) setLoading(false);
      }
    },
    [context, splitTitle, tx],
  );

  useEffect(() => {
    alive.current = true;
    if (!started.current) {
      started.current = true;
      void load(true);
    }
    return () => {
      alive.current = false;
    };
    // 開いたときに1回だけ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const picked = rows.filter((row) => row.on && row.title.trim());

  function patch(key: number, change: Partial<Row>) {
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...change } : row)));
  }

  function addOwn() {
    const key = nextKey.current++;
    focusKey.current = key;
    setRows((prev) => [...prev, { key, title: "", days: 2, on: true, own: true }]);
  }

  async function submit() {
    if (saving || picked.length === 0) return;
    setSaving(true);
    setError("");
    try {
      await onSubmit(
        picked.map(({ title, days }) => ({ title: title.trim(), days })),
        (index) => {
          const created = picked[index]?.key;
          setRows((prev) => prev.filter((row) => row.key !== created));
        },
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("ミッションを追加できませんでした", "Couldn’t add the missions"));
      setSaving(false);
    }
  }

  return (
    <MissionSheet labelledBy="mission-plan-title" onClose={onClose} locked={saving}>
      <p className="mt-4 text-[12px] font-bold text-[#C76F00]">
        {splitTitle
          ? tx("小さく分けよう", "Break it down")
          : justDecided
            ? tx("めざす状態が決まった", "Your next step is set")
            : tx("めざす状態", "Where you want to be")}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[16px] font-bold leading-snug text-[#5f6368]">
        「{splitTitle || context.stepTitle}」
      </p>
      <h2 id="mission-plan-title" className="mt-2.5 text-[21px] font-black leading-snug text-[#202124]">
        {splitTitle ? tx("何から終わらせる？", "What comes first?") : tx("そのために、何をする？", "What will get you there?")}
      </h2>
      <p className="mb-3 mt-0.5 text-[12px] text-[#5f6368]">
        {tx("2日〜1週間でできる大きさに分けよう", "Keep each one between 2 days and a week")}
      </p>

      <ul className="border-t border-[#eceef0]">
        {rows.map((row) => (
          <li key={row.key} className="border-b border-[#eceef0] py-1.5">
            <div className="flex items-start gap-1">
              <button
                type="button"
                role="checkbox"
                aria-checked={row.on}
                aria-label={row.title || tx("自分で書くミッション", "Your own mission")}
                onClick={() => patch(row.key, { on: !row.on })}
                className="-ml-2.5 inline-flex h-11 w-11 shrink-0 items-center justify-center"
              >
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-[8px] border-2 transition ${
                    row.on ? "border-[#FF9600] bg-[#FF9600] text-white" : "border-[#d5d8dc] bg-white"
                  }`}
                >
                  {row.on ? <Check className="h-3.5 w-3.5" strokeWidth={3.4} aria-hidden /> : null}
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <textarea
                  rows={1}
                  value={row.title}
                  ref={(el) => {
                    if (!el) return;
                    el.style.height = "auto";
                    el.style.height = `${el.scrollHeight}px`;
                    if (focusKey.current === row.key) {
                      focusKey.current = null;
                      el.focus();
                    }
                  }}
                  onChange={(event) =>
                    patch(row.key, { title: event.target.value.replace(/\n/g, ""), on: true, own: true })
                  }
                  maxLength={120}
                  placeholder={tx("例：友達3人に感想を聞く", "e.g. Ask 3 friends what they think")}
                  aria-label={tx("ミッションの名前", "Mission name")}
                  className={`block w-full resize-none overflow-hidden bg-transparent py-2.5 text-[16px] font-semibold leading-6 caret-[#FF9600] outline-none placeholder:font-medium placeholder:text-[#9aa0a6] ${
                    row.on ? "text-[#202124]" : "text-[#5f6368]"
                  }`}
                />
                {row.on ? (
                  <div className="flex gap-1.5 pb-2" role="group" aria-label={tx("かかる日数", "How long it takes")}>
                    <MissionSizeChips value={row.days} onChange={(days) => patch(row.key, { days })} />
                  </div>
                ) : null}
              </div>
            </div>
          </li>
        ))}
        {loading
          ? Array.from({ length: rows.length > 0 ? 1 : 3 }, (_, index) => (
              <li key={`loading-${index}`} className="flex items-center gap-3 border-b border-[#eceef0] py-4" aria-hidden>
                <span className="h-6 w-6 rounded-lg bg-[#eceef0] motion-safe:animate-pulse" />
                <span className="h-4 w-3/5 rounded bg-[#eceef0] motion-safe:animate-pulse" />
              </li>
            ))
          : null}
      </ul>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={addOwn}
          className="inline-flex min-h-12 items-center gap-1.5 text-[13px] font-bold text-[#C76F00] active:opacity-60"
        >
          <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden />
          {tx("自分で書く", "Write my own")}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={() => void load(false)}
          className="inline-flex min-h-12 items-center gap-1.5 text-[13px] font-semibold text-[#6F2BD9] active:opacity-60 disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" aria-hidden />
          {loading ? tx("考え中…", "Thinking…") : tx("ほかの案", "More ideas")}
        </button>
      </div>
      {note ? (
        <p className="pb-3 text-[12px] leading-relaxed text-[#5f6368]" role="status">
          {note}
        </p>
      ) : null}
      {error ? (
        <p className="pb-3 text-center text-[13px] font-bold text-[#d93025]" role="alert">
          {error}
        </p>
      ) : null}
      <DuoButton fullWidth disabled={saving || picked.length === 0} onClick={() => void submit()}>
        {saving
          ? tx("追加中…", "Adding…")
          : picked.length > 0
            ? tx(`この${picked.length}つをリストに入れる`, `Add ${picked.length === 1 ? "this one" : `these ${picked.length}`} to the list`)
            : tx("ミッションを選ぼう", "Pick a mission")}
      </DuoButton>
      <button
        type="button"
        disabled={saving}
        onClick={onClose}
        className="mt-2.5 min-h-11 w-full text-[14px] font-semibold text-[#5f6368] active:opacity-60"
      >
        {tx("あとで決める", "Later")}
      </button>
    </MissionSheet>
  );
}
