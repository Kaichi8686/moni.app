"use client";

import { useState } from "react";
import { addDays, format, nextMonday, set } from "date-fns";
import { Chips, Field, FIELD_CLASS, FormSheet } from "@/app/messages/_components/FormSheet";
import { formatDeadline } from "@/lib/messages/formatTime";
import type { ScheduledMessage } from "@/lib/messages/scheduled";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  draft: string;
  scheduled: ScheduledMessage[];
  onClose: () => void;
  /** editingId があれば既存の予約を変更する。失敗ならエラー文を返す */
  onSchedule: (content: string, iso: string, editingId: string | null) => Promise<string | null>;
  onSendNow: (id: string) => Promise<string | null>;
  onCancel: (id: string) => Promise<string | null>;
};

const at = (day: Date, hours: number) => set(day, { hours, minutes: 0, seconds: 0, milliseconds: 0 });
const toInput = (d: Date) => format(d, "yyyy-MM-dd'T'HH:mm");

export function ScheduleSendModal({ draft, scheduled, onClose, onSchedule, onSendNow, onCancel }: Props) {
  const { locale, tx } = useI18n();
  const [now] = useState(() => new Date());
  const [content, setContent] = useState(draft);
  const [when, setWhen] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const tomorrow = addDays(now, 1);
  const presets = [
    { date: at(now, 20), label: tx("今日 20:00", "Today 20:00") },
    { date: at(tomorrow, 8), label: tx("明日 8:00", "Tomorrow 8:00") },
    { date: at(tomorrow, 17), label: tx("明日 17:00", "Tomorrow 17:00") },
    { date: at(nextMonday(now), 8), label: tx("月曜 8:00", "Monday 8:00") },
  ]
    .filter((p) => p.date > now)
    .map((p) => ({ value: toInput(p.date), label: p.label }))
    .filter((p, i, all) => all.findIndex((x) => x.value === p.value) === i);

  const run = async (task: () => Promise<string | null>): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    setError("");
    const failure = await task();
    setBusy(false);
    setError(failure ?? "");
    return !failure;
  };

  const stopEditing = () => {
    setEditingId(null);
    setContent(draft);
    setWhen("");
  };

  const submit = async () => {
    const date = new Date(when);
    if (date <= new Date()) {
      setError(tx("これから先の時刻を選んでください", "Pick a time in the future"));
      return;
    }
    const wasEditing = editingId;
    const ok = await run(() => onSchedule(content.trim(), date.toISOString(), wasEditing));
    if (!ok) return;
    if (wasEditing) stopEditing();
    else onClose();
  };

  return (
    <FormSheet
      title={editingId ? tx("予約を変更", "Edit scheduled message") : tx("予定送信", "Schedule send")}
      submitLabel={
        when
          ? tx(`${formatDeadline(when, locale)} に送る`, `Send ${formatDeadline(when, locale)}`)
          : tx("送る日時を選んでください", "Pick a time")
      }
      canSubmit={content.trim().length > 0 && when.length > 0}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={() => void submit()}
    >
      <Field label={tx("メッセージ", "Message")}>
        <textarea
          className={`${FIELD_CLASS} resize-none`}
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={tx("送る内容", "What to send")}
          aria-label={tx("予約するメッセージ", "Message to schedule")}
        />
      </Field>
      <Field label={tx("送る日時", "When")}>
        <Chips options={presets} selected={[when]} onToggle={setWhen} />
        <input
          type="datetime-local"
          className={`${FIELD_CLASS} mt-2`}
          min={toInput(now)}
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          aria-label={tx("日時を指定", "Custom time")}
        />
      </Field>
      {editingId ? (
        <button type="button" onClick={stopEditing} className="h-10 text-sm font-semibold text-violet-600">
          {tx("変更をやめる", "Stop editing")}
        </button>
      ) : scheduled.length ? (
        <Field label={tx(`予約中（${scheduled.length}件）`, `Scheduled (${scheduled.length})`)}>
          <ul className="divide-y divide-zinc-100">
            {scheduled.map((m) => (
              <li key={m.id} className="py-2">
                <p className="text-[13px] font-semibold text-violet-600">{formatDeadline(m.scheduledAt, locale)}</p>
                <p className="mt-0.5 line-clamp-2 whitespace-pre-wrap text-[15px] text-zinc-900">{m.content}</p>
                <div className="-ml-2 flex text-sm font-medium text-zinc-600">
                  <button
                    type="button"
                    disabled={busy}
                    className="h-10 px-2"
                    onClick={() => {
                      setEditingId(m.id);
                      setContent(m.content);
                      setWhen(toInput(new Date(m.scheduledAt)));
                      setError("");
                    }}
                  >
                    {tx("変更", "Edit")}
                  </button>
                  <button type="button" disabled={busy} className="h-10 px-2" onClick={() => void run(() => onSendNow(m.id))}>
                    {tx("今すぐ送る", "Send now")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className="h-10 px-2 text-red-600"
                    onClick={() => void run(() => onCancel(m.id))}
                  >
                    {tx("取り消す", "Cancel")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Field>
      ) : null}
    </FormSheet>
  );
}
