"use client";

type Props = {
  message: string;
  note?: string;
  confirmLabel: string;
  cancelLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** シートの下の欄に出す確認（削除・書きかけの破棄）。上に別の窓を重ねない */
export function SheetConfirm({ message, note, confirmLabel, cancelLabel, busy = false, onConfirm, onCancel }: Props) {
  return (
    <div role="alertdialog" aria-label={message}>
      <p className="text-[15px] font-bold leading-snug text-zinc-900">{message}</p>
      {note ? <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">{note}</p> : null}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          autoFocus
          disabled={busy}
          onClick={onCancel}
          className="min-h-[46px] flex-1 rounded-2xl border border-zinc-200 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-40"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className="min-h-[46px] flex-1 rounded-2xl bg-rose-600 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-40"
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}
