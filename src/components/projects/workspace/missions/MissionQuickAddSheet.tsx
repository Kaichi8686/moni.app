"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Sparkles, X } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { MissionGenreTile } from "@/components/projects/workspace/missions/MissionGenreTile";
import { MissionSizeChips } from "@/components/projects/workspace/missions/MissionSizeChips";
import {
  MISSION_CHIP as CHIP,
  MISSION_CHIP_OFF as CHIP_OFF,
  MISSION_CHIP_ON as CHIP_ON,
} from "@/components/projects/workspace/missions/missionStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { dateInputToIso } from "@/lib/workspace/issueWork";
import { suggestGenreFromTitle } from "@/lib/workspace/missionHelpers";
import { fetchMissionIdeas, type MissionIdea, type MissionIdeaContext } from "@/lib/workspace/missionIdeas";
import { isLongerThanMission, isMissionSize, type MissionSize } from "@/lib/workspace/missionSize";
import { resolveGenreMeta } from "@/lib/workspace/taskGenres";
import type { CustomTaskGenreDef, Member, TaskGenre } from "@/lib/workspace/types";

/** 2日後・3日後・1週間後から選ぶ。日付指定・決めないも選べる */
type DueChoice = MissionSize | "date" | "none";

const MISSION_TITLE_MAX = 120;

type Props = {
  genres: TaskGenre[];
  customGenres: CustomTaskGenreDef[];
  members: Member[];
  uid: string | null;
  /** AI 提案に渡す文脈 */
  aiContext: MissionIdeaContext;
  /** メモをミッションに上げるとき、その文。名前に入れて開く */
  fromMemo?: string;
  onClose: () => void;
  onCreate: (payload: {
    title: string;
    genre: TaskGenre;
    assigneeIds: string[];
    dueDate: string | null;
    size: MissionSize | null;
  }) => Promise<void>;
  /** 1週間より長いミッションを、小さく分ける */
  onSplit: (title: string) => void;
  /** ファイルつきでくわしく作る（既存の作成ウィザードへ） */
  onOpenDetailed: (genre: TaskGenre) => void;
};

export function MissionQuickAddSheet({
  genres,
  customGenres,
  members,
  uid,
  aiContext,
  fromMemo,
  onClose,
  onCreate,
  onSplit,
  onOpenDetailed,
}: Props) {
  const { tx, locale } = useI18n();
  const [entered, setEntered] = useState(false);
  const [title, setTitle] = useState(fromMemo?.slice(0, MISSION_TITLE_MAX) ?? "");
  const [genre, setGenre] = useState<TaskGenre>(genres[0] ?? "think");
  const [genreTouched, setGenreTouched] = useState(false);
  const [assignees, setAssignees] = useState<string[]>(uid ? [uid] : []);
  const [due, setDue] = useState<DueChoice>(2);
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<MissionIdea[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true));
    const focus = window.setTimeout(() => inputRef.current?.focus(), 220);
    return () => {
      cancelAnimationFrame(id);
      window.clearTimeout(focus);
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // タイトルからジャンルを自動で選ぶ（自分で選んだあとは触らない）
  useEffect(() => {
    if (genreTouched) return;
    const suggested = suggestGenreFromTitle(title, genres);
    if (suggested) setGenre(suggested);
  }, [title, genres, genreTouched]);

  const orderedMembers = useMemo(() => {
    const self = members.filter((member) => member.id === uid);
    const others = members.filter((member) => member.id !== uid);
    return [...self, ...others];
  }, [members, uid]);

  const size = isMissionSize(due) ? due : null;
  // 「2日後」などで決めたときの期限は、「やる」を押した日から数える
  const resolvedDue = due === "date" ? dateInputToIso(dueDate) : null;
  const tooLong = due === "date" && isLongerThanMission(dueDate);
  const canSave = title.trim().length > 0 && !saving && (due !== "date" || Boolean(resolvedDue));

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError("");
    try {
      await onCreate({ title: title.trim(), genre, assigneeIds: assignees, dueDate: resolvedDue, size });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("ミッションを追加できませんでした", "Couldn’t add the mission"));
      setSaving(false);
    }
  }

  async function fetchSuggestions() {
    setAiLoading(true);
    setError("");
    try {
      const { ideas } = await fetchMissionIdeas(aiContext);
      if (ideas.length === 0) throw new Error(tx("提案を取得できませんでした", "Couldn’t get suggestions"));
      setAiSuggestions(ideas.slice(0, 3));
    } catch {
      setError(tx("提案を取得できませんでした。もう一度ためしてね", "Couldn’t get suggestions. Try again"));
    } finally {
      setAiLoading(false);
    }
  }

  function toggleAssignee(id: string) {
    setAssignees((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  // ボタン操作のあとにだけ出すので、常にクライアント側で描画される
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[260]" role="dialog" aria-modal aria-label={tx("ミッションを追加", "Add mission")}>
      <button
        type="button"
        className={`absolute inset-0 bg-zinc-900/45 transition-opacity duration-200 ${entered ? "opacity-100" : "opacity-0"}`}
        aria-label={tx("閉じる", "Close")}
        onClick={onClose}
      />
      <div
        className={`absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full max-w-xl flex-col overflow-y-auto rounded-t-[26px] bg-white px-[18px] pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2.5 transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          entered ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="mx-auto h-[5px] w-9 shrink-0 rounded-full bg-zinc-200" aria-hidden />
        <div className="mt-2 flex items-center justify-between gap-2">
          <h2 className="min-w-0 truncate text-[12px] font-bold text-[#C76F00]">
            {fromMemo && aiContext.stepTitle
              ? tx(`「${aiContext.stepTitle}」のミッションにする`, `Make it a mission in “${aiContext.stepTitle}”`)
              : fromMemo
                ? tx("ミッションにする", "Make it a mission")
                : aiContext.stepTitle
              ? tx(`「${aiContext.stepTitle}」に追加`, `Add to “${aiContext.stepTitle}”`)
              : tx("ミッションを追加", "Add mission")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#f1f3f4]"
            aria-label={tx("閉じる", "Close")}
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <input
          ref={inputRef}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) void save();
          }}
          maxLength={MISSION_TITLE_MAX}
          placeholder={tx("例：クラスのインスタで告知する", "e.g. Announce it on the class Instagram")}
          aria-label={tx("ミッションの名前", "Mission name")}
          className="w-full shrink-0 border-b-2 border-[#eceef0] bg-transparent pb-3.5 pt-1 text-[20px] font-extrabold text-[#202124] caret-[#FF9600] outline-none transition-colors placeholder:font-bold placeholder:text-[#b0b5ba] focus:border-[#FF9600]"
        />

        {aiSuggestions && aiSuggestions.length > 0 ? (
          <div className="flex flex-col gap-2 pt-3">
            <p className="text-[12px] font-bold text-[#6F2BD9]">{tx("AIの提案（タップで入力）", "AI ideas (tap to use)")}</p>
            {aiSuggestions.map((item) => (
              <button
                key={item.title}
                type="button"
                onClick={() => {
                  setTitle(item.title);
                  setDue(item.days);
                  setAiSuggestions(null);
                }}
                className="rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-2 text-left text-[14px] font-medium text-[#4C1D95] transition active:scale-[0.99]"
              >
                {item.title}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex gap-2.5 border-b border-[#eceef0] py-3">
          <p className="w-14 shrink-0 text-[12px] leading-[34px] text-[#5f6368]">{tx("ジャンル", "Genre")}</p>
          <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
            {genres.map((item) => {
              const meta = resolveGenreMeta(item, customGenres);
              const on = item === genre;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setGenre(item);
                    setGenreTouched(true);
                  }}
                  className={`${CHIP} ${on ? CHIP_ON : CHIP_OFF}`}
                  aria-pressed={on}
                >
                  <MissionGenreTile meta={meta} size="md" />
                  {locale === "en" ? meta.en : meta.ja}
                </button>
              );
            })}
          </div>
        </div>

        {orderedMembers.length > 0 ? (
          <div className="flex gap-2.5 border-b border-[#eceef0] py-3">
            <p className="w-14 shrink-0 text-[12px] leading-[34px] text-[#5f6368]">{tx("だれが", "Who")}</p>
            <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
              {orderedMembers.map((member) => {
                const on = assignees.includes(member.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => toggleAssignee(member.id)}
                    className={`${CHIP} ${on ? CHIP_ON : CHIP_OFF}`}
                    aria-pressed={on}
                  >
                    {member.id === uid ? tx("自分", "Me") : member.name}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="flex gap-2.5 border-b border-[#eceef0] py-3">
          <p className="w-14 shrink-0 text-[12px] leading-[34px] text-[#5f6368]">{tx("期限", "Due")}</p>
          <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
            <MissionSizeChips value={size} onChange={setDue} />
            <label className={`${CHIP} ${due === "date" ? CHIP_ON : CHIP_OFF} relative cursor-pointer`}>
              <CalendarDays className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
              {due === "date" && dueDate ? dueDate.slice(5).replace("-", "/") : tx("日付", "Date")}
              <input
                type="date"
                value={dueDate}
                onChange={(event) => {
                  setDueDate(event.target.value);
                  setDue("date");
                }}
                onClick={() => setDue("date")}
                className="absolute inset-0 cursor-pointer opacity-0"
                aria-label={tx("期限の日付", "Due date")}
              />
            </label>
            <button
              type="button"
              onClick={() => setDue("none")}
              className={`${CHIP} ${due === "none" ? CHIP_ON : CHIP_OFF}`}
              aria-pressed={due === "none"}
            >
              {tx("決めない", "No date")}
            </button>
            {size ? (
              <p className="w-full text-[11.5px] text-[#5f6368]">
                {tx("「やる」を押した日から数えるよ", "Counted from the day you press Start")}
              </p>
            ) : null}
          </div>
        </div>

        {tooLong ? (
          <div className="mt-3 flex shrink-0 items-center gap-3 rounded-2xl bg-[#FFF3E0] px-3.5 py-2.5" role="status">
            <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-[#9A5200]">
              {tx("1週間より長いね。小さく分けてみない？", "That’s over a week. Want to break it down?")}
            </p>
            <button
              type="button"
              disabled={!title.trim()}
              onClick={() => onSplit(title.trim())}
              className="min-h-11 shrink-0 rounded-xl bg-white px-3.5 text-[13px] font-bold text-[#C76F00] active:opacity-60 disabled:opacity-50"
            >
              {tx("分ける", "Break down")}
            </button>
          </div>
        ) : null}

        {fromMemo ? (
          // 長期の課題は大きいので、1つのミッションにせず分ける道も出す
          <button
            type="button"
            disabled={!title.trim()}
            onClick={() => onSplit(title.trim())}
            className="flex min-h-12 shrink-0 items-center gap-2 text-left text-[13px] font-semibold text-[#6F2BD9] transition active:opacity-60 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden />
            {tx("大きいときは、いくつかのミッションに分ける", "Too big? Break it into a few missions")}
          </button>
        ) : (
        <button
          type="button"
          disabled={aiLoading}
          onClick={() => void fetchSuggestions()}
          className="flex min-h-12 shrink-0 items-center gap-2 text-left text-[13px] font-semibold text-[#6F2BD9] transition active:opacity-60 disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" aria-hidden />
          {aiLoading ? tx("考え中…", "Thinking…") : tx("思いつかないときは AI に聞く", "Stuck? Ask AI for ideas")}
        </button>
        )}

        {error ? <p className="pb-3 text-center text-[13px] font-bold text-[#d93025]">{error}</p> : null}

        <DuoButton fullWidth className="shrink-0" disabled={!canSave} onClick={() => void save()}>
          {saving
            ? tx("追加中…", "Adding…")
            : fromMemo
              ? tx("ミッションにする", "Make it a mission")
              : tx("追加する", "Add")}
        </DuoButton>
        {fromMemo ? null : (
        <button
          type="button"
          onClick={() => onOpenDetailed(genre)}
          className="mt-2 min-h-11 shrink-0 text-center text-[12px] text-[#5f6368] underline underline-offset-2"
        >
          {tx("説明やファイルもつけて、くわしく作る", "Create with details and files")}
        </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
