"use client";

import Link from "next/link";
import { PROFILE_BTN_PRIMARY } from "@/components/profile/profileStyles";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { formatWhyWrittenDate } from "@/lib/profile/loadProfileWhy";
import { PROFILE_WHY_CARD_LABEL } from "@/lib/profile/profileWhyCardLabel";

type Props = {
  text: string;
  confirmedAt: string | null;
  isOwnProfile: boolean;
};

export function ProfileWhyCard({ text, confirmedAt, isOwnProfile }: Props) {
  const { tx } = useI18n();
  const dateLabel = confirmedAt ? formatWhyWrittenDate(confirmedAt) : "";
  const hasWhy = Boolean(text.trim());

  if (!hasWhy && !isOwnProfile) return null;

  return (
    <article
      className="rounded-[20px] border-2 border-[#FFB84D] bg-[#FFF4E0] px-5 pb-6 pt-5 shadow-[0_5px_0_#FFB84D] sm:px-8 sm:pb-8 sm:pt-7"
      aria-labelledby="profile-why-heading"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="profile-why-heading"
          className="inline-flex min-h-[30px] items-center rounded-full bg-white px-3.5 text-[13px] font-extrabold tracking-[0.08em] text-[#9A5200]"
        >
          {PROFILE_WHY_CARD_LABEL}
        </h2>
        {hasWhy && dateLabel ? (
          <p className="text-[13px] font-bold tabular-nums text-[#9A5200]">{dateLabel}</p>
        ) : null}
      </div>

      <p className="mt-4 whitespace-pre-wrap text-pretty break-words [word-break:auto-phrase] text-[clamp(24px,4.4vw,36px)] font-extrabold leading-[1.45] text-[#202124]">
        {hasWhy ? text : tx("WHYはまだありません", "There is no WHY yet")}
      </p>

      {isOwnProfile ? (
        <Link
          href={hasWhy ? "/mybook" : "/idea"}
          className={`${PROFILE_BTN_PRIMARY} mt-6 w-full sm:w-auto sm:min-w-[240px]`}
        >
          {hasWhy ? tx("今日の一歩を残す", "Record today’s step") : tx("WHY を書く", "Write your WHY")}
        </Link>
      ) : null}
    </article>
  );
}
