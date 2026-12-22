"use client";

import { useCallback, useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { GoalChallenge, GoalChallengeNote } from "@/lib/projects/goalJourney";
import type { Member } from "@/lib/workspace/types";

type ChatTurn = { role: "user" | "ai"; text: string };

type SimilarPrompt = {
  matchId: string;
  matchTitle: string;
  question: string;
  draftTitle: string;
  draftDetail: string;
};

type Props = {
  bigGoal: string;
  subgoalTitle: string;
  challenges: GoalChallenge[];
  notes: GoalChallengeNote[];
  members: Member[];
  groupMemberIds: string[];
  uid: string;
  isLeader: boolean;
  busy: boolean;
  onAdd: (title: string, detail: string) => Promise<void>;
  onAssign: (challengeId: string, assigneeId: string | null) => Promise<void>;
  onToggleDone: (challengeId: string, done: boolean) => Promise<void>;
  onNote: (challengeId: string, note: string) => Promise<void>;
  onMerge: (targetId: string, note: string) => Promise<void>;
};

export function GoalChallengeBoard({
  bigGoal,
  subgoalTitle,
  challenges,
  notes,
  members,
  groupMemberIds,
  uid,
  isLeader,
  busy,
  onAdd,
  onAssign,
  onToggleDone,
  onNote,
  onMerge,
}: Props) {
  const { tx } = useI18n();
  const [rough, setRough] = useState("");
  const [draft, setDraft] = useState("");
  const [detail, setDetail] = useState("");
  const [questions, setQuestions] = useState<string[]>([]);
  const [candidates, setCandidates] = useState<string[]>([]);
  const [chat, setChat] = useState<ChatTurn[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");
  const [similar, setSimilar] = useState<SimilarPrompt | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const openChallenges = challenges.filter((item) => !item.mergedInto);
  const groupMembers = members.filter((member) => groupMemberIds.includes(member.id));

  const loadCandidates = useCallback(async () => {
    setAiBusy(true);
    try {
      const res = await fetch("/api/projects/goal-challenges/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "candidates", bigGoal, subgoal: subgoalTitle }),
      });
      const data = (await res.json()) as { candidates?: unknown; offline?: boolean };
      const list = Array.isArray(data.candidates)
        ? data.candidates.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        : [];
      setCandidates(list.slice(0, 3));
      setOffline(Boolean(data.offline));
    } catch {
      setCandidates([]);
      setOffline(true);
    } finally {
      setAiBusy(false);
    }
  }, [bigGoal, subgoalTitle]);

  useEffect(() => {
    void loadCandidates();
  }, [loadCandidates]);

  async function askAi() {
    const text = rough.trim();
    if (!text || aiBusy) return;
    const nextChat: ChatTurn[] = [...chat, { role: "user", text }];
    setChat(nextChat);
    setRough("");
    setAiBusy(true);
    setError("");
    try {
      const res = await fetch("/api/projects/goal-challenges/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "refine",
          bigGoal,
          subgoal: subgoalTitle,
          message: text,
          history: nextChat,
        }),
      });
      const data = (await res.json()) as {
        challenge?: string;
        questions?: unknown;
        offline?: boolean;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || tx("AIに聞けませんでした", "Couldn’t ask AI"));
      const challenge = typeof data.challenge === "string" && data.challenge.trim() ? data.challenge.trim() : text;
      const nextQuestions = Array.isArray(data.questions)
        ? data.questions.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, 2)
        : [];
      setDraft(challenge);
      setQuestions(nextQuestions);
      setOffline(Boolean(data.offline));
      setChat((prev) => [
        ...prev,
        {
          role: "ai",
          text: data.offline
            ? tx("いまはAIが使えません。書いた文をそのまま直せます。", "AI is unavailable. You can edit your own words.")
            : nextQuestions[0] || tx("この課題文でよければ、保存できます。", "Save this challenge if it looks right."),
        },
      ]);
    } catch (e) {
      setDraft(text);
      setOffline(true);
      setError(e instanceof Error ? e.message : tx("手入力で続けられます", "You can continue by typing"));
    } finally {
      setAiBusy(false);
    }
  }

  async function saveDraft() {
    const title = draft.trim();
    if (!title || busy) return;
    setError("");
    try {
      const res = await fetch("/api/projects/goal-challenges/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "similar",
          bigGoal,
          subgoal: subgoalTitle,
          message: title,
          existing: openChallenges.map((item) => ({ id: item.id, title: item.title })),
        }),
      });
      const data = (await res.json()) as { matchId?: string; matchTitle?: string; question?: string };
      if (data.matchId && data.matchTitle) {
        setSimilar({
          matchId: data.matchId,
          matchTitle: data.matchTitle,
          question: data.question || tx(`「${data.matchTitle}」と同じ課題ですか？`, `Is this the same as “${data.matchTitle}”?`),
          draftTitle: title,
          draftDetail: detail.trim(),
        });
        return;
      }
      await onAdd(title, detail.trim());
      setDraft("");
      setDetail("");
      setQuestions([]);
      setChat([]);
    } catch {
      await onAdd(title, detail.trim());
      setDraft("");
      setDetail("");
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="rounded-2xl border border-orange-100 bg-orange-50/50 p-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-orange-600" aria-hidden />
          <h3 className="text-sm font-bold text-zinc-900">{tx("AIと課題を考える", "Think through challenges with AI")}</h3>
        </div>
        <p className="mt-1 text-[12px] leading-relaxed text-zinc-600">
          {tx(
            "「なんか続かない」くらいの一言で大丈夫です。足りないところだけ聞きます。",
            "A rough line is enough. I’ll only ask what’s missing.",
          )}
        </p>
        {offline ? (
          <p className="mt-2 text-[12px] text-amber-800">
            {tx("AIが使えないときは、下の欄に自分で書いて保存できます。", "If AI is unavailable, type the challenge yourself and save.")}
          </p>
        ) : null}

        <div className="mt-3 space-y-2">
          <p className="text-[11px] font-semibold text-zinc-500">{tx("よくある課題", "Common challenges")}</p>
          {aiBusy && candidates.length === 0 ? (
            <p className="text-[12px] text-zinc-500">{tx("候補を考えています…", "Looking for ideas…")}</p>
          ) : (
            candidates.map((candidate) => (
              <button
                key={candidate}
                type="button"
                onClick={() => {
                  setDraft(candidate);
                  setQuestions([]);
                }}
                className="block w-full rounded-xl border border-orange-100 bg-white px-3 py-2 text-left text-[13px] text-zinc-800"
              >
                {candidate}
              </button>
            ))
          )}
        </div>

        {chat.length > 0 ? (
          <div className="mt-3 space-y-2">
            {chat.map((turn, index) => (
              <p
                key={`${turn.role}-${index}`}
                className={`max-w-[92%] rounded-2xl px-3 py-2 text-[13px] leading-relaxed ${
                  turn.role === "ai" ? "bg-white text-zinc-800" : "ml-auto bg-orange-100 text-zinc-900"
                }`}
              >
                {turn.text}
              </p>
            ))}
          </div>
        ) : null}

        {questions.length > 0 ? (
          <ul className="mt-3 space-y-1">
            {questions.map((question) => (
              <li key={question} className="text-[13px] font-medium text-orange-900">
                {question}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-3 flex gap-2">
          <input
            value={rough}
            onChange={(event) => setRough(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                void askAi();
              }
            }}
            placeholder={tx("例: なんか続かない", "e.g. I just can’t keep going")}
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-orange-200 bg-white px-3 text-sm outline-none focus:border-orange-400"
          />
          <button
            type="button"
            disabled={aiBusy || !rough.trim()}
            onClick={() => void askAi()}
            className="min-h-11 rounded-xl bg-zinc-900 px-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            {tx("整える", "Shape")}
          </button>
        </div>

        <label className="mt-3 block">
          <span className="text-[11px] font-semibold text-zinc-500">{tx("保存する課題文", "Challenge to save")}</span>
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={2}
            placeholder={tx("AIの案を直しても、自分で書いても大丈夫です", "Edit the suggestion, or write your own")}
            className="mt-1 w-full rounded-xl border border-orange-200 bg-white px-3 py-2 text-sm outline-none focus:border-orange-400"
          />
        </label>
        <input
          value={detail}
          onChange={(event) => setDetail(event.target.value)}
          placeholder={tx("一言補足（任意）", "Optional note")}
          className="mt-2 min-h-11 w-full rounded-xl border border-orange-200 bg-white px-3 text-sm outline-none focus:border-orange-400"
        />
        {error ? <p className="mt-2 text-[12px] text-rose-700">{error}</p> : null}
        <button
          type="button"
          disabled={busy || !draft.trim()}
          onClick={() => void saveDraft()}
          className="mt-3 min-h-11 w-full rounded-full bg-orange-500 text-sm font-bold text-white disabled:opacity-40"
        >
          {tx("この課題を一覧に入れる", "Add this challenge to the list")}
        </button>
      </section>

      <section className="rounded-2xl border border-zinc-200 bg-white p-4">
        <h3 className="text-sm font-bold text-zinc-900">{tx("このグループの課題", "Challenges in this group")}</h3>
        <p className="mt-1 text-[12px] text-zinc-500">
          {isLeader
            ? tx("リーダーは、課題をメンバーに割り振れます。", "The leader can assign challenges to members.")
            : tx("近い課題があれば「自分もこれ」で一言足せます。", "If one matches you, tap “This is me too” and add a note.")}
        </p>
        <ul className="mt-3 space-y-3">
          {openChallenges.length === 0 ? (
            <li className="text-[13px] text-zinc-500">{tx("まだ課題はありません。", "No challenges yet.")}</li>
          ) : (
            openChallenges.map((challenge) => {
              const challengeNotes = notes.filter((note) => note.challengeId === challenge.id);
              const mine = challenge.assigneeId === uid;
              return (
                <li key={challenge.id} className="rounded-xl border border-zinc-100 bg-zinc-50/70 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-zinc-900">{challenge.title}</p>
                      {challenge.detail ? <p className="mt-1 text-[12px] text-zinc-600">{challenge.detail}</p> : null}
                    </div>
                    {mine || isLeader ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onToggleDone(challenge.id, challenge.status !== "done")}
                        className="shrink-0 text-[12px] font-semibold text-orange-700"
                      >
                        {challenge.status === "done" ? tx("戻す", "Reopen") : tx("できた", "Done")}
                      </button>
                    ) : null}
                  </div>
                  {isLeader ? (
                    <label className="mt-2 block text-[12px] text-zinc-600">
                      {tx("担当", "Assignee")}
                      <select
                        value={challenge.assigneeId ?? ""}
                        disabled={busy}
                        onChange={(event) => void onAssign(challenge.id, event.target.value || null)}
                        className="mt-1 min-h-10 w-full rounded-lg border border-zinc-200 bg-white px-2 text-sm"
                      >
                        <option value="">{tx("まだ割り振らない", "Not assigned")}</option>
                        {groupMembers.map((member) => (
                          <option key={member.id} value={member.id}>
                            {member.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <p className="mt-2 text-[12px] text-zinc-500">
                      {challenge.assigneeId
                        ? tx(
                            `担当: ${members.find((member) => member.id === challenge.assigneeId)?.name ?? "メンバー"}`,
                            `Assignee: ${members.find((member) => member.id === challenge.assigneeId)?.name ?? "Member"}`,
                          )
                        : tx("担当はまだ決まっていません", "No assignee yet")}
                    </p>
                  )}
                  {challengeNotes.length > 0 ? (
                    <ul className="mt-2 space-y-1">
                      {challengeNotes.map((note) => (
                        <li key={`${note.challengeId}-${note.userId}`} className="text-[12px] text-zinc-600">
                          {members.find((member) => member.id === note.userId)?.name ?? tx("メンバー", "Member")}
                          {note.note ? `：${note.note}` : tx("：自分もこれ", ": me too")}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <div className="mt-2 flex gap-2">
                    <input
                      value={noteDrafts[challenge.id] ?? ""}
                      onChange={(event) =>
                        setNoteDrafts((prev) => ({ ...prev, [challenge.id]: event.target.value }))
                      }
                      placeholder={tx("一言補足", "A short note")}
                      className="min-h-10 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-2 text-[13px]"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onNote(challenge.id, noteDrafts[challenge.id] ?? "")}
                      className="min-h-10 shrink-0 rounded-lg bg-zinc-900 px-3 text-[12px] font-semibold text-white"
                    >
                      {tx("自分もこれ", "This is me too")}
                    </button>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      </section>

      {similar ? (
        <div className="fixed inset-0 z-[220] flex items-end justify-center bg-black/30 p-4 sm:items-center">
          <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow-xl" role="dialog" aria-modal="true">
            <p className="text-sm font-semibold text-zinc-900">{similar.question}</p>
            <p className="mt-2 text-[13px] text-zinc-600">{similar.draftTitle}</p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="min-h-11 flex-1 rounded-full border border-zinc-200 text-sm font-semibold"
                onClick={() => {
                  const pending = similar;
                  setSimilar(null);
                  void onAdd(pending.draftTitle, pending.draftDetail).then(() => {
                    setDraft("");
                    setDetail("");
                    setQuestions([]);
                    setChat([]);
                  });
                }}
              >
                {tx("ちがう課題", "Different challenge")}
              </button>
              <button
                type="button"
                className="min-h-11 flex-1 rounded-full bg-orange-500 text-sm font-bold text-white"
                onClick={() => {
                  const pending = similar;
                  setSimilar(null);
                  void onMerge(pending.matchId, pending.draftDetail || pending.draftTitle).then(() => {
                    setDraft("");
                    setDetail("");
                    setQuestions([]);
                    setChat([]);
                  });
                }}
              >
                {tx("同じなのでまとめる", "Same — merge them")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
