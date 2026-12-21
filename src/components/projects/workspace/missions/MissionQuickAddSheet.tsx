"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Plus, Sparkles, User, X } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { dateInputToIso } from "@/lib/workspace/issueWork";
import { duePresetToYmd, suggestGenreFromTitle, type DuePreset } from "@/lib/workspace/missionHelpers";
import { resolveGenreMeta } from "@/lib/workspace/taskGenres";
import type { CustomTaskGenreDef, Member, TaskGenre } from "@/lib/workspace/types";

type DueChoice = DuePreset | "date" | "none";

type Suggestion = { title: string };

type Props = {
  genres: TaskGenre[];
  customGenres: CustomTaskGenreDef[];
  members: Member[];
  uid: string | null;
  /** AI 提案に渡す文脈 */
  aiContext: { projectName: string; projectDescription: string; stepTitle: string; userSituation?: string };
  onClose: () => void;
  onCreate: (payload: {
    title: string;
    genre: TaskGenre;
    assigneeIds: string[];
    dueDate: string | null;
  }) => Promise<void>;
  /** ファイルつきでくわしく作る（既存の作成ウィザードへ） */
  onOpenDetailed: (genre: TaskGenre) => void;
};

const CHIP =
  "inline-flex min-h-9 select-none items-center gap-1.5 rounded-xl border-2 px-3 text-[13px] font-extrabold transition-[transform,box-shadow] duration-75 ease-out active:translate-y-[3px] active:shadow-none";
const CHIP_OFF = "border-[#E5E5E5] bg-white text-zinc-600 shadow-[0_3px_0_#E5E5E5]";
const CHIP_ON = "border-[#FF9600] bg-[#FFF4E0] text-[#D97706] shadow-[0_3px_0_#FF9600]";

export function MissionQuickAddSheet({
  genres,
  customGenres,
  members,
  uid,
  aiContext,
  onClose,
  onCreate,
  onOpenDetailed,
}: Props) {
  const { tx, locale } = useI18n();
  const [entered, setEntered] = useState(false);
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState<TaskGenre>(genres[0] ?? "think");
  const [genreTouched, setGenreTouched] = useState(false);
  const [assignees, setAssignees] = useState<string[]>(uid ? [uid] : []);
  const [due, setDue] = useState<DueChoice>("thisWeek");
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<Suggestion[] | null>(null);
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

  const resolvedDue =
    due === "none" ? null : due === "date" ? dateInputToIso(dueDate) : dateInputToIso(duePresetToYmd(due));
  const canSave = title.trim().length > 0 && !saving && (due !== "date" || Boolean(resolvedDue));

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError("");
    try {
      await onCreate({ title: title.trim(), genre, assigneeIds: assignees, dueDate: resolvedDue });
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
      const res = await fetch("/api/projects/ai-task-suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: aiContext.projectName,
          projectDescription: aiContext.projectDescription,
          userSituation: aiContext.userSituation,
          userInput: aiContext.stepTitle
            ? `いまのステップ「${aiContext.stepTitle}」で次にやること`
            : aiContext.projectDescription,
        }),
      });
      const data = (await res.json()) as { suggestions?: Suggestion[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? tx("提案を取得できませんでした", "Couldn’t get suggestions"));
      setAiSuggestions((data.suggestions ?? []).filter((item) => item.title).slice(0, 3));
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("提案を取得できませんでした", "Couldn’t get suggestions"));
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
        className={`absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] w-full max-w-xl flex-col gap-4 overflow-y-auto rounded-t-[26px] bg-white px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2.5 transition-transform duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          entered ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="mx-auto h-[5px] w-10 shrink-0 rounded-full bg-zinc-300" aria-hidden />
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-black text-zinc-900">{tx("ミッションを追加", "Add mission")}</h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100"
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
          maxLength={120}
          placeholder={tx("例：クラスのインスタで告知する", "e.g. Announce it on the class Instagram")}
          className="w-full rounded-2xl border-2 border-[#FF9600] bg-white px-4 py-3 text-[16px] font-bold text-zinc-900 shadow-[0_4px_0_#FFE0A8] outline-none placeholder:font-semibold placeholder:text-zinc-400"
        />

        {aiSuggestions && aiSuggestions.length > 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-[12px] font-extrabold text-[#6F2BD9]">{tx("AIの提案（タップで入力）", "AI ideas (tap to use)")}</p>
            {aiSuggestions.map((item) => (
              <button
                key={item.title}
                type="button"
                onClick={() => {
                  setTitle(item.title);
                  setAiSuggestions(null);
                }}
                className="rounded-xl border-2 border-[#DDD6FE] bg-[#F5F3FF] px-3 py-2 text-left text-[14px] font-bold text-[#4C1D95] shadow-[0_3px_0_#DDD6FE] transition-[transform,box-shadow] duration-75 active:translate-y-[3px] active:shadow-none"
              >
                {item.title}
              </button>
            ))}
          </div>
        ) : null}

        <div>
          <p className="mb-2 text-[12px] font-extrabold text-zinc-400">{tx("ジャンル", "Genre")}</p>
          <div className="flex flex-wrap gap-2">
            {genres.map((item) => {
              const meta = resolveGenreMeta(item, customGenres);
              const Icon = meta.icon;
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
                  <span className={`inline-flex h-[18px] w-[18px] items-center justify-center rounded-[5px] text-white ${meta.iconBg}`}>
                    <Icon className="h-[11px] w-[11px]" strokeWidth={2.5} aria-hidden />
                  </span>
                  {locale === "en" ? meta.en : meta.ja}
                </button>
              );
            })}
          </div>
        </div>

        {orderedMembers.length > 0 ? (
          <div>
            <p className="mb-2 text-[12px] font-extrabold text-zinc-400">{tx("だれがやる？", "Who’s doing it?")}</p>
            <div className="flex flex-wrap gap-2">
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
                    {member.id === uid ? <User className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden /> : null}
                    {member.id === uid ? tx("自分", "Me") : member.name}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div>
          <p className="mb-2 text-[12px] font-extrabold text-zinc-400">{tx("いつまで？", "By when?")}</p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["today", tx("今日", "Today")],
                ["thisWeek", tx("今週中", "This week")],
                ["nextWeek", tx("来週", "Next week")],
                ["none", tx("決めない", "No date")],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDue(id)}
                className={`${CHIP} ${due === id ? CHIP_ON : CHIP_OFF}`}
                aria-pressed={due === id}
              >
                {label}
              </button>
            ))}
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
          </div>
        </div>

        <button
          type="button"
          disabled={aiLoading}
          onClick={() => void fetchSuggestions()}
          className="inline-flex items-center gap-2 self-start rounded-xl border-2 border-[#DDD6FE] bg-[#F5F3FF] px-3 py-2 text-[13px] font-extrabold text-[#6F2BD9] shadow-[0_3px_0_#DDD6FE] transition-[transform,box-shadow] duration-75 active:translate-y-[3px] active:shadow-none disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" aria-hidden />
          {aiLoading ? tx("考え中…", "Thinking…") : tx("迷ったら AI にミッションを提案してもらう", "Not sure? Ask AI for ideas")}
        </button>

        {error ? <p className="text-center text-[13px] font-bold text-rose-600">{error}</p> : null}

        <DuoButton fullWidth disabled={!canSave} onClick={() => void save()}>
          <Plus className="mr-1.5 h-5 w-5" strokeWidth={3} aria-hidden />
          {saving ? tx("追加中…", "Adding…") : tx("追加する", "Add")}
        </DuoButton>
        <button
          type="button"
          onClick={() => onOpenDetailed(genre)}
          className="pb-1 text-center text-[12px] font-bold text-zinc-400 underline-offset-2 hover:underline"
        >
          {tx("説明やファイルもつけて、くわしく作る", "Create with details and files")}
        </button>
      </div>
    </div>,
    document.body,
  );
}
