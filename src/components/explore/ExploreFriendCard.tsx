"use client";

import type { ReactNode } from "react";
import { DISCOVER_FOCUS } from "@/components/explore/discoverUi";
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

/** その人の目標を、顔から出た吹き出しで見せるカード */
export function ExploreFriendCard({ member, avatar, onOpenProfile }: Props) {
  const { tx } = useI18n();
  const goal = member.goal.trim();
  const hasGoal = Boolean(goal) && goal !== "目標未設定";
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onOpenProfile}
        className={`group flex w-full min-w-0 items-start gap-3.5 rounded-[18px] text-left ${DISCOVER_FOCUS}`}
        aria-label={tx(`${member.name}のプロフィール`, `${member.name}'s profile`)}
      >
        <span className="mt-2 shrink-0">{avatar}</span>
        <span className="relative block min-w-0 flex-1 rounded-[18px] border-2 border-[#e3e5e8] bg-white px-4 py-3 shadow-[0_4px_0_#e3e5e8] transition-[transform,box-shadow] duration-75 group-active:translate-y-[4px] group-active:shadow-none">
          <span
            className="absolute -left-[8px] top-[26px] h-3.5 w-3.5 rotate-45 rounded-bl-[3px] border-b-2 border-l-2 border-[#e3e5e8] bg-white"
            aria-hidden
          />
          <span className="block truncate text-[13px] font-bold text-[#5F6368]">{member.name}</span>
          <span
            className={`mt-0.5 line-clamp-2 break-words text-[16px] leading-snug [overflow-wrap:anywhere] ${
              hasGoal ? "font-extrabold text-[#202124]" : "text-[#5F6368]"
            }`}
          >
            {hasGoal ? goal : tx("目標はこれから", "No goal yet")}
          </span>
          {member.reason ? (
            <span className="mt-2 inline-block max-w-full truncate rounded-full bg-[#FFF4E0] px-2.5 py-1 align-top text-[12px] font-bold leading-tight text-[#A85600]">
              {member.reason}
            </span>
          ) : (
            <span className="mt-1.5 block truncate text-[12px] text-[#5F6368]">{member.strength}</span>
          )}
        </span>
      </button>
    </li>
  );
}
