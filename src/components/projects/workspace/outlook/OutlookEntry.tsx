"use client";

import Link from "next/link";
import { ChevronRight, Telescope } from "lucide-react";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { useOutlook } from "@/components/projects/workspace/outlook/useOutlook";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** 「見通し」の入口。向き合うときが来た課題があれば、ここで知らせる */
export function OutlookEntry({ from, className = "" }: { from?: "issues"; className?: string }) {
  const { tx } = useI18n();
  const { projectId } = useProjectWorkspace();
  const { groups } = useOutlook();
  const first = groups.due[0];
  const laterCount = groups.later.length;

  return (
    <Link
      href={`/projects/${projectId}/outlook${from ? `?from=${from}` : ""}`}
      className={`flex min-h-[56px] w-full items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left active:opacity-70 ${
        first ? "border-[#FFC266] bg-[#FFF3E0]" : "border-[#e8eaed] bg-white"
      } ${className}`}
    >
      <Telescope className="h-5 w-5 shrink-0 text-[#C76F00]" strokeWidth={2} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-bold leading-snug text-[#202124]">
          {first
            ? tx(
                groups.due.length > 1 ? `向き合うときが来た課題が${groups.due.length}つ` : "向き合うときが来たよ",
                groups.due.length > 1 ? `${groups.due.length} challenges are ready to face` : "Time to face this",
              )
            : tx("見通し", "Outlook")}
        </span>
        <span className="mt-0.5 line-clamp-1 text-[12px] text-[#5f6368]">
          {first
            ? first.title
            : laterCount > 0
              ? tx(`あとで向き合う課題 ${laterCount}つ`, `${laterCount} saved for later`)
              : tx("大きな課題は、あとにまわして置いておける", "Park big challenges here for later")}
        </span>
      </span>
      <ChevronRight className="h-[18px] w-[18px] shrink-0 text-[#80868b]" strokeWidth={2} aria-hidden />
    </Link>
  );
}
