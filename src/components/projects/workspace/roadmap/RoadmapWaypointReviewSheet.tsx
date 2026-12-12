"use client";

import { useEffect, useState } from "react";
import { Flag, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  open: boolean;
  waypointTitle: string;
  /** 叶えたいこと（中間地点がそこから外れないよう上に出す） */
  dreamStatement?: string;
  onClose: () => void;
  /** 書き直す（前の文は親が履歴に残す） */
  onRewrite: (title: string) => Promise<void>;
  /** 今の中間地点の手前に、もう1つ目印を置く */
  onInsertBefore: (title: string) => Promise<void>;
  /** 保存後「ステップを直す」 */
  onEditSteps: () => void;
};

type Mode = "rewrite" | "before";

/** 中間地点の見直し。書き直す／手前に置く → 今のステップの確認。 */
export function RoadmapWaypointReviewSheet({
  open,
  waypointTitle,
  dreamStatement,
  onClose,
  onRewrite,
  onInsertBefore,
  onEditSteps,
}: Props) {
  const { tx } = useI18n();
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [stage, setStage] = useState<"edit" | "checkSteps">("edit");
  const [mode, setMode] = useState<Mode>("rewrite");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setClosing(false);
      setVisible(true);
      setStage("edit");
      setMode("rewrite");
      setText(waypointTitle);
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
    // 開いた瞬間の中間地点の文で初期化する
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const chooseMode = (next: Mode) => {
    setMode(next);
    setError("");
    setText(next === "rewrite" ? waypointTitle : "");
  };

  const save = async () => {
    const value = text.trim();
    if (!value) {
      setError(tx("目印の文を書いてください", "Write the waypoint"));
      return;
    }
    if (mode === "rewrite" && value === waypointTitle.trim()) {
      onClose();
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (mode === "rewrite") await onRewrite(value);
      else await onInsertBefore(value);
      setStage("checkSteps");
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("保存できませんでした", "Could not save"));
    } finally {
      setSaving(false);
    }
  };

  if (!visible) return null;

  const dream = (dreamStatement ?? "").trim();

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
        className={`relative z-10 flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-[0_-12px_40px_rgba(0,0,0,0.15)] sm:mx-4 sm:mb-4 sm:rounded-2xl ${
          closing ? "roadmap-phase-sheet-panel-out" : "roadmap-phase-sheet-panel-in"
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="roadmap-waypoint-review-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-zinc-200 sm:hidden" aria-hidden />
        <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-1 pt-3">
          <h2 id="roadmap-waypoint-review-title" className="text-[13px] font-bold text-orange-700">
            {tx("中間地点を見直す", "Review the waypoint")}
          </h2>
          <button
            type="button"
            className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100"
            onClick={onClose}
            aria-label={tx("閉じる", "Close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {stage === "edit" ? (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
              {dream ? (
                <div className="border-b border-zinc-100 pb-3">
                  <p className="text-[11px] font-semibold text-orange-600">{tx("叶えたいこと", "What you want to make happen")}</p>
                  <p className="mt-0.5 text-[14px] leading-relaxed text-zinc-800">{dream}</p>
                </div>
              ) : null}

              <p className="mt-3 text-[16px] font-semibold leading-snug text-zinc-950">
                {tx("進めてみて、どうなっていたら近づいたと言えそう？", "Having tried it, what would show you’re getting closer?")}
              </p>

              <div className="mt-3 flex rounded-full bg-zinc-100 p-[3px]" role="tablist">
                {(
                  [
                    ["rewrite", tx("書き直す", "Rewrite")],
                    ["before", tx("手前にもう1つ置く", "Add one before")],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={mode === key}
                    onClick={() => chooseMode(key)}
                    className={`flex-1 rounded-full py-2 text-[13px] font-semibold transition ${
                      mode === key ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {mode === "before" ? (
                <div className="mt-3 flex items-start gap-2 text-[12px] text-zinc-500">
                  <Flag className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-400" aria-hidden />
                  <span>
                    {tx(`今の中間地点「${waypointTitle}」は残ります。`, `“${waypointTitle}” stays.`)}
                  </span>
                </div>
              ) : null}

              <textarea
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setError("");
                }}
                rows={3}
                placeholder={
                  mode === "rewrite"
                    ? tx("例：同世代の友達が、やりたいことを人に話せている状態", "e.g. Friends my age can talk about what they want to do")
                    : tx("例：クラスの5人が、やりたいことを話せている状態", "e.g. 5 classmates can talk about what they want to do")
                }
                className="mt-3 w-full resize-none rounded-xl border border-zinc-200 px-3 py-2.5 text-[15px] leading-relaxed outline-none focus:border-orange-400"
              />
              <p className="mt-1 text-[11px] text-zinc-400">
                {mode === "rewrite"
                  ? tx("前の目印は、履歴に残ります。", "The previous waypoint is kept in the history.")
                  : tx("近い目印から順に向かいます。", "You’ll head to the nearer waypoint first.")}
              </p>
              {error ? <p className="mt-1 text-[12px] text-red-600">{error}</p> : null}
            </div>
            <div className="shrink-0 border-t border-zinc-100 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving}
                className="min-h-[46px] w-full rounded-xl bg-orange-500 text-[15px] font-semibold text-white transition hover:bg-orange-600 active:scale-[0.98] active:brightness-[0.85] disabled:opacity-60"
              >
                {saving ? tx("保存しています…", "Saving…") : tx("この目印にする", "Use this waypoint")}
              </button>
            </div>
          </>
        ) : (
          <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
            <p className="text-[16px] font-semibold leading-snug text-zinc-950">
              {tx("今のステップは、新しい目印に向かってる？", "Do your current steps still head to the new waypoint?")}
            </p>
            <div className="mt-4 space-y-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] w-full rounded-xl bg-orange-500 text-[15px] font-semibold text-white transition hover:bg-orange-600 active:scale-[0.98] active:brightness-[0.85]"
              >
                {tx("このまま", "Keep them")}
              </button>
              <button
                type="button"
                onClick={onEditSteps}
                className="min-h-[46px] w-full rounded-xl border border-zinc-200 text-[15px] font-semibold text-zinc-700 transition hover:bg-zinc-50 active:scale-[0.98] active:brightness-[0.85]"
              >
                {tx("ステップを直す", "Edit the steps")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
