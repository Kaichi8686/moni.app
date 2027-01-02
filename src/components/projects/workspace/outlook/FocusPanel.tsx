"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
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
 * どこに入れるかは、いま開いている項目が最初から選ばれている。ステップには結びつけない。
 */
export function FocusPanel({
  onPromote,
}: {
  /** メモをミッションにするシートを開く。追加できたら onAdded を呼ぶ */
  onPromote: (text: string, bucket: FocusBucket, onAdded: () => void) => void;
}) {
  const { tx } = useI18n();
  const { canEdit } = useProjectWorkspace();
  const { list, groups, total, commit, error, setError } = useFocusList();
  const buckets = useFocusBuckets();
  const [bucket, setBucket] = useState<FocusBucket>("idea");
  const [draft, setDraft] = useState("");
  const [focused, setFocused] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);
  const [now] = useState(() => Date.now());
  const [editing, setEditing] = useState<FocusItem | null>(null);

  if (!canEdit && total === 0) return null;

  const items = groups[bucket];
  const shown = showAll ? items : items.slice(0, PREVIEW);
  const reminder = canEdit ? pickReminder(list, now) : null;
  const placeholder = tx("思いついたことを書く", "Jot down a thought");

  /** 書いている間は、項目の切り替えが「どこに入れる？」になる */
  const writing = focused || Boolean(draft.trim());

  async function add() {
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
    if (items.length >= PREVIEW) setShowAll(true);
    const ok = await commit({ [id]: { id, text, bucket, createdAt: at, placedAt: at } });
    // 保存できなかったら、書いたものを入力欄に戻す
    if (!ok) setDraft((prev) => prev || text);
  }

  function place(item: FocusItem, to: FocusBucket, text = item.text) {
    const placedAt = to === item.bucket ? item.placedAt : new Date().toISOString();
    void commit({ [item.id]: { ...item, text, bucket: to, placedAt } });
  }

  /** ミッションに上げる。追加できたら、メモのほうは終わりにする（同じものが2か所に残らないように） */
  function promote(item: FocusItem, text: string, to: FocusBucket) {
    onPromote(text, to, () => {
      const at = new Date().toISOString();
      void commit({ [item.id]: { ...item, text, bucket: to, doneAt: at, seenAt: at, promoted: true } });
    });
  }

  /** 「まだ先」。今日はもう出さず、1週間後にまた思い出させる */
  function snooze(item: FocusItem) {
    void commit({ [item.id]: { ...item, seenAt: new Date().toISOString() } });
  }

  return (
    <section aria-label={tx("見通し", "Outlook")} className="overflow-hidden rounded-[20px] border border-[#e8eaed] bg-white">
      {canEdit ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
          className="px-4"
        >
          {/* ＋を押しても書き始められるように label にする */}
          <label className="flex cursor-text items-center gap-3">
            <Plus className="h-6 w-6 shrink-0 p-0.5 text-[#C76F00]" strokeWidth={3} aria-hidden />
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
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
            {draft.trim() ? (
              <button
                type="submit"
                onPointerDown={(event) => event.preventDefault()}
                onMouseDown={(event) => event.preventDefault()}
                className="min-h-11 shrink-0 px-1 text-[15px] font-extrabold text-[#C76F00] active:opacity-60"
              >
                {tx("追加", "Add")}
              </button>
            ) : null}
          </label>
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
            <button type="button" onClick={() => setEditing(reminder)} className={BTN_SMALL}>
              {tx("見る", "Open")}
            </button>
            <button
              type="button"
              onClick={() => snooze(reminder)}
              className="min-h-11 shrink-0 px-2 text-[13px] font-semibold text-[#5f6368] active:opacity-60"
            >
              {tx("まだ先", "Not yet")}
            </button>
          </div>
        </div>
      ) : null}

      <div
        role="group"
        aria-label={writing ? tx("どこに入れる？", "Where does it go?") : tx("見るものを選ぶ", "Choose a list")}
        className={`flex h-[52px] border-b border-[#eceef0] ${canEdit ? "border-t" : ""} ${writing ? "items-center gap-2 px-4" : "px-1.5"}`}
      >
        {writing ? (
          <span className="shrink-0 text-[12px] text-[#5f6368] max-[359px]:hidden">{tx("入れる場所", "Add to")}</span>
        ) : null}
        {buckets.map(({ id, label }) => {
          const on = bucket === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              // 書いている途中で選んでも、キーボードを閉じない
              onPointerDown={(event) => writing && event.preventDefault()}
              onMouseDown={(event) => writing && event.preventDefault()}
              onClick={() => {
                setBucket(id);
                setShowAll(false);
              }}
              className={
                writing
                  ? `${MISSION_CHIP} ${on ? MISSION_CHIP_ON : MISSION_CHIP_OFF} min-h-10 flex-1 justify-center whitespace-nowrap`
                  : `relative flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap text-[14px] active:opacity-60 ${
                      on ? "font-extrabold text-[#202124]" : "font-semibold text-[#5f6368]"
                    }`
              }
            >
              <span className={`h-2 w-2 shrink-0 rounded-full ${FOCUS_TONE[id]}`} aria-hidden />
              {label}
              {!writing && groups[id].length > 0 ? (
                <span className="text-[12px] font-semibold tabular-nums text-[#5f6368]">{groups[id].length}</span>
              ) : null}
              {!writing && on ? (
                <span className={`absolute inset-x-2 bottom-0 h-[3px] rounded-t-full ${FOCUS_TONE[id]}`} aria-hidden />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="px-4">
        <ul>
          {shown.map((item) => (
            <li key={item.id} className="flex items-center border-b border-[#eceef0] last:border-b-0">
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
          <p className="py-4 text-[13px] text-[#5f6368]">{bucket === "issue"
              ? tx("すぐには終わらない、大きなことを書いておこう", "Keep the big things that will take a while")
              : tx("小さなやることや、ひらめきを書いておこう", "Keep small to-dos and sparks here")}</p>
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
                        onClick={() => void commit({ [item.id]: { ...item, doneAt: undefined, promoted: undefined } })}
                        className="ml-2 min-h-11 shrink-0 px-1 text-[13px] font-semibold text-[#5f6368] active:opacity-60"
                        aria-label={tx(`「${item.text}」をもどす`, `Restore “${item.text}”`)}
                      >
                        {tx("もどす", "Restore")}
                      </button>
                    ) : null}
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
          onPromote={(text, to) => {
            setEditing(null);
            promote(editing, text, to);
          }}
          onDone={() => {
            void commit({ [editing.id]: { ...editing, doneAt: new Date().toISOString() } });
            setEditing(null);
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
