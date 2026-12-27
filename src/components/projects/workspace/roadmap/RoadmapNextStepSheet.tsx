"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, Flag, RefreshCw, Send, Sparkles, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

const VIOLET = "#8A3FFC";

type ChatTurn = { role: "user" | "ai"; text: string };

export type NextStepContext = {
  projectName: string;
  /** ゴール */
  goal: string;
  /** やりたいこと */
  idea: string;
  /** 喜んでほしい人 */
  who: string;
  /** 社会にどのような影響を与えたいか（Why） */
  impact: string;
  doneSteps: string[];
  openSteps: string[];
  userSituation?: string;
};

type Props = {
  open: boolean;
  /** シートではなく全画面で出す（はじめの道から開いたとき。切り替えの演出は親が行う） */
  fullScreen?: boolean;
  /** いま向かっている中間地点（なければ非表示） */
  waypointTitle?: string;
  context: NextStepContext;
  onClose: () => void;
  /** 「目印を見直す」 */
  onReviewWaypoint?: () => void;
  onSubmit: (title: string) => Promise<void>;
  /** 追加できたあと。なければ onClose */
  onSubmitted?: () => void;
};

/**
 * 次のステップ（到達状態）を決めるシート。
 * AIは候補を出し、相談には答えではなく問いで返す。決めるのはユーザー。
 */
export function RoadmapNextStepSheet({
  open,
  fullScreen = false,
  waypointTitle,
  context,
  onClose,
  onReviewWaypoint,
  onSubmit,
  onSubmitted,
}: Props) {
  const { tx } = useI18n();
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [tab, setTab] = useState<"ai" | "members">("ai");
  const [candidates, setCandidates] = useState<string[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [chat, setChat] = useState<ChatTurn[]>([]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  /** まだ1つもステップがないとき。今週できる小さな一歩を聞く（追加中に文言が変わらないよう、開いた時点で決める） */
  const [isFirst, setIsFirst] = useState(false);
  const payloadBase = useCallback(
    () => ({
      projectName: context.projectName,
      goal: context.goal,
      idea: context.idea,
      who: context.who,
      impact: context.impact,
      waypoint: waypointTitle ?? "",
      doneSteps: context.doneSteps,
      openSteps: context.openSteps,
      userSituation: context.userSituation,
    }),
    [context, waypointTitle],
  );

  const loadCandidates = useCallback(async () => {
    setLoadingCandidates(true);
    try {
      const res = await fetch("/api/projects/coach/next-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "candidates", ...payloadBase() }),
      });
      const data = (await res.json()) as { candidates?: unknown };
      const list = Array.isArray(data.candidates)
        ? data.candidates.filter((c): c is string => typeof c === "string" && c.trim().length > 0)
        : [];
      setCandidates(list.slice(0, 3));
    } catch {
      setCandidates([]);
    } finally {
      setLoadingCandidates(false);
    }
  }, [payloadBase]);

  useEffect(() => {
    if (open) {
      setClosing(false);
      setVisible(true);
      setTab("ai");
      setChat([]);
      setMessage("");
      setDraft("");
      setError("");
      setCandidates([]);
      setIsFirst(context.doneSteps.length === 0 && context.openSteps.length === 0);
      void loadCandidates();
      return;
    }
    if (!open && visible) {
      if (fullScreen) {
        // 親のベールの裏で、すぐ消す
        setVisible(false);
        return;
      }
      setClosing(true);
      const t = window.setTimeout(() => {
        setVisible(false);
        setClosing(false);
      }, 220);
      return () => window.clearTimeout(t);
    }
    // visible は閉じアニメ用。open の変化だけで動かす
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const send = async () => {
    const text = message.trim();
    if (!text || sending) return;
    const nextChat: ChatTurn[] = [...chat, { role: "user", text }];
    setChat(nextChat);
    setMessage("");
    setSending(true);
    try {
      const res = await fetch("/api/projects/coach/next-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "reply", ...payloadBase(), message: text, history: chat }),
      });
      const data = (await res.json()) as { question?: unknown; candidate?: unknown };
      const question =
        typeof data.question === "string" && data.question.trim()
          ? data.question.trim()
          : tx("それができたら、誰がどうなっていたらうれしい？", "If that happens, who changes and how?");
      setChat([...nextChat, { role: "ai", text: question }]);
      const candidate = typeof data.candidate === "string" ? data.candidate.trim() : "";
      if (candidate) {
        setCandidates((prev) => (prev.includes(candidate) ? prev : [...prev, candidate]));
      }
    } catch {
      setChat([
        ...nextChat,
        { role: "ai", text: tx("うまく届かなかった。もう一度送ってみて。", "That didn’t go through. Try again.") },
      ]);
    } finally {
      setSending(false);
    }
  };

  const submit = async () => {
    const title = draft.trim();
    if (!title) {
      setError(tx("候補から選ぶか、書いてください", "Pick one or write your own"));
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSubmit(title);
      (onSubmitted ?? onClose)();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("追加できませんでした", "Could not add the step"));
    } finally {
      setSaving(false);
    }
  };

  if (!visible) return null;

  const wp = (waypointTitle ?? "").trim();

  return (
    <div
      className={`fixed inset-0 flex justify-center ${
        fullScreen
          ? "z-[400] bg-white"
          : `z-[200] items-end ${closing ? "roadmap-phase-sheet-root-out" : "roadmap-phase-sheet-root-in"}`
      }`}
      role="presentation"
    >
      <button
        type="button"
        className={`absolute inset-0 border-0 bg-black/40 ${
          closing ? "roadmap-phase-sheet-backdrop-out" : "roadmap-phase-sheet-backdrop-in"
        }`}
        aria-label={tx("閉じる", "Close")}
        onClick={onClose}
      />
      <div
        className={`relative z-10 flex w-full max-w-lg flex-col overflow-hidden bg-white ${
          fullScreen
            ? "h-dvh pt-[env(safe-area-inset-top)]"
            : `max-h-[88dvh] rounded-t-2xl shadow-[0_-12px_40px_rgba(0,0,0,0.15)] sm:mx-4 sm:mb-4 sm:rounded-2xl ${
                closing ? "roadmap-phase-sheet-panel-out" : "roadmap-phase-sheet-panel-in"
              }`
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="roadmap-next-step-title"
        onClick={(e) => e.stopPropagation()}
      >
        {fullScreen ? null : (
          <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-zinc-200 sm:hidden" aria-hidden />
        )}
        <div
          className={`flex shrink-0 items-center gap-3 px-4 pb-2 pt-3 ${
            fullScreen ? "flex-row-reverse justify-end" : "justify-between"
          }`}
        >
          <h2
            id="roadmap-next-step-title"
            className={`inline-flex items-center gap-1.5 ${fullScreen ? "text-[20px] font-black" : "text-[13px] font-bold"}`}
            style={{ color: VIOLET }}
          >
            <Sparkles className="h-4 w-4" aria-hidden />
            {isFirst ? tx("最初の一歩を決める", "Decide your first step") : tx("次のステップを決める", "Decide the next step")}
          </h2>
          <button
            type="button"
            className="rounded-full p-2 text-zinc-500 hover:bg-zinc-100"
            onClick={onClose}
            aria-label={fullScreen ? tx("戻る", "Back") : tx("閉じる", "Close")}
          >
            {fullScreen ? <ArrowLeft className="h-5 w-5" aria-hidden /> : <X className="h-4 w-4" />}
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-2">
          {wp ? (
            <div className="flex items-start gap-3 border-b border-zinc-100 pb-3">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white">
                <Flag className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold text-zinc-400">
                  {tx("向かっている中間地点", "Heading toward")}
                </p>
                <p className="mt-0.5 text-[14px] font-semibold leading-snug text-zinc-900">{wp}</p>
                {onReviewWaypoint ? (
                  <button
                    type="button"
                    onClick={onReviewWaypoint}
                    className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold text-orange-600"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden />
                    {tx("目印を見直す", "Review the waypoint")}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="mt-3 flex rounded-full bg-zinc-100 p-[3px]" role="tablist">
            {(
              [
                ["ai", tx("AIと考える", "Think with AI")],
                ["members", tx("仲間に聞く", "Ask teammates")],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`flex-1 rounded-full py-2 text-[13px] font-semibold transition ${
                  tab === key ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "ai" ? (
            <div className="pt-3">
              <p className="max-w-[90%] rounded-2xl bg-violet-50 px-3.5 py-2.5 text-[14px] leading-relaxed text-violet-950">
                {isFirst
                  ? tx(
                      "1週間後、どうなっていたらうれしい？小さくて大丈夫。候補から選んでもいいよ。",
                      "Where would you like to be in a week? Small is fine. You can pick one of these.",
                    )
                  : wp
                  ? tx(
                      "中間地点に近づくために、次はどうなっていたい？候補を出してみたよ。",
                      "To get closer to the waypoint, what should be true next? Here are some ideas.",
                    )
                  : tx("次はどうなっていたい？候補を出してみたよ。", "What should be true next? Here are some ideas.")}
              </p>

              <div className="mt-1">
                {loadingCandidates ? (
                  <div className="space-y-3 py-3" aria-label={tx("候補を考えています", "Thinking of ideas")}>
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-4 animate-pulse rounded bg-zinc-100" style={{ width: `${80 - i * 12}%` }} />
                    ))}
                  </div>
                ) : (
                  candidates.map((c) => {
                    const selected = draft.trim() === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setDraft(c);
                          setError("");
                        }}
                        className={`flex w-full items-center justify-between gap-2 border-b border-zinc-100 py-3 text-left text-[14px] leading-snug transition active:scale-[0.98] active:brightness-[0.85] ${
                          selected ? "font-semibold" : "text-zinc-800"
                        }`}
                        style={selected ? { color: VIOLET } : undefined}
                      >
                        <span>{c}</span>
                        <Check className={`h-4 w-4 shrink-0 ${selected ? "" : "invisible"}`} aria-hidden />
                      </button>
                    );
                  })
                )}
              </div>

              {chat.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {chat.map((t, i) => (
                    <p
                      key={i}
                      className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed ${
                        t.role === "ai" ? "bg-violet-50 text-violet-950" : "ml-auto bg-orange-50 text-zinc-900"
                      }`}
                    >
                      {t.text}
                    </p>
                  ))}
                </div>
              ) : null}

              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  placeholder={tx("自分の考えを書いて相談する", "Share your idea to talk it through")}
                  className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-zinc-200 px-3 text-[14px] outline-none focus:border-violet-400"
                />
                <button
                  type="button"
                  onClick={() => void send()}
                  disabled={sending || !message.trim()}
                  aria-label={tx("送る", "Send")}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white transition active:scale-[0.98] active:brightness-[0.85] disabled:opacity-40"
                  style={{ background: VIOLET }}
                >
                  <Send className="h-4 w-4" aria-hidden />
                </button>
              </div>
            </div>
          ) : (
            <p className="py-6 text-[13px] leading-relaxed text-zinc-500">
              {tx(
                "メンバーに「次のステップ、どうする？」と聞いて、意見を集められるようにする予定です。",
                "Soon you’ll be able to ask teammates what the next step should be.",
              )}
            </p>
          )}
        </div>

        <div className="shrink-0 border-t border-zinc-100 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <label htmlFor="roadmap-next-step-draft" className="text-[11px] font-semibold text-zinc-400">
            {isFirst
              ? tx("最初の一歩（選ぶか、自分で書く）", "First step (pick or write your own)")
              : tx("次のステップ（選ぶか、自分で書く）", "Next step (pick or write your own)")}
          </label>
          <input
            id="roadmap-next-step-draft"
            type="text"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setError("");
            }}
            placeholder={isFirst
                ? tx("例：友達1人に話して、感想をもらえている", "e.g. Told one friend and got their reaction")
                : tx("例：友達10人の悩みが集まっている", "e.g. 10 friends’ worries are collected")}
            className="mt-1 min-h-[42px] w-full rounded-xl border border-zinc-200 px-3 text-[14px] outline-none focus:border-violet-400"
          />
          <p className="mt-1 text-[11px] text-zinc-400">
            {tx("「〜している」「〜できている」で終わると書きやすいです", "Ending with “…is done / is true” works well")}
          </p>
          {error ? <p className="mt-1 text-[12px] text-red-600">{error}</p> : null}
          <button
            type="button"
            onClick={() => void submit()}
            disabled={saving}
            className="mt-2 min-h-[46px] w-full rounded-xl text-[15px] font-semibold text-white transition active:scale-[0.98] active:brightness-[0.85] disabled:opacity-60"
            style={{ background: VIOLET }}
          >
            {saving
              ? tx("追加しています…", "Adding…")
              : isFirst
                ? tx("これを最初の一歩にする", "Make this my first step")
                : tx("これを次のステップにする", "Make this the next step")}
          </button>
        </div>
      </div>
    </div>
  );
}
