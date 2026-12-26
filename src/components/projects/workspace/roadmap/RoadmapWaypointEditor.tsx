"use client";

import { useState } from "react";
import { MapPin, Plus, Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { PhaseStatus } from "@/lib/roadmap/types";

export type EditableWaypoint = {
  id: string;
  title: string;
  goal?: string;
  status: PhaseStatus;
};

type Props = {
  waypoints: EditableWaypoint[];
  canEdit: boolean;
  busy?: boolean;
  onAdd: (title: string) => Promise<void>;
  onUpdateTitle: (id: string, title: string) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
};

/**
 * 編集画面用: 中間地点（到達状態）の追加・文言変更・削除。
 */
export function RoadmapWaypointEditor({
  waypoints,
  canEdit,
  busy = false,
  onAdd,
  onUpdateTitle,
  onRemove,
}: Props) {
  const { tx } = useI18n();
  const [draft, setDraft] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  async function handleAdd() {
    const title = draft.trim();
    if (!title || !canEdit || busy || adding) return;
    setAdding(true);
    setError("");
    try {
      await onAdd(title);
      setDraft("");
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("追加できませんでした", "Couldn’t add"));
    } finally {
      setAdding(false);
    }
  }

  async function handleBlurSave(id: string, title: string, original: string) {
    const next = title.trim();
    if (!canEdit || busy || savingId || next === original.trim()) return;
    if (!next) return;
    setSavingId(id);
    setError("");
    try {
      await onUpdateTitle(id, next);
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("保存できませんでした", "Couldn’t save"));
    } finally {
      setSavingId(null);
    }
  }

  async function handleRemove(id: string) {
    if (!canEdit || busy || savingId) return;
    setSavingId(id);
    setError("");
    try {
      await onRemove(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("削除できませんでした", "Couldn’t delete"));
    } finally {
      setSavingId(null);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-2">
        <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-orange-500" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-zinc-950">
            {tx("中間地点", "Waypoints")}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
            {tx(
              "ゴールへ向かう途中の「どうなっていたいか」だけ置きます。方法は書かず、地点のあいだは霧のままにします。",
              "Place arrival states on the way to the goal. Don’t write methods — keep the gaps foggy.",
            )}
          </p>
        </div>
      </div>

      <ul className="mt-4 space-y-2">
        {waypoints.map((wp, index) => (
          <li
            key={wp.id}
            className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50/80 px-3 py-2"
          >
            <span className="shrink-0 text-[11px] font-bold tabular-nums text-zinc-400">
              {index + 1}
            </span>
            <input
              defaultValue={wp.title}
              disabled={!canEdit || busy || savingId === wp.id}
              onBlur={(e) => void handleBlurSave(wp.id, e.target.value, wp.title)}
              placeholder={tx("〜な状態になっている", "…is in this state")}
              className="min-h-[40px] min-w-0 flex-1 rounded-lg border border-transparent bg-white px-2.5 text-sm text-zinc-900 outline-none focus:border-orange-300 disabled:opacity-60"
            />
            {canEdit ? (
              <button
                type="button"
                disabled={busy || savingId === wp.id}
                onClick={() => void handleRemove(wp.id)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                aria-label={tx("中間地点を削除", "Delete waypoint")}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
          </li>
        ))}
      </ul>

      {canEdit ? (
        <div className="mt-3 flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={busy || adding}
            placeholder={tx("例: 最初の反応を1件得ている", "e.g. Have one real reaction")}
            className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white px-3 text-sm outline-none focus:border-orange-400"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleAdd();
              }
            }}
          />
          <button
            type="button"
            disabled={busy || adding || !draft.trim()}
            onClick={() => void handleAdd()}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-orange-500 px-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            <Plus className="h-4 w-4" aria-hidden />
            {tx("追加", "Add")}
          </button>
        </div>
      ) : null}

      {error ? (
        <p className="mt-2 text-[13px] text-rose-600">{error}</p>
      ) : null}
    </section>
  );
}
