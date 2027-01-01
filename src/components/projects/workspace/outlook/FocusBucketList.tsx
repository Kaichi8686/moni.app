"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { FocusItemSheet } from "@/components/projects/workspace/outlook/FocusItemSheet";
import { useFocusBuckets, type FocusListState } from "@/components/projects/workspace/outlook/useFocusList";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { FOCUS_LIMIT, FOCUS_TEXT_MAX, type FocusBucket, type FocusItem } from "@/lib/projects/focusList";

export function FocusCheckbox({ item, focus }: { item: FocusItem; focus: FocusListState }) {
  const { tx } = useI18n();
  const { canEdit } = useProjectWorkspace();
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={Boolean(item.doneAt)}
      aria-label={tx(`「${item.text}」をおわりにする`, `Mark “${item.text}” done`)}
      disabled={!canEdit}
      onClick={() =>
        void focus.commit({ [item.id]: { ...item, doneAt: item.doneAt ? undefined : new Date().toISOString() } })
      }
      className="-ml-2.5 inline-flex h-11 w-11 shrink-0 items-center justify-center"
    >
      <span
        className={`inline-flex h-6 w-6 items-center justify-center rounded-[8px] border-2 ${
          item.doneAt ? "border-[#FF9600] bg-[#FF9600] text-white" : "border-[#c4c8cc] bg-white"
        }`}
      >
        {item.doneAt ? <Check className="h-3.5 w-3.5" strokeWidth={3.4} aria-hidden /> : null}
      </span>
    </button>
  );
}

/** 1つの項目（いまやる・これから・課題）の中身。書く・終わらせる・移す・直す */
export function FocusBucketList({
  bucket,
  focus,
  onEditing,
  lineClass = "border-[#eceef0]",
}: {
  bucket: FocusBucket;
  focus: FocusListState;
  /** 書き直すシートを開いている間は true */
  onEditing?: (open: boolean) => void;
  /** 区切り線の色 */
  lineClass?: string;
}) {
  const { tx } = useI18n();
  const { canEdit } = useProjectWorkspace();
  const buckets = useFocusBuckets();
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<FocusItem | null>(null);
  const items = focus.groups[bucket];
  const placeholder = buckets.find((item) => item.id === bucket)?.placeholder ?? "";

  function edit(item: FocusItem | null) {
    setEditing(item);
    onEditing?.(item !== null);
  }

  async function add() {
    const text = draft.trim();
    if (!text) return;
    if (focus.total >= FOCUS_LIMIT) {
      focus.setError(tx("いっぱいです。おわったものを消してね", "The list is full. Clear finished items first"));
      return;
    }
    const at = new Date().toISOString();
    const id = crypto.randomUUID();
    setDraft("");
    const ok = await focus.commit({ [id]: { id, text, bucket, createdAt: at, placedAt: at } });
    // 保存できなかったら、書いたものを入力欄に戻す
    if (!ok) setDraft((prev) => prev || text);
  }

  function place(item: FocusItem, to: FocusBucket, text = item.text) {
    const placedAt = to === item.bucket ? item.placedAt : new Date().toISOString();
    void focus.commit({ [item.id]: { ...item, text, bucket: to, placedAt } });
  }

  return (
    <>
      <ul>
        {items.map((item) => (
          <li key={item.id} className={`flex items-center border-b ${lineClass}`}>
            <FocusCheckbox item={item} focus={focus} />
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => edit(item)}
              className="min-h-12 min-w-0 flex-1 break-words py-2.5 text-left text-[15px] font-semibold leading-snug text-[#202124] enabled:active:opacity-60"
            >
              {item.text}
            </button>
            {canEdit && bucket !== "now" ? (
              <button
                type="button"
                onClick={() => place(item, "now")}
                className="ml-2 min-h-11 shrink-0 px-1 text-[13px] font-bold text-[#C76F00] active:opacity-60"
                aria-label={tx(`「${item.text}」をいまやるに移す`, `Move “${item.text}” to now`)}
              >
                {tx("いまやる", "Do now")}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {canEdit ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
          className="flex items-center gap-2"
        >
          <Plus className="h-5 w-5 shrink-0 text-[#80868b]" strokeWidth={2.4} aria-hidden />
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              // 日本語の変換を決める Enter では足さない
              if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault();
            }}
            maxLength={FOCUS_TEXT_MAX}
            enterKeyHint="done"
            placeholder={placeholder}
            aria-label={placeholder}
            className="min-h-12 min-w-0 flex-1 bg-transparent text-[16px] text-[#202124] caret-[#FF9600] outline-none placeholder:text-[#5f6368]"
          />
          {draft.trim() ? (
            <button
              type="submit"
              className="min-h-11 shrink-0 px-1 text-[14px] font-bold text-[#C76F00] active:opacity-60"
            >
              {tx("追加", "Add")}
            </button>
          ) : null}
        </form>
      ) : items.length === 0 ? (
        <p className="py-2 text-[13px] text-[#5f6368]">{tx("まだありません", "Nothing yet")}</p>
      ) : null}

      {editing ? (
        <FocusItemSheet
          key={editing.id}
          item={editing}
          buckets={buckets}
          onClose={() => edit(null)}
          onSave={(text, to) => {
            place(editing, to, text);
            edit(null);
          }}
          onDelete={() => {
            void focus.commit({ [editing.id]: null });
            edit(null);
          }}
        />
      ) : null}
    </>
  );
}
