"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, PenLine } from "lucide-react";
import { AppBottomNav } from "@/components/AppBottomNav";
import { MyBookPageEditor } from "@/components/mybook/MyBookPageEditor";
import { MyBookView } from "@/components/mybook/MyBookView";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  deleteMyBookEntry,
  formatBookDate,
  loadMyBookEntries,
  todayKeyJapan,
} from "@/lib/mybook/myBookData";
import { addMyBookPlan, deleteMyBookPlan, loadMyBookPlans, type MyBookPlan } from "@/lib/mybook/myBookPlans";
import { MYBOOK_MOOD_OPTIONS, type MyBookEntry } from "@/lib/mybook/types";
import { supabase, supabaseEnabled } from "@/lib/supabase";

function moodIcon(mood: MyBookEntry["mood"]): string {
  if (!mood) return "📄";
  return MYBOOK_MOOD_OPTIONS.find((o) => o.value === mood)?.icon ?? "📄";
}

function moodLabel(mood: MyBookEntry["mood"], locale: "ja" | "en"): string {
  if (!mood) return "";
  const option = MYBOOK_MOOD_OPTIONS.find((o) => o.value === mood);
  if (!option) return "";
  return locale === "en" ? option.labelEn : option.label;
}

export function MyBookScreen() {
  const router = useRouter();
  const { tx, locale } = useI18n();
  const [userId, setUserId] = useState<string | null>(null);
  const [entries, setEntries] = useState<MyBookEntry[]>([]);
  const [plans, setPlans] = useState<MyBookPlan[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<MyBookEntry | null>(null);

  const untitled = tx("無題のページ", "Untitled page");

  const reload = useCallback(async (uid: string) => {
    if (!supabase) return;
    setLoading(true);
    setErr("");
    try {
      const [list, planList] = await Promise.all([loadMyBookEntries(supabase, uid), loadMyBookPlans(supabase, uid)]);
      setEntries(list);
      setPlans(planList);
      setSelectedId((prev) => {
        if (prev && list.some((e) => e.id === prev)) return prev;
        return list.at(-1)?.id ?? null;
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : tx("読み込みに失敗しました", "Failed to load"));
    } finally {
      setLoading(false);
    }
  }, [tx]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (cancelled) return;
      const uid = session?.user.id ?? null;
      setUserId(uid);
      if (uid) void reload(uid);
      else {
        setEntries([]);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [reload]);

  const selectedIndex = useMemo(
    () => entries.findIndex((e) => e.id === selectedId),
    [entries, selectedId],
  );

  const selected = selectedIndex >= 0 ? entries[selectedIndex] : null;

  const todayEntry = useMemo(() => entries.find((e) => e.entryDate === todayKeyJapan()) ?? null, [entries]);

  function openEditor(entry?: MyBookEntry | null) {
    setEditTarget(entry ?? todayEntry);
    setEditorOpen(true);
  }

  function selectByOffset(offset: number) {
    if (selectedIndex < 0) return;
    const next = selectedIndex + offset;
    if (next >= 0 && next < entries.length) {
      setSelectedId(entries[next].id);
    }
  }

  async function handleDelete(entry: MyBookEntry) {
    if (!supabase || !userId) return;
    const pageName = entry.title || formatBookDate(entry.entryDate);
    if (
      !window.confirm(
        tx(`「${pageName}」のページを削除しますか？`, `Delete the page “${pageName}”?`),
      )
    )
      return;
    try {
      await deleteMyBookEntry(supabase, userId, entry.id);
      await reload(userId);
    } catch (e) {
      setErr(e instanceof Error ? e.message : tx("削除に失敗しました", "Failed to delete"));
    }
  }

  if (!supabaseEnabled) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 text-center text-sm text-gray-600">
        {tx("Supabase 未接続です", "Supabase is not connected")}
      </div>
    );
  }

  if (!userId && !loading) {
    return (
      <div className="mybook-shell pb-bottom-nav">
        <header className="mybook-header">
          <h1 className="mybook-title">{tx("マイブック", "My Book")}</h1>
        </header>
        <div className="mybook-inset py-16 text-center">
          <p className="text-sm text-amber-900/80">{tx("日記を書くにはログインが必要です。", "Log in to write in your journal.")}</p>
          <Link href="/login" className="mybook-btn-primary mt-4 inline-flex items-center">
            {tx("ログイン", "Log in")}
          </Link>
        </div>
        <AppBottomNav />
      </div>
    );
  }

  return (
    <div className="mybook-shell pb-bottom-nav">
      <header className="mybook-header">
        <button type="button" className="mybook-back" onClick={() => router.back()} aria-label={tx("戻る", "Back")}>
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <h1 className="mybook-title">{tx("マイブック", "My Book")}</h1>
          <p className="mb2-ornament" aria-hidden>── ◆ ──</p>
        </div>
        <button
          type="button"
          className="mybook-action"
          onClick={() => openEditor(todayEntry)}
          aria-label={tx("今日のページを書く", "Write today’s page")}
        >
          <PenLine className="h-4 w-4" aria-hidden />
        </button>
      </header>

      <div className="mybook-inset">
        {err ? <p className="mb-3 text-center text-sm text-rose-600">{err}</p> : null}

        {loading ? (
          <p className="py-16 text-center text-sm text-amber-900/70">{tx("本を開いています…", "Opening your book…")}</p>
        ) : (
          <MyBookView
            entries={entries}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onWrite={(entry) => openEditor(entry)}
            onDelete={(entry) => void handleDelete(entry)}
            plans={plans}
            onAddPlan={async (plan) => {
              if (!supabase || !userId) return;
              try {
                await addMyBookPlan(supabase, userId, plan);
                setPlans(await loadMyBookPlans(supabase, userId));
              } catch (e) {
                setErr(e instanceof Error ? e.message : tx("予定の保存に失敗しました", "Failed to save plan"));
              }
            }}
            onDeletePlan={async (id) => {
              if (!supabase || !userId) return;
              try {
                await deleteMyBookPlan(supabase, userId, id);
                setPlans((prev) => prev.filter((p) => p.id !== id));
              } catch (e) {
                setErr(e instanceof Error ? e.message : tx("予定の削除に失敗しました", "Failed to delete plan"));
              }
            }}
          />
        )}
      </div>

      {editorOpen && userId ? (
        <MyBookPageEditor
          userId={userId}
          initial={editTarget}
          defaultDate={todayKeyJapan()}
          onClose={() => setEditorOpen(false)}
          onSaved={() => {
            setEditorOpen(false);
            void reload(userId);
          }}
        />
      ) : null}

      <AppBottomNav />
    </div>
  );
}
