"use client";

import type { ReactNode } from "react";
import { DISCOVER_CARD, DISCOVER_FOCUS } from "@/components/explore/discoverUi";
import { useI18n } from "@/lib/i18n/I18nProvider";

export type ExploreFriendCardModel = {
  id?: string;
  name: string;
  goal: string;
  strength: string;
  avatarUrl?: string | null;
  /** おすすめ理由（あれば得意分野の代わりに表示） */
  reason?: string | null;
};

type Props = {
  member: ExploreFriendCardModel;
  avatar: ReactNode;
  onOpenProfile: () => void;
};

/** 人のカード。プロジェクトのカード（DiscoverTile）と同じ形にそろえる */
export function ExploreFriendCard({ member, avatar, onOpenProfile }: Props) {
  const { tx } = useI18n();
  const goal = member.goal.trim();
  const hasGoal = Boolean(goal) && goal !== "目標未設定";
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onOpenProfile}
        className={`${DISCOVER_CARD} ${DISCOVER_FOCUS}`}
        aria-label={tx(`${member.name}のプロフィール`, `${member.name}'s profile`)}
      >
        <span className="flex w-full items-center justify-center bg-[#FFF4E0] py-4">{avatar}</span>
        <span className="flex w-full min-w-0 flex-1 flex-col px-3 pb-3 pt-2.5">
          <span className="w-full truncate text-[15px] font-extrabold leading-snug text-[#202124]">{member.name}</span>
          <span className="mt-0.5 line-clamp-2 w-full break-words text-[13px] leading-snug text-[#5F6368] [overflow-wrap:anywhere]">
            {hasGoal ? goal : tx("目標はこれから", "No goal yet")}
          </span>
          <span
            className={`mt-auto line-clamp-1 w-full pt-1.5 text-[12px] ${member.reason ? "font-bold text-[#A85600]" : "text-[#5F6368]"}`}
          >
            {member.reason || member.strength}
          </span>
        </span>
      </button>
    </li>
  );
}
