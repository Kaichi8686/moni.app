"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { MyBookPlan } from "@/lib/mybook/myBookPlans";
import { MYBOOK_MOOD_OPTIONS, type MyBookEntry } from "@/lib/mybook/types";

type Props = {
  entries: MyBookEntry[];
  plans: MyBookPlan[];
  today: string;
  onOpenEntry: (id: string) => void;
  onAddPlan: (plan: Omit<MyBookPlan, "id">) => Promise<void> | void;
  onDeletePlan: (id: string) => Promise<void> | void;
};

const pad = (n: number) => String(n).padStart(2, "0");

export function MyBookCalendar({ entries, plans, today, onOpenEntry, onAddPlan, onDeletePlan }: Props) {
  const { tx } = useI18n();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [saving, setSaving] = useState(false);

  const entryByDate = useMemo(() => new Map(entries.map((e) => [e.entryDate, e])), [entries]);
  const plansByDate = useMemo(() => {
    const m = new Map<string, MyBookPlan[]>();
    for (const p of plans) m.set(p.planDate, [...(m.get(p.planDate) ?? []), p]);
    return m;
  }, [plans]);

  const [y, mo] = month.split("-").map(Number);
  const firstDow = new Date(y, mo - 1, 1).getDay();
  const days = new Date(y, mo, 0).getDate();
  const cells: (string | null)[] = [
    ...Array<null>(firstDow).fill(null),
    ...Array.from({ length: days }, (_, i) => `${month}-${pad(i + 1)}`),
  ];

  function shiftMonth(delta: number) {
    const d = new Date(y, mo - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = title.trim();
    if (!t || saving) return;
    setSaving(true);
    try {
      await onAddPlan({ planDate: selected, planTime: time, title: t });
      setTitle("");
      setTime("");
    } finally {
      setSaving(false);
    }
  }

  const week = tx("日,月,火,水,木,金,土", "S,M,T,W,T,F,S").split(",");
  const dayPlans = plansByDate.get(selected) ?? [];
  const dayEntry = entryByDate.get(selected);
  const [, sm, sd] = selected.split("-").map(Number);

  return (
    <section className="mb2-cal" aria-label={tx("カレンダー", "Calendar")}>
      <div className="mb2-cal-head">
        <button type="button" className="mb2-nav" onClick={() => shiftMonth(-1)} aria-label={tx("前の月", "Previous month")}>
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <p className="mb2-cal-title">{tx(`${y}年${mo}月`, `${y}/${pad(mo)}`)}</p>
        <button type="button" className="mb2-nav" onClick={() => shiftMonth(1)} aria-label={tx("次の月", "Next month")}>
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>

      <div className="mb2-cal-grid" role="grid">
        {week.map((w, i) => (
          <span key={i} className={`mb2-cal-dow ${i === 0 ? "is-sun" : i === 6 ? "is-sat" : ""}`}>{w}</span>
        ))}
        {cells.map((date, i) => {
          if (!date) return <span key={`b${i}`} />;
          const entry = entryByDate.get(date);
          const mood = entry?.mood ? MYBOOK_MOOD_OPTIONS.find((o) => o.value === entry.mood)?.icon : null;
          const hasPlan = plansByDate.has(date);
          return (
            <button
              key={date}
              type="button"
              className={`mb2-cal-day ${date === selected ? "is-selected" : ""} ${date === today ? "is-today" : ""}`}
              aria-pressed={date === selected}
              aria-label={date}
              onClick={() => setSelected(date)}
            >
              <span className="mb2-cal-num">{Number(date.slice(8))}</span>
              <span className="mb2-cal-mark" aria-hidden>
                {mood ?? (entry ? "•" : "")}
              </span>
              {hasPlan ? <span className="mb2-cal-dot" aria-hidden /> : null}
            </button>
          );
        })}
      </div>

      <div className="mb2-cal-day-panel">
        <div className="mb2-cal-day-head">
          <p className="mb2-cal-day-title">{tx(`${sm}月${sd}日の予定`, `Plans for ${sm}/${sd}`)}</p>
          {dayEntry ? (
            <button type="button" className="mb2-cal-link" onClick={() => onOpenEntry(dayEntry.id)}>
              {tx("この日の日記を見る", "Open diary")}
            </button>
          ) : null}
        </div>
        {dayPlans.length ? (
          <ul className="mb2-plan-list">
            {dayPlans.map((p) => (
              <li key={p.id} className="mb2-plan">
                <span className="mb2-plan-time">{p.planTime || tx("終日", "All day")}</span>
                <span className="mb2-plan-title">{p.title}</span>
                <button type="button" className="mb2-plan-del" onClick={() => void onDeletePlan(p.id)} aria-label={tx(`「${p.title}」を削除`, `Delete ${p.title}`)}>
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb2-muted">{tx("予定はまだありません", "No plans yet")}</p>
        )}
        <form className="mb2-plan-form" onSubmit={submit}>
          <input type="time" className="mb2-plan-input mb2-plan-input-time" value={time} onChange={(e) => setTime(e.target.value)} aria-label={tx("時間", "Time")} />
          <input
            type="text"
            className="mb2-plan-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={tx("予定を追加", "Add a plan")}
            maxLength={100}
            aria-label={tx("予定", "Plan")}
          />
          <button type="submit" className="mb2-plan-add" disabled={!title.trim() || saving} aria-label={tx("追加", "Add")}>
            <Plus className="h-5 w-5" aria-hidden />
          </button>
        </form>
      </div>
    </section>
  );
}
