"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

/** これより多いとマスが細かくなりすぎるので、1本のバーにする */
const MAX_SEGMENTS = 12;

/** 進み具合。1ミッション＝1マスで、クリアすると1マス埋まる */
export function MissionProgressBar({
  done,
  total,
  highlight = false,
  className = "",
}: {
  done: number;
  total: number;
  /** いま埋まったマスを光らせる（クリア直後） */
  highlight?: boolean;
  className?: string;
}) {
  const { tx } = useI18n();
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div
        className="flex h-2 flex-1 gap-1"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label={tx(`ミッション ${done}/${total} クリア`, `${done}/${total} missions clear`)}
      >
        {total <= MAX_SEGMENTS ? (
          Array.from({ length: total }, (_, index) => (
            <span
              key={index}
              className={`relative flex-1 rounded-full bg-[#eceef0] transition-shadow duration-300 ${
                highlight && index === done - 1 ? "shadow-[0_0_0_3px_#FFE7C2]" : ""
              }`}
            >
              <span
                className={`absolute inset-0 origin-left rounded-full bg-[#FF9600] transition-transform duration-500 ease-out ${
                  index < done ? "scale-x-100" : "scale-x-0"
                }`}
              />
            </span>
          ))
        ) : (
          <span className="flex-1 overflow-hidden rounded-full bg-[#eceef0]">
            <span
              className="block h-full rounded-full bg-[#FF9600] transition-[width] duration-500 ease-out"
              style={{ width: `${pct}%` }}
            />
          </span>
        )}
      </div>
      <span className="shrink-0 whitespace-nowrap text-[12px] tabular-nums text-[#5f6368]" aria-hidden>
        <b className="text-[15px] font-extrabold text-[#202124]">{done}</b> / {total} {tx("クリア", "clear")}
      </span>
    </div>
  );
}
