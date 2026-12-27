"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatWhyWrittenDate } from "@/lib/profile/loadProfileWhy";

type Props = {
  text: string;
  confirmedAt: string | null;
  isOwnProfile: boolean;
};

export function ProfileWhyCard({ text, confirmedAt, isOwnProfile }: Props) {
  const { locale, tx } = useI18n();
  const dateLabel = confirmedAt ? formatWhyWrittenDate(confirmedAt, locale) : "";
  const hasWhy = Boolean(text.trim());

  if (!hasWhy && !isOwnProfile) return null;

  return (
    <article
      className="relative overflow-hidden bg-[#1F3A5F] text-white shadow-[0_16px_40px_rgba(31,58,95,0.18)]"
      aria-labelledby="profile-why-heading"
    >
      <span
        className="absolute right-5 top-0 h-14 w-8 bg-[#E8B64C] sm:right-8 sm:h-16 sm:w-9"
        style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%)" }}
        aria-hidden
      />
      <div className="flex">
        <div className="my-8 ml-5 w-px shrink-0 bg-white/40 sm:my-10 sm:ml-8" aria-hidden />
        <div className="min-w-0 flex-1 px-5 py-8 sm:px-10 sm:py-10">
          <h2
            id="profile-why-heading"
            className="pr-12 text-[13px] font-medium tracking-[0.22em] text-white/75"
          >
            {isOwnProfile ? tx("わたしの WHY", "My WHY") : tx("この人の WHY", "Their WHY")}
          </h2>

          {hasWhy ? (
            <p className="mt-5 font-[family-name:var(--font-profile-why),serif] text-[clamp(32px,5.4vw,52px)] font-medium leading-[1.6] tracking-[0.01em]">
              {text}
            </p>
          ) : (
            <div className="mt-5">
              <p className="font-[family-name:var(--font-profile-why),serif] text-[clamp(28px,4.6vw,40px)] font-medium leading-[1.6] text-white/90">
                {tx("まだ WHY を書いていません", "You haven’t written your WHY yet")}
              </p>
              <Link
                href="/idea"
                className="mt-5 inline-flex min-h-[44px] items-center rounded-md border border-white/35 px-4 text-[14px] font-medium text-white transition hover:bg-white/10"
              >
                {tx("WHY を書く", "Write your WHY")}
              </Link>
            </div>
          )}

          {hasWhy || isOwnProfile ? (
            <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              {dateLabel ? (
                <p className="text-[13px] leading-relaxed text-white/70">{dateLabel}</p>
              ) : (
                <span />
              )}
              {isOwnProfile ? (
                <Link
                  href="/mybook"
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-md bg-[#E8B64C] px-5 text-[14px] font-bold text-[#1F3A5F] transition hover:bg-[#f0c56a]"
                >
                  {tx("今日の一歩を残す", "Record today’s step")}
                </Link>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
