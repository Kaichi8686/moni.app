"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { SheetConfirm } from "@/components/projects/workspace/SheetConfirm";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  open: boolean;
  onClose: () => void;
  projectName: string;
  goal: string;
  problemMotivation: string;
  canEdit?: boolean;
  onSave?: (patch: { goal: string; problemMotivation: string }) => Promise<void>;
};

/** ゴールバナー押下後の詳細。編集可のときはシート内で直接直せる。 */
export function ProjectGoalDetailSheet({
  open,
  onClose,
  projectName,
  goal,
  problemMotivation,
  canEdit = false,
  onSave,
}: Props) {
  const { tx } = useI18n();
  const [goalDraft, setGoalDraft] = useState(goal);
  const [motivationDraft, setMotivationDraft] = useState(problemMotivation);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [discarding, setDiscarding] = useState(false);
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);

  const name = projectName.trim() || tx("プロジェクト", "Project");
  const editable = Boolean(canEdit && onSave);
  const title = editable
    ? tx("ゴールを編集", "Edit goal")
    : tx(`「${name}」の影響とゴール`, `Impact and goal of “${name}”`);
  const dirty =
    editable &&
    (goalDraft.trim() !== goal.trim() || motivationDraft.trim() !== problemMotivation.trim());

  useEffect(() => {
    if (!open) return;
    setGoalDraft(goal);
    setMotivationDraft(problemMotivation);
    setError("");
    setDiscarding(false);
    // 開いたときだけ取り込む（読み直しで書きかけが戻らないように）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (open) {
      setClosing(false);
      setVisible(true);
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
  }, [open, visible]);

  if (!visible) return null;
  if (!editable && !goal.trim()) return null;

  function requestClose() {
    if (busy) return;
    if (dirty) {
      setDiscarding(true);
      return;
    }
    onClose();
  }

  async function handleSave() {
    if (!onSave || !editable) return;
    const nextGoal = goalDraft.trim();
    const nextMotivation = motivationDraft.trim();
    // Why はあとで書けるので空でもよい。書いてあったものを空にはしない
    if (!nextGoal || (problemMotivation.trim() && !nextMotivation)) {
      setError(
        nextGoal
          ? tx("社会に与えたい影響を入力してください。", "Please fill in the impact you want to have.")
          : tx("ゴールを入力してください。", "Please write your goal."),
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSave({ goal: nextGoal, problemMotivation: nextMotivation });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("保存に失敗しました", "Couldn’t save"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={`fixed inset-0 z-[80] flex items-end justify-center ${
        closing ? "roadmap-phase-sheet-root-out" : "roadmap-phase-sheet-root-in"
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-goal-sheet-title"
    >
      <button
        type="button"
        className={`absolute inset-0 border-0 bg-black/40 ${
          closing ? "roadmap-phase-sheet-backdrop-out" : "roadmap-phase-sheet-backdrop-in"
        }`}
        aria-label={tx("閉じる", "Close")}
        onClick={requestClose}
      />
      <div
        className={`relative z-10 flex max-h-[min(92dvh,640px)] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:mx-4 sm:mb-4 sm:rounded-2xl ${
          closing ? "roadmap-phase-sheet-panel-out" : "roadmap-phase-sheet-panel-in"
        }`}
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-zinc-200 sm:hidden" aria-hidden />
        <div className="relative flex shrink-0 items-center justify-center border-b border-zinc-100 px-12 py-3">
          <h2
            id="project-goal-sheet-title"
            className="min-w-0 truncate text-center text-sm font-bold text-zinc-900"
          >
            {title}
          </h2>
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-zinc-500 hover:bg-zinc-100"
            onClick={requestClose}
            aria-label={tx("閉じる", "Close")}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className={`min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pt-5 ${
            editable
              ? "pb-5"
              : "text-center pb-[max(2rem,calc(env(safe-area-inset-bottom)+1.5rem))]"
          }`}
        >
          {editable ? (
            <>
              <div>
                <label htmlFor="project-goal-sheet-goal" className="block text-[14px] font-bold text-zinc-900">
                  {tx("このプロジェクトのゴール", "Project goal")}
                </label>
                <p id="project-goal-sheet-goal-hint" className="mt-0.5 text-[12px] leading-snug text-zinc-500">
                  {tx("いつまでに、何ができていたらうれしい？", "By when, and what would you love to have done?")}
                </p>
                <textarea
                  id="project-goal-sheet-goal"
                  aria-describedby="project-goal-sheet-goal-hint"
                  value={goalDraft}
                  onChange={(event) => {
                    setGoalDraft(event.target.value);
                    setError("");
                  }}
                  disabled={busy}
                  rows={3}
                  placeholder={tx(
                    "例: 文化祭までに、クラス全員が見られる告知アプリを公開する",
                    "e.g. Ship a notice app the whole class can use by the school festival",
                  )}
                  className="mt-2 w-full resize-none rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-[16px] font-semibold leading-relaxed text-zinc-900 outline-none [field-sizing:content] placeholder:text-zinc-400 focus:border-orange-400 disabled:opacity-60"
                />
              </div>
              <div>
                <label htmlFor="project-goal-sheet-motivation" className="block text-[14px] font-bold text-zinc-900">
                  {tx("社会にどのような影響を与えたいか", "The impact you want to have on society")}
                  {problemMotivation.trim() ? null : (
                    <span className="ml-1.5 text-[12px] font-normal text-zinc-500">
                      {tx("あとでもOK", "Can wait")}
                    </span>
                  )}
                </label>
                <textarea
                  id="project-goal-sheet-motivation"
                  value={motivationDraft}
                  onChange={(event) => {
                    setMotivationDraft(event.target.value);
                    setError("");
                  }}
                  disabled={busy}
                  rows={3}
                  placeholder={tx(
                    "例: 学校の行事を、だれも見逃さずに参加できる学校にしたい",
                    "e.g. Make school events something nobody misses",
                  )}
                  className="mt-2 w-full resize-none rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-[16px] leading-relaxed text-zinc-900 outline-none [field-sizing:content] placeholder:text-zinc-400 focus:border-orange-400 disabled:opacity-60"
                />
              </div>
            </>
          ) : (
            <>
              <div className="px-1 pb-2">
                <p className="text-[11px] font-semibold text-zinc-500">
                  {tx("社会にどのような影響を与えたいか", "The impact you want to have on society")}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-zinc-800">
                  {problemMotivation.trim() || "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-orange-100 bg-orange-50/70 p-5">
                <p className="text-[11px] font-bold tracking-wide text-orange-800">
                  {tx("このプロジェクトのゴール", "Project goal")}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-base font-semibold leading-relaxed text-zinc-900">
                  {goal.trim()}
                </p>
              </div>
            </>
          )}
        </div>

        {editable ? (
          <div className="flex shrink-0 flex-col gap-2 border-t border-zinc-100 bg-white p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {error ? (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-center text-[12px] text-rose-700" role="alert">
                {error}
              </p>
            ) : null}
            {discarding ? (
              <SheetConfirm
                message={tx("まだ保存していません", "You haven’t saved yet")}
                confirmLabel={tx("保存せずに閉じる", "Close without saving")}
                cancelLabel={tx("編集にもどる", "Keep editing")}
                onConfirm={onClose}
                onCancel={() => setDiscarding(false)}
              />
            ) : (
              <button
                type="button"
                disabled={busy || !dirty}
                onClick={() => void handleSave()}
                className="min-h-[48px] w-full rounded-2xl bg-orange-500 text-[15px] font-bold text-white hover:bg-orange-600 disabled:opacity-40"
              >
                {busy ? tx("保存中…", "Saving…") : tx("保存する", "Save")}
              </button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
