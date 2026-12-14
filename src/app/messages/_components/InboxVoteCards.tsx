"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Vote } from "lucide-react";
import { voteAppleBtnCompact } from "@/components/projects/idea-voting/voteUi";
import { fetchEvents, type IdeaVoteEventWithCount } from "@/lib/projects/ideaVoting/ideaVotingApi";
import { isVoteEventClosed } from "@/lib/projects/ideaVoting/types";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { supabase } from "@/lib/supabase";

type Props = {
  projectId: string;
};

/**
 * サイズは維持。白カード＋細いオレンジ帯。
 * アイコン円はオレンジ塗り＋白アイコン。CTA は Apple 風カプセル。
 */
const CARD_SHELL =
  "relative flex w-[8rem] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white";

const CARD_TITLE =
  "min-h-0 w-full min-w-0 flex-1 truncate text-center text-[13px] font-extrabold leading-snug tracking-tight text-zinc-900";

/** 作成カード: 破線・グレー地・帯なし（既存の投票カードと区別する） */
const CREATE_SHELL =
  "group flex w-[8rem] shrink-0 snap-start flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-zinc-300 bg-zinc-50 px-2 transition-colors hover:border-[#FF9600]/60 hover:bg-[#FF9600]/5 active:bg-[#FF9600]/10";

/** 「選択肢 3 · あと2日」のような補足 */
function voteMeta(ev: IdeaVoteEventWithCount, tx: (ja: string, en: string) => string): string {
  const parts = [tx(`選択肢 ${ev.optionCount}`, `${ev.optionCount} options`)];
  if (ev.closesAt) {
    const ms = new Date(ev.closesAt).getTime() - Date.now();
    if (Number.isFinite(ms) && ms > 0) {
      const days = Math.floor(ms / 86_400_000);
      const hours = Math.max(1, Math.floor(ms / 3_600_000));
      parts.push(days >= 1 ? tx(`あと${days}日`, `${days}d left`) : tx(`あと${hours}時間`, `${hours}h left`));
    }
  }
  return parts.join(" · ");
}

/** プロジェクトメッセージ: 検索欄と名前一覧のあいだに置く投票カード */
export function InboxVoteCards({ projectId }: Props) {
  const [events, setEvents] = useState<IdeaVoteEventWithCount[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) {
      setReady(true);
      return;
    }
    try {
      const list = await fetchEvents(projectId);
      setEvents(list.filter((ev) => !isVoteEventClosed(ev)));
    } catch (e) {
      console.warn("inbox vote cards", e);
      setEvents([]);
    } finally {
      setReady(true);
    }
  }, [projectId]);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  if (!ready) return null;

  return <InboxVoteCardsStrip projectId={projectId} events={events} />;
}

/** 表示のみ（データ取得なし） */
export function InboxVoteCardsStrip({ projectId, events }: Props & { events: IdeaVoteEventWithCount[] }) {
  const router = useRouter();
  const { tx } = useI18n();

  return (
    /*
      横パディングを外側に置くと overflow のクリップ枠（額縁）になり、
      スクロール中にカードが画面端より内側で切れる。スクロール面は全幅にし、
      余白は内側スペーサーだけにする（カードサイズは変えない）。
    */
    <div className="shrink-0 border-b border-zinc-100 bg-white py-2.5">
      <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="w-4 shrink-0" aria-hidden />

        {/* 新規作成: 破線の「空きスロット」風。実在の投票（白カード＋オレンジ帯）と見た目を分ける */}
        <button
          type="button"
          onClick={() => router.push(`/projects/${projectId}/ideas/new`)}
          className={CREATE_SHELL}
          style={{ minHeight: "10.5rem" }}
          aria-label={tx("新しい投票を作る", "Create a new vote")}
        >
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-dashed border-[#FF9600]/60 text-[#FF9600] transition-colors group-hover:border-[#FF9600] group-active:bg-[#FF9600]/10">
            <Plus className="h-5 w-5" strokeWidth={2.5} aria-hidden />
          </span>
          <span className="text-[13px] font-bold tracking-tight text-zinc-500">{tx("新しい投票", "New vote")}</span>
          <span className="text-[11px] font-medium text-[#FF9600]">{tx("＋ 作成する", "+ Create")}</span>
        </button>

        {events.map((ev) => (
          <article key={ev.id} className={CARD_SHELL} style={{ minHeight: "10.5rem" }}>
            <div className="h-1.5 w-full bg-[#FF9600]" aria-hidden />
            <div className="flex min-h-0 flex-1 flex-col items-stretch px-2 pb-3 pt-2">
              <span className="mx-auto mb-1.5 inline-flex items-center gap-1 rounded-full bg-[#FF9600]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#E07F00]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#FF9600]" aria-hidden />
                {tx("投票受付中", "Open")}
              </span>
              <span className="mx-auto mb-1.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#FF9600] text-white">
                <Vote className="h-[18px] w-[18px]" strokeWidth={2.25} aria-hidden />
              </span>
              <p className={CARD_TITLE} title={ev.title}>
                {ev.title}
              </p>
              <p className="mt-0.5 truncate text-center text-[10px] font-medium text-zinc-400">
                {voteMeta(ev, tx)}
              </p>
              <button
                type="button"
                onClick={() =>
                  router.push(`/projects/${projectId}/ideas?event=${encodeURIComponent(ev.id)}`)
                }
                className={voteAppleBtnCompact}
              >
                {tx("投票する", "Vote")}
              </button>
            </div>
          </article>
        ))}

        <div className="w-4 shrink-0" aria-hidden />
      </div>
    </div>
  );
}
