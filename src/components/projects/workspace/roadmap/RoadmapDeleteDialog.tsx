"use client";

import { useEffect, useState } from "react";
import { SheetConfirm } from "@/components/projects/workspace/SheetConfirm";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  title: string;
  note: string;
  onClose: () => void;
  onDelete: () => Promise<void>;
};

/** カードの削除ボタンを押したときの確認。出している間だけマウントする */
export function RoadmapDeleteDialog({ title, note, onClose, onDelete }: Props) {
  const { tx } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  async function run() {
    setBusy(true);
    setError("");
    try {
      await onDelete();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("削除できませんでした", "Couldn’t delete"));
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center" role="presentation">
      <button
        type="button"
        tabIndex={-1}
        aria-label={tx("閉じる", "Close")}
        disabled={busy}
        onClick={onClose}
        className="roadmap-phase-sheet-backdrop-in absolute inset-0 border-0 bg-black/40"
      />
      <div className="roadmap-phase-sheet-panel-in relative z-10 w-full max-w-lg rounded-t-2xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:mx-4 sm:mb-4 sm:rounded-2xl">
        {error ? (
          <p role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        ) : null}
        <SheetConfirm
          message={tx(`「${title}」を削除する？`, `Delete “${title}”?`)}
          note={note}
          busy={busy}
          confirmLabel={busy ? tx("削除中…", "Deleting…") : tx("削除する", "Delete")}
          cancelLabel={tx("やめる", "Cancel")}
          onConfirm={() => void run()}
          onCancel={onClose}
        />
      </div>
    </div>
  );
}
