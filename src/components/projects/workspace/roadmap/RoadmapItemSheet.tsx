"use client";

import { useEffect, useRef, useState } from "react";
import { Flag, Star, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

export type RoadmapItemKind = "step" | "waypoint";

export type RoadmapItemValues = {
  title: string;
  /** 到達の目印 */
  goal: string;
  /** メモ */
  description: string;
};

type Props = {
  kind: RoadmapItemKind;
  /** null のときは新しく作る */
  item: { title: string; goal?: string; description?: string } | null;
  /** 何番目か（1始まり） */
  number: number;
  /** どこへ向かうか（ステップ → 次の中間地点 or ゴール、中間地点 → ゴール） */
  toward?: { kind: "waypoint" | "goal"; title: string } | null;
  /** 閉じる動きが終わったあとに呼ぶ */
  onClose: () => void;
  onSave: (values: RoadmapItemValues) => Promise<void>;
};

const FIELD =
  "mt-2 w-full resize-none rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-[16px] leading-relaxed text-zinc-900 outline-none [field-sizing:content] placeholder:text-zinc-400 focus:border-orange-400 disabled:opacity-60";

/**
 * ステップと中間地点を作る・直すシート。どちらも同じ書き方（めざす状態＋到達の目印）にそろえる。
 * 下は保存ボタンだけ。バツで閉じると変更は保存しない。出している間だけマウントする。
 */
export function RoadmapItemSheet({ kind, item, number, toward, onClose, onSave }: Props) {
  const { tx } = useI18n();
  const isWaypoint = kind === "waypoint";
  const isNew = item === null;
  const [initial] = useState<RoadmapItemValues>(() => ({
    title: item?.title ?? "",
    goal: item?.goal ?? "",
    description: item?.description ?? "",
  }));
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [closing, setClosing] = useState(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(() => onCloseRef.current(), 220);
    return () => window.clearTimeout(timer);
  }, [closing]);

  const dirty =
    draft.title.trim() !== initial.title.trim() ||
    draft.goal.trim() !== initial.goal.trim() ||
    draft.description.trim() !== initial.description.trim();
  const canSave = Boolean(draft.title.trim()) && (isNew || dirty) && !saving;

  function requestClose() {
    if (saving) return;
    setClosing(true);
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing) return;
      requestClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError("");
    try {
      await onSave({
        title: draft.title.replace(/\s*\n\s*/g, " ").trim(),
        goal: draft.goal.trim(),
        description: draft.description.trim(),
      });
      setClosing(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("保存できませんでした", "Couldn’t save"));
    } finally {
      setSaving(false);
    }
  }

  function change(patch: Partial<RoadmapItemValues>) {
    setDraft((prev) => ({ ...prev, ...patch }));
    setError("");
  }

  const heading = isWaypoint
    ? isNew
      ? tx("中間地点を追加", "Add a waypoint")
      : tx(`中間地点 ${number}`, `Waypoint ${number}`)
    : isNew
      ? tx("ステップを追加", "Add a step")
      : tx(`ステップ ${number}`, `Step ${number}`);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="roadmap-item-sheet-title"
    >
      <button
        type="button"
        tabIndex={-1}
        className={`absolute inset-0 border-0 bg-black/40 ${
          closing ? "roadmap-phase-sheet-backdrop-out" : "roadmap-phase-sheet-backdrop-in"
        }`}
        aria-label={tx("閉じる", "Close")}
        // 書きかけのときは、外側に触れただけで消えないようにする
        onClick={() => {
          if (!dirty) requestClose();
        }}
      />
      <div
        className={`relative z-10 flex max-h-[min(92dvh,680px)] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-[0_-12px_40px_rgba(0,0,0,0.15)] sm:mx-4 sm:mb-4 sm:rounded-2xl ${
          closing ? "roadmap-phase-sheet-panel-out" : "roadmap-phase-sheet-panel-in"
        }`}
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-zinc-200 sm:hidden" aria-hidden />
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-zinc-100 py-2 pl-4 pr-2">
          <h2 id="roadmap-item-sheet-title" className="text-[15px] font-bold text-zinc-900">
            {heading}
          </h2>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100"
            onClick={requestClose}
            aria-label={tx("閉じる", "Close")}
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
          {toward ? (
            <p className="flex items-start gap-2 text-[13px] leading-relaxed text-zinc-600">
              {toward.kind === "goal" ? (
                <Star className="mt-[3px] h-4 w-4 shrink-0 text-[#FF9600]" aria-hidden />
              ) : (
                <Flag className="mt-[3px] h-4 w-4 shrink-0 text-[#FF9600]" aria-hidden />
              )}
              <span className="line-clamp-2 min-w-0">
                <span className="font-semibold text-zinc-800">
                  {toward.kind === "goal" ? tx("ゴール：", "Goal: ") : tx("次の中間地点：", "Next waypoint: ")}
                </span>
                {toward.title}
              </span>
            </p>
          ) : null}

          <div>
            <label htmlFor="roadmap-item-title" className="block text-[14px] font-bold text-zinc-900">
              {tx("めざす状態", "Where you want to be")}
            </label>
            <p id="roadmap-item-title-hint" className="mt-0.5 text-[12px] leading-snug text-zinc-500">
              {tx("やり方ではなく「〜している」「〜できている」で書く", "Write what will be true, not how you’ll do it")}
            </p>
            <textarea
              id="roadmap-item-title"
              aria-describedby="roadmap-item-title-hint"
              autoFocus={isNew}
              rows={2}
              value={draft.title}
              disabled={saving}
              onChange={(event) => change({ title: event.target.value })}
              placeholder={
                isWaypoint
                  ? tx("例：クラスの5人が、毎週アプリを使っている", "e.g. 5 classmates use the app every week")
                  : tx("例：最初の反応を1件もらえている", "e.g. We have our first real reaction")
              }
              className={`${FIELD} font-semibold`}
            />
          </div>

          <div>
            <label htmlFor="roadmap-item-goal" className="block text-[14px] font-bold text-zinc-900">
              {tx("到達の目印", "How you’ll know")}
              <span className="ml-1.5 text-[12px] font-normal text-zinc-500">{tx("任意", "Optional")}</span>
            </label>
            <p id="roadmap-item-goal-hint" className="mt-0.5 text-[12px] leading-snug text-zinc-500">
              {tx("何が起きたら「着いた」と言える？ 数や人で書くと迷わない", "What tells you you’ve arrived? Numbers and people help")}
            </p>
            <textarea
              id="roadmap-item-goal"
              aria-describedby="roadmap-item-goal-hint"
              rows={2}
              value={draft.goal}
              disabled={saving}
              onChange={(event) => change({ goal: event.target.value })}
              placeholder={tx("例：10人に話を聞けた", "e.g. Talked to 10 people")}
              className={FIELD}
            />
          </div>

          {/* 中間地点のメモは、概要側で見る場所がないので聞かない（前に書いたものは直せる） */}
          {!isWaypoint || initial.description ? (
            <div>
              <label htmlFor="roadmap-item-note" className="block text-[14px] font-bold text-zinc-900">
                {tx("メモ", "Notes")}
                <span className="ml-1.5 text-[12px] font-normal text-zinc-500">{tx("任意", "Optional")}</span>
              </label>
              <textarea
                id="roadmap-item-note"
                rows={3}
                value={draft.description}
                disabled={saving}
                onChange={(event) => change({ description: event.target.value })}
                placeholder={tx("やり方のアイデアや、気をつけたいこと", "Ideas for how, or things to watch for")}
                className={FIELD}
              />
            </div>
          ) : null}

        </div>

        <div className="shrink-0 border-t border-zinc-100 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {error ? (
            <p role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          ) : null}
          <button
            type="button"
            disabled={!canSave}
            onClick={() => void save()}
            className="min-h-[48px] w-full rounded-2xl bg-orange-500 text-[15px] font-bold text-white hover:bg-orange-600 disabled:opacity-40"
          >
            {saving ? tx("保存中…", "Saving…") : tx("保存する", "Save")}
          </button>
        </div>
      </div>
    </div>
  );
}
