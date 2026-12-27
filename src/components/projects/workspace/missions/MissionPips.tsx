"use client";

import { Fragment } from "react";
import { UserRound } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** これより多いとマスが細かくなりすぎるので、1本のバーにする */
const MAX_PIPS = 7;

function Me() {
  return (
    <span className="inline-flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full bg-[#202124] text-white">
      <UserRound className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden />
    </span>
  );
}

/** ステップまでの道。1ミッション＝1マスで、クリアすると「自分」が1マス進む */
export function MissionPips({
  done,
  total,
  showMe,
  highlight = false,
}: {
  done: number;
  total: number;
  /** いま歩いているステップだけ「自分」を置く */
  showMe: boolean;
  /** いま埋まったマスを光らせる（クリア直後） */
  highlight?: boolean;
}) {
  const { tx } = useI18n();
  const aria = {
    role: "progressbar",
    "aria-valuemin": 0,
    "aria-valuemax": total,
    "aria-valuenow": done,
    "aria-label": tx(`ミッション ${done}/${total} クリア`, `${done}/${total} missions clear`),
  } as const;

  if (total === 0) {
    return (
      <span className="flex min-w-[96px] flex-[3] items-center gap-1.5 px-1.5">
        {showMe ? <Me /> : null}
        <span className="flex-1 border-t-[3px] border-dotted border-[#dadce0]" aria-hidden />
      </span>
    );
  }

  if (total > MAX_PIPS) {
    const pct = Math.min(100, (done / total) * 100);
    return (
      <span className="flex min-w-[140px] flex-[3] items-center px-2" {...aria}>
        <span className="relative h-2 flex-1 rounded-full bg-[#e3e5e8]">
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-[#FF9600] transition-[width] duration-500 ease-out"
            style={{ width: `${pct}%` }}
          />
          {showMe ? (
            <span
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-500 ease-out"
              style={{ left: `clamp(13px, ${pct}%, calc(100% - 13px))` }}
            >
              <Me />
            </span>
          ) : null}
        </span>
      </span>
    );
  }

  return (
    <span className="flex min-w-[140px] flex-[3] items-center gap-[5px] px-2" {...aria}>
      {Array.from({ length: total }, (_, index) => (
        <Fragment key={index}>
          {showMe && index === done ? <Me /> : null}
          <span
            className={`relative h-2 flex-1 overflow-hidden rounded-full bg-[#e3e5e8] transition-shadow duration-300 ${
              highlight && index === done - 1 ? "shadow-[0_0_0_3px_#FFE7C2]" : ""
            }`}
          >
            <span
              className={`absolute inset-0 origin-left rounded-full bg-[#FF9600] transition-transform duration-500 ease-out ${
                index < done ? "scale-x-100" : "scale-x-0"
              }`}
            />
          </span>
        </Fragment>
      ))}
      {showMe && done >= total ? <Me /> : null}
    </span>
  );
}
