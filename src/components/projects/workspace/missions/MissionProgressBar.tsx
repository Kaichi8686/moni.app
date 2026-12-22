"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

/** 細い進捗バー（概要タブの「いまのステップ」と同じ形・メッセージタブのオレンジ） */
export function MissionProgressBar({ done, total, className = "" }: { done: number; total: number; className?: string }) {
  const { tx } = useI18n();
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  const label = tx(`ミッション ${done}/${total} クリア`, `${done}/${total} missions clear`);
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#FFE7C2]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label={label}
      >
        <div
          className="h-full rounded-full bg-[#FF9600] transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="shrink-0 whitespace-nowrap text-[12px] tabular-nums text-[#5f6368]">{label}</span>
    </div>
  );
}
