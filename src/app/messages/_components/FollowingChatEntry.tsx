"use client";

import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import type { FollowListUser } from "@/lib/profile/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  users: FollowListUser[];
  openingId?: string | null;
  onSelect: (userId: string) => void;
};

/** まだトークのないフォロー中の人を、横スクロールのアイコン列で見せる */
export function FollowingChatEntry({ users, openingId, onSelect }: Props) {
  const { tx } = useI18n();
  if (users.length === 0) return null;

  return (
    <ul
      aria-label={tx("フォロー中の人", "People you follow")}
      className="flex gap-1 overflow-x-auto px-2 pb-3 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {users.map((u) => (
        <li key={u.id} className="shrink-0">
          <button
            type="button"
            disabled={Boolean(openingId)}
            onClick={() => onSelect(u.id)}
            className={`flex w-[76px] flex-col items-center gap-1.5 rounded-xl py-1 transition-opacity active:opacity-60 ${
              openingId === u.id ? "opacity-50" : ""
            }`}
          >
            <MemberAvatarBubble
              userId={u.id}
              name={u.displayName}
              avatarUrl={u.avatarUrl}
              className="!h-16 !w-16 !shadow-none !ring-0"
            />
            <span className="w-full truncate px-1 text-center text-xs text-zinc-600">{u.displayName}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
