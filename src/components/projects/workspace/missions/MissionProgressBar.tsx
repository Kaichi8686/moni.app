"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

/** ゲーム風の太い進捗バー（ロードマップのマスと同じオレンジ） */
export function MissionProgressBar({ done, total, className = "" }: { done: number; total: number; className?: string }) {
  const { tx } = useI18n();
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div
        className="relative h-4 flex-1 overflow-hidden rounded-full bg-[#E5E5E5]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label={tx(`ミッション ${done}/${total} クリア`, `${done}/${total} missions clear`)}
      >
        <div
          className="relative h-full rounded-full bg-[#FF9600] transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        >
          {pct > 8 ? (
            <span className="absolute inset-x-2 top-1 h-1 rounded-full bg-white/35" aria-hidden />
          ) : null}
        </div>
      </div>
      <span className="shrink-0 text-[14px] font-black tabular-nums text-[#D97706]">
        {done}/{total}
      </span>
    </div>
  );
}
