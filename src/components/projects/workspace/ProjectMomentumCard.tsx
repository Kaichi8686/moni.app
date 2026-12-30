"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Flame, Trophy, UserPlus } from "lucide-react";
import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { loadMomentumEvents } from "@/lib/gamification/loadMomentum";
import { computeProjectMomentum, type MomentumEvent } from "@/lib/gamification/momentum";
import { PROJECT_ACTIVITY_EVENT } from "@/lib/projects/projectActivity";
import { supabase } from "@/lib/supabase";
import type { Member } from "@/lib/workspace/types";

type Props = { projectId: string; userId: string | null; members: Member[] };

const PRESS = "active:scale-[0.98] active:brightness-[0.85]";
const WEEKDAYS = { ja: ["日", "月", "火", "水", "木", "金", "土"], en: ["S", "M", "T", "W", "T", "F", "S"] };

/** 概要の「続けるしくみ」：連続記録・今日の仲間・月間最優秀社員 */
export function ProjectMomentumCard({ projectId, userId, members }: Props) {
  const [events, setEvents] = useState<MomentumEvent[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      if (!supabase) return;
      loadMomentumEvents(supabase, [projectId])
        .then((next) => {
          if (!cancelled) setEvents(next);
        })
        .catch(() => undefined);
    };
    load();
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    window.addEventListener(PROJECT_ACTIVITY_EVENT, load);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.removeEventListener(PROJECT_ACTIVITY_EVENT, load);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [projectId]);

  const nudge = useCallback(
    async (memberId: string) => {
      const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
      const res = await fetch("/api/projects/nudge", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
        body: JSON.stringify({ projectId, memberId }),
      });
      if (!res.ok) throw new Error("nudge failed");
    },
    [projectId],
  );

  // 読めるまでは「0日」と見せない
  if (!events) return null;
  return <MomentumCardView projectId={projectId} userId={userId} members={members} events={events} onNudge={nudge} />;
}

export function MomentumCardView({
  projectId,
  userId,
  members,
  events,
  onNudge,
}: Props & { events: MomentumEvent[]; onNudge: (memberId: string) => Promise<void> }) {
  const { tx, locale } = useI18n();
  const [nudges, setNudges] = useState<Record<string, "sending" | "sent" | "error">>({});
  const m = useMemo(() => computeProjectMomentum(events, members.map((x) => x.id)), [events, members]);
  const nameOf = (id: string) => members.find((x) => x.id === id)?.name ?? tx("元メンバー", "Former member");
  const isTeam = members.length >= 2;
  const top = m.scores.filter((s) => s.points === m.scores[0]?.points);
  const monthNo = Number(m.month.slice(5));
  const lastMonthNo = Number(m.lastMonth.slice(5));

  async function send(id: string) {
    setNudges((prev) => ({ ...prev, [id]: "sending" }));
    try {
      await onNudge(id);
      setNudges((prev) => ({ ...prev, [id]: "sent" }));
    } catch {
      setNudges((prev) => ({ ...prev, [id]: "error" }));
    }
  }

  const message = m.doneToday
    ? tx("今日の分はできました。また明日！", "Today’s done. See you tomorrow!")
    : m.streak > 0
      ? tx(`今日ひとつ進めると、${m.streak + 1}日連続になります`, `Finish one thing today to reach ${m.streak + 1} days`)
      : m.best > 0
        ? tx("今日ひとつ進めて、また始めよう", "Finish one thing today and start again")
        : tx("ミッションをひとつ終えると、記録が始まります", "Finish one mission to start your streak");

  return (
    <section className="rounded-2xl border border-[#E8EAED] bg-white" aria-label={tx("続けた記録", "Momentum")}>
      <div className="p-4">
        <div className="flex items-center gap-3">
          <Flame
            className={`h-10 w-10 shrink-0 ${m.doneToday ? "fill-[#FFB020] text-[#FF7A00]" : "fill-zinc-100 text-zinc-300"}`}
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            <p className="text-[22px] font-black leading-tight tabular-nums text-[#202124]">
              {tx(`${m.streak}日連続`, `${m.streak}-day streak`)}
            </p>
            <p className="text-[12px] leading-relaxed text-[#5F6368]">{message}</p>
          </div>
          {m.best > 0 ? (
            <p className="shrink-0 text-[12px] tabular-nums text-[#5F6368]">
              {tx(`最長 ${m.best}日`, `Best ${m.best}`)}
            </p>
          ) : null}
        </div>
        <ol className="mt-3 grid grid-cols-7">
          {m.week.map((d, i) => (
            <li key={d.date} className="flex flex-col items-center gap-1">
              <span className={`text-[11px] ${i === 6 ? "font-bold text-[#E65100]" : "text-[#5F6368]"}`}>
                {i === 6 ? tx("今日", "Today") : WEEKDAYS[locale === "en" ? "en" : "ja"][new Date(`${d.date}T00:00:00Z`).getUTCDay()]}
              </span>
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full ${
                  d.done ? "bg-[#FF9600] text-white" : i === 6 ? "border-2 border-dashed border-[#FFB54D]" : "bg-zinc-100"
                }`}
              >
                {d.done ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : null}
                <span className="sr-only">{d.done ? tx("進めた", "Done") : tx("記録なし", "None")}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      {isTeam ? (
        <>
          <ul className="border-t border-[#E8EAED] px-4 py-2">
            {members.map((member) => {
              const done = m.activeToday.has(member.id);
              const days = m.memberStreaks[member.id] ?? 0;
              const state = nudges[member.id];
              return (
                <li key={member.id} className="flex min-h-14 items-center gap-3">
                  <MemberAvatarBubble userId={member.id} name={member.name} avatarUrl={member.avatarUrl} size="sm" className="!h-9 !w-9" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-bold text-[#202124]">{member.name}</p>
                    <p className="text-[12px] tabular-nums text-[#5F6368]">
                      {state === "error"
                        ? tx("送れませんでした。もう一度お試しください", "Couldn’t send. Please try again")
                        : days > 0
                          ? tx(`${days}日連続`, `${days}-day streak`)
                          : tx("記録はこれから", "No streak yet")}
                    </p>
                  </div>
                  {done ? (
                    <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-[#C76F00]">
                      <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
                      {tx("今日すすめた", "Done today")}
                    </span>
                  ) : member.id === userId ? (
                    <span className="shrink-0 text-[12px] text-[#5F6368]">{tx("今日はまだ", "Not yet today")}</span>
                  ) : (
                    <button
                      type="button"
                      disabled={state === "sending" || state === "sent"}
                      onClick={() => void send(member.id)}
                      aria-label={tx(`${member.name}さんに声をかける`, `Nudge ${member.name}`)}
                      className={`min-h-11 shrink-0 rounded-full border border-[#E8EAED] px-4 text-[13px] font-bold text-[#E65100] disabled:text-zinc-400 ${PRESS}`}
                    >
                      {state === "sent" ? tx("声をかけた", "Nudged") : tx("声をかける", "Nudge")}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="flex items-start gap-3 border-t border-[#E8EAED] p-4">
            <Trophy className="mt-0.5 h-5 w-5 shrink-0 text-[#C76F00]" aria-hidden />
            <div className="min-w-0 text-[13px] leading-relaxed text-[#5F6368]">
              <p className="font-bold text-[#202124]">{tx("月間最優秀社員", "Employee of the month")}</p>
              {m.lastMonthTop.length > 0 ? (
                <p>
                  {tx(`${lastMonthNo}月: `, `Last month: `)}
                  <b className="text-[#C76F00]">{m.lastMonthTop.map(nameOf).join(tx("・", ", "))}</b>
                </p>
              ) : null}
              <p className="tabular-nums">
                {top.length > 0
                  ? tx(
                      `${monthNo}月のトップ: ${top.map((s) => nameOf(s.userId)).join("・")}（${top[0]!.points}pt）`,
                      `Leading now: ${top.map((s) => nameOf(s.userId)).join(", ")} (${top[0]!.points} pt)`,
                    )
                  : tx(`${monthNo}月はまだ誰もいません。最初のひとりになろう`, "No one yet this month. Be the first")}
              </p>
            </div>
          </div>
        </>
      ) : (
        <Link
          href={`/projects/${projectId}/invite`}
          className={`flex min-h-14 items-center gap-3 border-t border-[#E8EAED] px-4 py-3 text-[13px] ${PRESS}`}
        >
          <UserPlus className="h-5 w-5 shrink-0 text-[#E65100]" aria-hidden />
          <span className="min-w-0 flex-1 text-[#5F6368]">
            {tx("仲間がいると、声をかけ合いながら続けられます", "Teammates help each other keep going")}
          </span>
          <span className="shrink-0 font-bold text-[#E65100]">{tx("招待する", "Invite")}</span>
        </Link>
      )}
    </section>
  );
}
