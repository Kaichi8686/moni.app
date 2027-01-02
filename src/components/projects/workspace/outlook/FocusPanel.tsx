"use client";

import { useState } from "react";
import { Check, ChevronDown, ChevronRight, Plus } from "lucide-react";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { MISSION_BTN_WHITE, MISSION_CHIP, MISSION_CHIP_OFF, MISSION_CHIP_ON } from "@/components/projects/workspace/missions/missionStyles";
import { FocusItemSheet } from "@/components/projects/workspace/outlook/FocusItemSheet";
import { FOCUS_TONE, useFocusBuckets, useFocusList } from "@/components/projects/workspace/outlook/useFocusList";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { daysSince, FOCUS_LIMIT, FOCUS_TEXT_MAX, pickReminder, type FocusBucket, type FocusItem } from "@/lib/projects/focusList";

/** 最初に出す数。残りは押したら出す（下のミッションを遠くしないため） */
const PREVIEW = 4;

const BTN_SMALL = `${MISSION_BTN_WHITE} relative min-h-9 shrink-0 rounded-xl px-3 text-[13px] shadow-[0_3px_0_#e3e5e8] after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[''] enabled:active:translate-y-[3px]`;

/**
 * ミッションタブの「見通し」。思いついたことをすぐ書けて、忘れないための場所。
 * 先に書いてから、すぐやる・そのうち・長期の課題のどこに置くかを選ぶ。ステップには結びつけない。
 */
export function FocusPanel({
  onPromote,
}: {
  /** メモをミッションにするシートを開く。追加できたら onAdded を呼ぶ */
  onPromote: (text: string, onAdded: () => void) => void;
}) {
  const { tx } = useI18n();
  const { canEdit } = useProjectWorkspace();
  const { list, groups, total, commit, error, setError } = useFocusList();
  const buckets = useFocusBuckets();
  const [bucket, setBucket] = useState<FocusBucket>("now");
  const [draft, setDraft] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  const [now] = useState(() => Date.now());
  const [editing, setEditing] = useState<FocusItem | null>(null);

  if (!canEdit && total === 0) return null;

  const items = groups[bucket];
  const shown = showAll ? items : items.slice(0, PREVIEW);
  const reminder = canEdit ? pickReminder(list, now) : null;
  const placeholder = tx("思いついたことを書く", "Jot down a thought");

  async function add(to: FocusBucket) {
    const text = draft.trim();
    if (!text) return;
    if (total >= FOCUS_LIMIT) {
      setError(tx("いっぱいです。おわったものを消してね", "The list is full. Clear finished items first"));
      return;
    }
    const at = new Date().toISOString();
    const id = crypto.randomUUID();
    setDraft("");
    // 足したものが「ほか◯つ」に隠れないように
    setShowAll(groups[to].length >= PREVIEW);
    setBucket(to);
    const ok = await commit({ [id]: { id, text, bucket: to, createdAt: at, placedAt: at } });
    // 保存できなかったら、書いたものを入力欄に戻す
    if (!ok) setDraft((prev) => prev || text);
  }

  function place(item: FocusItem, to: FocusBucket, text = item.text) {
    const placedAt = to === item.bucket ? item.placedAt : new Date().toISOString();
    void commit({ [item.id]: { ...item, text, bucket: to, placedAt } });
  }

  /** ミッションに上げる。追加できたら、メモのほうは終わりにする（同じものが2か所に残らないように） */
  function promote(item: FocusItem, text = item.text) {
    onPromote(text, () => {
      const at = new Date().toISOString();
      void commit({ [item.id]: { ...item, text, doneAt: at, seenAt: at, promoted: true } });
    });
  }

  /** 「思い出す」への答え。どちらを選んでも、今日はもう出さない */
  function answer(item: FocusItem, doNow: boolean) {
    const at = new Date().toISOString();
    void commit({ [item.id]: { ...item, seenAt: at, ...(doNow ? { bucket: "now" as const, placedAt: at } : {}) } });
    if (doNow) setBucket("now");
  }

  const checkbox = (item: FocusItem) => (
    <button
      type="button"
      role="checkbox"
      aria-checked={Boolean(item.doneAt)}
      aria-label={tx(`「${item.text}」をおわりにする`, `Mark “${item.text}” done`)}
      disabled={!canEdit}
      onClick={() =>
        void commit({ [item.id]: { ...item, doneAt: item.doneAt ? undefined : new Date().toISOString(), promoted: undefined } })
      }
      className="-ml-2.5 inline-flex h-11 w-11 shrink-0 items-center justify-center enabled:active:scale-90"
    >
      {item.doneAt ? (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#FFE0A8] text-[#9A5B1F]">
          <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden />
        </span>
      ) : (
        <span className="h-6 w-6 rounded-full border-2 border-[#cfd3d7] bg-white" />
      )}
    </button>
  );

  return (
    <section aria-label={tx("見通し", "Outlook")} className="overflow-hidden rounded-[20px] border border-[#e8eaed] bg-white">
      {canEdit ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void add(bucket);
          }}
          className="px-4"
        >
          <div className="flex items-center gap-3">
            <Plus className="h-6 w-6 shrink-0 p-0.5 text-[#C76F00]" strokeWidth={3} aria-hidden />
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
              className="min-h-[58px] min-w-0 flex-1 bg-transparent text-[16px] font-semibold text-[#202124] caret-[#FF9600] outline-none placeholder:font-medium placeholder:text-[#5f6368]"
            />
          </div>
          {draft.trim() ? (
            <div role="group" aria-label={tx("どこに置く？", "Where does it go?")} className="flex gap-1.5 pb-3">
              {buckets.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  // キーボードを閉じずに、続けて書けるように
                  onPointerDown={(event) => event.preventDefault()}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => void add(id)}
                  className={`${MISSION_CHIP} ${id === bucket ? MISSION_CHIP_ON : MISSION_CHIP_OFF} min-h-11 flex-1 justify-center whitespace-nowrap !font-bold`}
                  aria-label={tx(`${label}に入れる`, `Add to ${label}`)}
                >
                  <span className={`h-2 w-2 shrink-0 rounded-full ${FOCUS_TONE[id]}`} aria-hidden />
                  {label}
                </button>
              ))}
            </div>
          ) : null}
        </form>
      ) : null}
      {error ? (
        <p className="px-4 pb-3 text-[13px] font-bold text-[#d93025]" role="alert">
          {error}
        </p>
      ) : null}

      {reminder ? (
        <div
          role="group"
          aria-label={tx("忘れていない？", "Still on your mind?")}
          className="border-t border-[#eceef0] bg-[#FFF8EC] px-4 pb-3.5 pt-3"
        >
          <p className="text-[12px] font-bold text-[#9A5200]">
            {tx(
              `${daysSince(reminder.createdAt, now)}日前に書いた。忘れていない？`,
              `Written ${daysSince(reminder.createdAt, now)} days ago. Still on your mind?`,
            )}
          </p>
          <button
            type="button"
            onClick={() => setEditing(reminder)}
            className="flex min-h-11 w-full items-center gap-2 text-left active:opacity-60"
          >
            <span className="line-clamp-3 min-w-0 flex-1 break-words text-[15px] font-bold leading-snug text-[#202124]">
              {reminder.text}
            </span>
            <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#b0b5ba]" strokeWidth={2} aria-hidden />
          </button>
          <div className="mt-1 flex items-center gap-2">
            <button type="button" onClick={() => answer(reminder, true)} className={BTN_SMALL}>
              {tx("すぐやる", "Do soon")}
            </button>
            <button
              type="button"
              onClick={() => answer(reminder, false)}
              className="min-h-11 shrink-0 px-2 text-[13px] font-semibold text-[#5f6368] active:opacity-60"
            >
              {tx("まだ先", "Not yet")}
            </button>
          </div>
        </div>
      ) : null}

      {/* 書いている間は、上の「どこに置く？」と同じ名前が並ばないように隠す */}
      {draft.trim() ? null : (
      <div role="group" aria-label={tx("見るものを選ぶ", "Choose a list")} className={`flex border-b border-[#eceef0] px-1.5 ${canEdit ? "border-t" : ""}`}>
        {buckets.map(({ id, label }) => {
          const on = bucket === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setBucket(id);
                setShowAll(false);
              }}
              className={`relative flex min-h-[50px] flex-auto items-center justify-center gap-1.5 whitespace-nowrap text-[14px] active:opacity-60 max-[359px]:gap-1 max-[359px]:text-[13px] ${
                on ? "font-extrabold text-[#202124]" : "font-semibold text-[#5f6368]"
              }`}
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${FOCUS_TONE[id]}`} aria-hidden />
              {label}
              {groups[id].length > 0 ? (
                <span className="text-[12px] font-semibold tabular-nums text-[#5f6368]">{groups[id].length}</span>
              ) : null}
              {on ? (
                <span className={`absolute inset-x-2 bottom-0 h-[3px] rounded-t-full ${FOCUS_TONE[id]}`} aria-hidden />
              ) : null}
            </button>
          );
        })}
      </div>
      )}

      <div className={`px-4 ${draft.trim() ? "border-t border-[#eceef0]" : ""}`}>
        <ul>
          {shown.map((item) => (
            <li key={item.id} className="flex items-center border-b border-[#eceef0] last:border-b-0">
              {checkbox(item)}
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => setEditing(item)}
                className="flex min-h-[52px] min-w-0 flex-1 items-center gap-2 py-2.5 text-left text-[15px] font-semibold leading-snug text-[#202124] enabled:active:opacity-60"
              >
                <span className="min-w-0 flex-1 break-words">{item.text}</span>
                {canEdit ? <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#b0b5ba]" strokeWidth={2} aria-hidden /> : null}
              </button>
            </li>
          ))}
        </ul>
        {items.length > shown.length ? (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="flex min-h-11 w-full items-center border-t border-[#eceef0] text-left text-[13px] font-semibold text-[#5f6368] active:opacity-60"
          >
            {tx(`ほか${items.length - shown.length}つを見る`, `Show ${items.length - shown.length} more`)}
          </button>
        ) : null}

        {items.length === 0 ? (
          <p className="py-4 text-[13px] text-[#5f6368]">{tx("まだありません", "Nothing yet")}</p>
        ) : null}

        {groups.done.length > 0 ? (
          <div className="border-t border-[#eceef0]">
            <button
              type="button"
              onClick={() => setDoneOpen((open) => !open)}
              aria-expanded={doneOpen}
              className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-[13px] font-medium text-[#5f6368] active:opacity-60"
            >
              {tx(`おわった ${groups.done.length}つ`, `${groups.done.length} done`)}
              <ChevronDown
                className={`h-[18px] w-[18px] text-[#80868b] transition-transform ${doneOpen ? "rotate-180" : ""}`}
                strokeWidth={2}
                aria-hidden
              />
            </button>
            {doneOpen ? (
              <ul>
                {groups.done.map((item) => (
                  <li key={item.id} className="flex items-center border-t border-[#eceef0]">
                    {checkbox(item)}
                    <span className="min-w-0 flex-1 break-words py-2.5 text-[14.5px] leading-snug text-[#5f6368]">
                      {item.text}
                      {item.promoted ? (
                        <span className="block text-[12px] font-bold text-[#C76F00]">
                          {tx("ミッションにした", "Made into a mission")}
                        </span>
                      ) : null}
                    </span>
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => void commit({ [item.id]: null })}
                        className="ml-2 min-h-11 shrink-0 px-1 text-[13px] font-semibold text-[#5f6368] active:opacity-60"
                        aria-label={tx(`「${item.text}」を消す`, `Delete “${item.text}”`)}
                      >
                        {tx("消す", "Delete")}
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>

      {editing ? (
        <FocusItemSheet
          key={editing.id}
          item={editing}
          buckets={buckets}
          onClose={() => setEditing(null)}
          onSave={(text, to) => {
            place(editing, to, text);
            setEditing(null);
          }}
          onPromote={(text) => {
            setEditing(null);
            promote(editing, text);
          }}
          onDelete={() => {
            void commit({ [editing.id]: null });
            setEditing(null);
          }}
        />
      ) : null}
    </section>
  );
}
