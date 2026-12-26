"use client";

import { ChevronRight } from "lucide-react";
import { useMemo } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { isIssueAssignedTo } from "@/lib/workspace/issueAssignees";
import { isoToDateInput } from "@/lib/workspace/issueWork";
import { isMissionDoing } from "@/lib/workspace/missionHelpers";
import { sortIssuesByDueDate } from "@/lib/workspace/sortIssuesByDueDate";
import { resolveGenreMeta } from "@/lib/workspace/taskGenres";
import type { CustomTaskGenreDef, Issue } from "@/lib/workspace/types";

const MAX_ITEMS = 3;

type Props = {
  issues: Issue[];
  /** 自分の担当を優先する（担当がひとつもなければプロジェクト全体） */
  userId?: string | null;
  customGenres?: CustomTaskGenreDef[];
  onSelect: (issue: Issue) => void;
};

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysBetween(fromKey: string, toKey: string): number {
  const a = Date.UTC(+fromKey.slice(0, 4), +fromKey.slice(5, 7) - 1, +fromKey.slice(8, 10));
  const b = Date.UTC(+toKey.slice(0, 4), +toKey.slice(5, 7) - 1, +toKey.slice(8, 10));
  return Math.round((b - a) / 86_400_000);
}

/**
 * 概要画面の「期限が近い課題」。期限を過ぎたものから、期限が近い順に3つ。
 * チェックや追加・日付変更のボタンは置かず、行をタップすると課題を開く。
 */
export function OverviewDueSoonTasks({ issues, userId, customGenres = [], onSelect }: Props) {
  const { tx, locale } = useI18n();
  const isEn = locale === "en";

  const items = useMemo(() => {
    // まだ始めていなくて日にちも決めていないものは、期限が近いとは言えないので出さない
    const open = issues.filter(
      (issue) =>
        issue.status !== "done" && issue.status !== "cancelled" && issue.status !== "paused" && (Boolean(issue.dueDate) || isMissionDoing(issue)),
    );
    const mine = userId ? open.filter((issue) => isIssueAssignedTo(issue, userId)) : [];
    return sortIssuesByDueDate(mine.length > 0 ? mine : open).slice(0, MAX_ITEMS);
  }, [issues, userId]);

  if (items.length === 0) return null;
  const today = todayKey();

  return (
    <section>
      <h3 className="mb-1 text-[13px] font-bold text-[#202124]">{tx("期限が近いミッション", "Due soon")}</h3>
      <ul className="flex flex-col">
        {items.map((issue, index) => {
          const meta = resolveGenreMeta(issue.genre, customGenres);
          const dueKey = isoToDateInput(issue.dueDate);
          let dueText = tx("期限なし", "No due date");
          let late = false;
          if (dueKey) {
            const diff = daysBetween(today, dueKey);
            const md = `${Number(dueKey.slice(5, 7))}/${Number(dueKey.slice(8, 10))}`;
            if (diff < 0) {
              late = true;
              dueText = tx(`${-diff}日すぎてる`, `${-diff} day${-diff === 1 ? "" : "s"} late`);
            } else if (diff === 0) {
              dueText = tx("今日まで", "Due today");
            } else {
              dueText = tx(`あと${diff}日 ・ ${md}`, `${diff} day${diff === 1 ? "" : "s"} left · ${md}`);
            }
          }
          return (
            <li key={issue.id} className={index < items.length - 1 ? "border-b border-[#E8EAED]" : ""}>
              <button
                type="button"
                onClick={() => onSelect(issue)}
                className="flex min-h-11 w-full items-center gap-3 py-3 text-left transition active:scale-[0.98] active:brightness-[0.85]"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                  <span className="truncate text-[15px] font-medium text-[#202124]">{issue.title}</span>
                  <span className="flex items-center gap-1.5 text-[12px] text-[#5F6368]">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${meta.iconBg}`} aria-hidden />
                    <span className="truncate">{isEn ? meta.en : meta.ja}</span>
                    <span aria-hidden>・</span>
                    <span className={late ? "shrink-0 font-bold text-[#D93025]" : "shrink-0"}>{dueText}</span>
                  </span>
                </span>
                <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#9AA0A6]" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
