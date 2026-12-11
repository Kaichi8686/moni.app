"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  className?: string;
  /** 短いラベル（例: 次の中間地点まで） */
  label?: string;
};

/** 近視野〜中間地点〜ゴールのあいだを隠す霧 */
export function RoadmapFogSegment({ className = "", label }: Props) {
  const { tx } = useI18n();
  const text =
    label?.trim() ||
    tx("ここから先は、いまは霧の中", "The path ahead is still in the fog");

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-dashed border-zinc-200/90 ${className}`}
      aria-hidden={false}
      role="presentation"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 40%, rgba(161,161,170,0.18) 0 1px, transparent 1.5px), radial-gradient(circle at 70% 60%, rgba(161,161,170,0.14) 0 1px, transparent 1.5px), linear-gradient(180deg, rgba(250,250,250,0.2), rgba(244,244,245,0.85), rgba(250,250,250,0.25))",
          backgroundSize: "14px 14px, 18px 18px, 100% 100%",
        }}
      />
      <div className="relative flex min-h-[72px] flex-col items-center justify-center gap-1 px-4 py-5 text-center">
        <span className="text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase">
          {tx("霧", "Fog")}
        </span>
        <span className="max-w-[16rem] text-[13px] leading-snug text-zinc-500">{text}</span>
      </div>
    </div>
  );
}
