"use client";

import Link from "next/link";
import { ChevronRight, ListChecks } from "lucide-react";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { groupFocusList } from "@/lib/projects/focusList";

/** 「見通し」の入口。いまやることの先頭と、残りの数を出す */
export function OutlookEntry({ from, className = "" }: { from?: "issues"; className?: string }) {
  const { tx } = useI18n();
  const { projectId, coachingContext } = useProjectWorkspace();
  const { now, next, issue } = groupFocusList(coachingContext.focusList);
  const empty = now.length + next.length + issue.length === 0;

  return (
    <Link
      href={`/projects/${projectId}/outlook${from ? `?from=${from}` : ""}`}
      className={`flex min-h-[56px] w-full items-center gap-3 rounded-2xl border border-[#e8eaed] bg-white px-3.5 py-2.5 text-left active:opacity-70 ${className}`}
    >
      <ListChecks className="h-5 w-5 shrink-0 text-[#C76F00]" strokeWidth={2.2} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-1 text-[14px] font-bold leading-snug text-[#202124]">
          {now[0]?.text ?? tx("見通し", "Outlook")}
        </span>
        <span className="mt-0.5 block truncate text-[12px] text-[#5f6368]">
          {empty
            ? tx("いまやること・これから・課題を書いておく", "Jot down now, next and problems")
            : tx(
                `いまやる ${now.length} ・ これから ${next.length} ・ 課題 ${issue.length}`,
                `Now ${now.length} · Next ${next.length} · Problems ${issue.length}`,
              )}
        </span>
      </span>
      <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#80868b]" strokeWidth={2} aria-hidden />
    </Link>
  );
}
