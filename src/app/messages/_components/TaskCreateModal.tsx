"use client";

import { useEffect, useState } from "react";
import { addDays, format } from "date-fns";
import { Plus, X } from "lucide-react";
import { Chips, Field, FIELD_CLASS, FormSheet } from "@/app/messages/_components/FormSheet";
import { useMyProjects } from "@/app/messages/_components/useMyProjects";
import { profileToSender } from "@/lib/messages/mappers";
import { supabase } from "@/lib/supabase";
import type { TaskCardMetadata } from "@/lib/types/messages";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  conversationId: string;
  userId: string;
  /** プロジェクトの会話なら、そのプロジェクトを最初から選ぶ */
  defaultProjectId?: string | null;
  onClose: () => void;
  /** 送信できなかったらエラー文を返す */
  onSubmit: (metadata: TaskCardMetadata) => Promise<string | null>;
};

type Person = { id: string; name: string };

export function TaskCreateModal({ conversationId, userId, defaultProjectId, onClose, onSubmit }: Props) {
  const { tx } = useI18n();
  const projects = useMyProjects(userId);
  const [members, setMembers] = useState<Person[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeIds, setAssigneeIds] = useState<string[]>([]);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [priority, setPriority] = useState("");
  const [items, setItems] = useState<Array<{ id: string; text: string; done: boolean }>>([]);
  const [pickedProject, setPickedProject] = useState(defaultProjectId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let cancelled = false;
    void (async () => {
      const { data: rows } = await client
        .from("conversation_members")
        .select("user_id")
        .eq("conversation_id", conversationId);
      const { data: profiles } = await client
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", (rows ?? []).map((r) => r.user_id as string));
      if (cancelled) return;
      const people = (profiles ?? []).map((p) => {
        const s = profileToSender(p);
        return { id: s.id, name: s.displayName };
      });
      setMembers(people.sort((a, b) => Number(b.id === userId) - Number(a.id === userId)));
    })();
    return () => {
      cancelled = true;
    };
  }, [conversationId, userId]);

  const project = projects?.find((p) => p.id === pickedProject);
  const today = new Date();
  const quickDates = [
    { value: format(today, "yyyy-MM-dd"), label: tx("今日", "Today") },
    { value: format(addDays(today, 1), "yyyy-MM-dd"), label: tx("明日", "Tomorrow") },
    { value: format(addDays(today, 7), "yyyy-MM-dd"), label: tx("1週間後", "In a week") },
  ];

  const submit = async () => {
    setBusy(true);
    setError("");
    const checklist = items.map((i) => ({ ...i, text: i.text.trim() })).filter((i) => i.text);
    const failure = await onSubmit({
      title: title.trim(),
      description: description.trim() || undefined,
      assignees: members.filter((m) => assigneeIds.includes(m.id)),
      due_date: date ? (time ? new Date(`${date}T${time}`).toISOString() : date) : undefined,
      priority: (priority || undefined) as TaskCardMetadata["priority"],
      checklist: checklist.length ? checklist : undefined,
      project_id: project?.id,
      project_name: project?.name,
      status: "created",
    });
    setBusy(false);
    if (failure) setError(failure);
  };

  return (
    <FormSheet
      title={tx("タスク", "Task")}
      submitLabel={tx("タスクを送る", "Send task")}
      canSubmit={title.trim().length > 0 && (!pickedProject || Boolean(project))}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={() => void submit()}
    >
      <Field label={tx("やること", "What needs doing?")}>
        <input
          className={FIELD_CLASS}
          value={title}
          maxLength={80}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={tx("例：ポスターを印刷する", "e.g. Print the posters")}
          aria-label={tx("やること", "What needs doing?")}
        />
        <textarea
          className={`${FIELD_CLASS} mt-2 resize-none`}
          rows={2}
          value={description}
          maxLength={400}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={tx("メモ（任意）", "Notes (optional)")}
          aria-label={tx("メモ", "Notes")}
        />
      </Field>
      <Field label={tx("担当（複数可）", "Assignees (choose any)")}>
        <Chips
          options={members.map((m) => ({ value: m.id, label: m.id === userId ? tx("自分", "Me") : m.name }))}
          selected={assigneeIds}
          onToggle={(id) => setAssigneeIds((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]))}
        />
        <p className="mt-2 text-[13px] text-zinc-500">
          {tx("選ばなければ、やれる人が自分で引き受けられます。", "Leave empty and anyone can pick it up.")}
        </p>
      </Field>
      <Field label={tx("期限", "Due")}>
        <Chips options={quickDates} selected={[date]} onToggle={(v) => setDate(date === v ? "" : v)} />
        <div className="mt-2 flex gap-2">
          <input
            type="date"
            className={`${FIELD_CLASS} min-w-0 flex-[3]`}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label={tx("期限の日付", "Due date")}
          />
          <input
            type="time"
            className={`${FIELD_CLASS} min-w-0 flex-[2] disabled:opacity-50`}
            value={time}
            disabled={!date}
            onChange={(e) => setTime(e.target.value)}
            aria-label={tx("期限の時刻", "Due time")}
          />
        </div>
      </Field>
      <Field label={tx("優先度", "Priority")}>
        <Chips
          options={[
            { value: "high", label: tx("高い", "High") },
            { value: "medium", label: tx("ふつう", "Medium") },
            { value: "low", label: tx("低い", "Low") },
          ]}
          selected={[priority]}
          onToggle={(v) => setPriority(priority === v ? "" : v)}
        />
      </Field>
      <Field label={tx("チェックリスト", "Checklist")}>
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={item.id} className="flex items-center gap-1">
              <input
                autoFocus
                className={FIELD_CLASS}
                value={item.text}
                maxLength={60}
                onChange={(e) =>
                  setItems((list) => list.map((x) => (x.id === item.id ? { ...x, text: e.target.value } : x)))
                }
                aria-label={tx(`項目 ${i + 1}`, `Item ${i + 1}`)}
              />
              <button
                type="button"
                onClick={() => setItems((list) => list.filter((x) => x.id !== item.id))}
                className="flex h-11 w-11 shrink-0 items-center justify-center text-zinc-400"
                aria-label={tx("項目を消す", "Remove item")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          ))}
          {items.length < 10 ? (
            <button
              type="button"
              onClick={() => setItems((list) => [...list, { id: crypto.randomUUID(), text: "", done: false }])}
              className="flex h-10 items-center gap-1.5 text-sm font-semibold text-violet-600"
            >
              <Plus className="h-5 w-5" aria-hidden />
              {tx("項目を追加", "Add item")}
            </button>
          ) : null}
        </div>
      </Field>
      <Field label={tx("登録先", "Save to")}>
        <Chips
          options={[
            { value: "", label: tx("このトークだけ", "This chat only") },
            ...(projects ?? []).map((p) => ({ value: p.id, label: p.name })),
          ]}
          selected={[pickedProject]}
          onToggle={setPickedProject}
        />
        {project ? (
          <p className="mt-2 text-[13px] text-zinc-500">
            {tx("プロジェクトのタスク一覧にも追加され、完了が連動します。", "Also added to the project's tasks, with completion kept in sync.")}
          </p>
        ) : null}
      </Field>
    </FormSheet>
  );
}
