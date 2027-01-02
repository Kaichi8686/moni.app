"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Flame, MoreHorizontal, PenLine, Plus, Trash2, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { computeMyBookStats, countBodyChars, formatBookDate, todayKeyJapan } from "@/lib/mybook/myBookData";
import { MYBOOK_MOOD_OPTIONS, type MyBookEntry } from "@/lib/mybook/types";

function moodOption(mood: MyBookEntry["mood"]) {
  return mood ? MYBOOK_MOOD_OPTIONS.find((o) => o.value === mood) ?? null : null;
}

type Props = {
  entries: MyBookEntry[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onWrite: (entry: MyBookEntry | null) => void;
  onDelete: (entry: MyBookEntry) => void;
  today?: string;
};

export function MyBookView({ entries, selectedId, onSelect, onWrite, onDelete, today = todayKeyJapan() }: Props) {
  const { tx, locale } = useI18n();
  const untitled = tx("無題のページ", "Untitled page");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [turnDir, setTurnDir] = useState<"next" | "prev">("next");
  const stripRef = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);

  const stats = useMemo(() => computeMyBookStats(entries.map((e) => e.entryDate), today), [entries, today]);
  const todayEntry = useMemo(() => entries.find((e) => e.entryDate === today) ?? null, [entries, today]);
  const index = entries.findIndex((e) => e.id === selectedId);
  const selected = index >= 0 ? entries[index] : null;

  const byMonth = useMemo(() => {
    const groups = new Map<string, MyBookEntry[]>();
    for (const e of [...entries].reverse()) {
      const k = e.entryDate.slice(0, 7);
      groups.set(k, [...(groups.get(k) ?? []), e]);
    }
    return [...groups.entries()];
  }, [entries]);

  useEffect(() => {
    const el = stripRef.current?.querySelector<HTMLElement>("[aria-current='page']");
    el?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [selectedId]);

  function go(offset: number) {
    const next = index + offset;
    if (index < 0 || next < 0 || next >= entries.length) return;
    setTurnDir(offset > 0 ? "next" : "prev");
    setMenuOpen(false);
    onSelect(entries[next].id);
  }

  function pick(id: string) {
    const target = entries.findIndex((e) => e.id === id);
    setTurnDir(target >= index ? "next" : "prev");
    setMenuOpen(false);
    onSelect(id);
  }

  const mood = moodOption(selected?.mood ?? null);
  const chars = selected ? countBodyChars(selected.body) : 0;
  const minutes = Math.max(1, Math.round(chars / 450));

  return (
    <>
      {/* 今日のステータス */}
      <section className="mb2-stats" aria-label={tx("記録のようす", "Your progress")}>
        <div className="mb2-stat">
          <Flame className="mb2-stat-icon" aria-hidden />
          <span className="mb2-stat-num">{stats.streak}</span>
          <span className="mb2-stat-label">{tx("日連続", "day streak")}</span>
        </div>
        <div className="mb2-stat">
          <span className="mb2-stat-num">{stats.thisMonth}</span>
          <span className="mb2-stat-label">{tx("今月", "this month")}</span>
        </div>
        <div className="mb2-stat">
          <span className="mb2-stat-num">{stats.total}</span>
          <span className="mb2-stat-label">{tx("合計", "total")}</span>
        </div>
        <button
          type="button"
          className={`mb2-today ${stats.wroteToday ? "is-done" : ""}`}
          onClick={() => (todayEntry ? pick(todayEntry.id) : onWrite(null))}
        >
          {stats.wroteToday ? tx("今日は書きました ✓", "Written today ✓") : tx("今日のページを書く", "Write today")}
        </button>
      </section>

      <div className="mb2-book">
        {/* しおり帯（横スクロール目次） */}
        <div className="mb2-tabs">
          <div className="mb2-strip" ref={stripRef} role="list">
            {entries.map((e) => {
              const m = moodOption(e.mood);
              const [, mm, dd] = e.entryDate.split("-").map(Number);
              const active = e.id === selectedId;
              return (
                <button
                  key={e.id}
                  type="button"
                  role="listitem"
                  className={`mb2-chip ${active ? "is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  aria-label={`${formatBookDate(e.entryDate)} ${e.title || untitled}`}
                  onClick={() => pick(e.id)}
                >
                  <span aria-hidden className="mb2-chip-mood">{m?.icon ?? "·"}</span>
                  <span className="mb2-chip-date">{mm}/{dd}</span>
                </button>
              );
            })}
            {!todayEntry ? (
              <button type="button" className="mb2-chip mb2-chip-add" onClick={() => onWrite(null)} aria-label={tx("今日のページを追加", "Add today’s page")}>
                <Plus className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
          </div>
          <button type="button" className="mb2-toc-btn" onClick={() => setSheetOpen(true)}>
            <BookOpen className="h-4 w-4" aria-hidden />
            {tx("目次", "Contents")}
          </button>
        </div>

        {/* ページ */}
        <article
          key={selected?.id ?? "empty"}
          className="mb2-page"
          data-dir={turnDir}
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX.current == null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          }}
        >
          <span className="mb2-ribbon" aria-hidden />
          {selected ? (
            <>
              <header className="mb2-page-head">
                <p className="mb2-page-date">{formatBookDate(selected.entryDate)}</p>
                {mood ? (
                  <span className="mb2-hanko" title={locale === "en" ? mood.labelEn : mood.label}>
                    <span aria-hidden>{mood.icon}</span>
                    <span>{locale === "en" ? mood.labelEn : mood.label}</span>
                  </span>
                ) : null}
              </header>
              <h2 className="mb2-page-title">{selected.title.trim() || untitled}</h2>
              <div className="mb2-page-body">
                {selected.body.trim() ? (
                  <p>{selected.body}</p>
                ) : (
                  <p className="mb2-muted">{tx("本文はまだ空です。", "This page is still empty.")}</p>
                )}
              </div>
              <p className="mb2-page-count">
                {tx(`${chars.toLocaleString()}字 · 約${minutes}分`, `${chars.toLocaleString()} chars · ~${minutes} min`)}
              </p>

              <footer className="mb2-page-foot">
                <button type="button" className="mb2-nav" onClick={() => go(-1)} disabled={index <= 0} aria-label={tx("前のページ", "Previous page")}>
                  <ChevronLeft className="h-5 w-5" aria-hidden />
                </button>
                <span className="mb2-folio">
                  — {index + 1} / {entries.length} —
                </span>
                <button type="button" className="mb2-nav" onClick={() => go(1)} disabled={index >= entries.length - 1} aria-label={tx("次のページ", "Next page")}>
                  <ChevronRight className="h-5 w-5" aria-hidden />
                </button>
              </footer>

              <div className="mb2-actions">
                <div className="mb2-menu-wrap">
                  <button type="button" className="mb2-more" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)} aria-label={tx("その他", "More")}>
                    <MoreHorizontal className="h-5 w-5" aria-hidden />
                  </button>
                  {menuOpen ? (
                    <div className="mb2-menu" role="menu">
                      <button type="button" role="menuitem" className="mb2-menu-danger" onClick={() => { setMenuOpen(false); onDelete(selected); }}>
                        <Trash2 className="h-4 w-4" aria-hidden />
                        {tx("このページを削除", "Delete this page")}
                      </button>
                    </div>
                  ) : null}
                </div>
                <button type="button" className="mb2-pen" onClick={() => onWrite(selected)}>
                  <PenLine className="h-4 w-4" aria-hidden />
                  {tx("編集", "Edit")}
                </button>
              </div>
            </>
          ) : (
            <div className="mb2-empty">
              <p className="mb2-empty-title">{tx("最初の1ページを書こう", "Write your first page")}</p>
              <p className="mb2-muted">{tx("今日やったこと、考えたこと、明日やりたいことを自由に。", "What you did, what you thought, what you want to do tomorrow.")}</p>
              <button type="button" className="mybook-btn-primary mt-5" onClick={() => onWrite(null)}>
                {tx("今日のページを書く", "Write today’s page")}
              </button>
            </div>
          )}
        </article>
      </div>

      {/* 目次シート */}
      {sheetOpen ? (
        <div className="mb2-sheet-backdrop" onClick={() => setSheetOpen(false)}>
          <div className="mb2-sheet" role="dialog" aria-modal="true" aria-label={tx("目次", "Contents")} onClick={(e) => e.stopPropagation()}>
            <div className="mb2-sheet-head">
              <p className="mb2-sheet-title">{tx("目次", "Contents")}</p>
              <button type="button" className="mb2-nav" onClick={() => setSheetOpen(false)} aria-label={tx("閉じる", "Close")}>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <div className="mb2-sheet-body">
              {byMonth.map(([month, list]) => {
                const [y, m] = month.split("-").map(Number);
                return (
                  <section key={month}>
                    <p className="mb2-sheet-month">
                      {tx(`${y}年${m}月`, `${y}/${String(m).padStart(2, "0")}`)} · {tx(`${list.length}ページ`, `${list.length} pages`)}
                    </p>
                    <ul>
                      {list.map((e) => (
                        <li key={e.id}>
                          <button
                            type="button"
                            className={`mb2-sheet-item ${e.id === selectedId ? "is-active" : ""}`}
                            aria-current={e.id === selectedId ? "page" : undefined}
                            onClick={() => { pick(e.id); setSheetOpen(false); }}
                          >
                            <span aria-hidden className="text-lg">{moodOption(e.mood)?.icon ?? "📄"}</span>
                            <span className="min-w-0 flex-1">
                              <span className="mb2-sheet-item-title">{e.title.trim() || untitled}</span>
                              <span className="mb2-sheet-item-date">{formatBookDate(e.entryDate)}</span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
