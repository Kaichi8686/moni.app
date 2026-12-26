"use client";

import { FolderKanban, Users } from "lucide-react";
import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import type { ConversationType, MessageSender } from "@/lib/types/messages";

type Props = {
  type?: ConversationType | string;
  user?: MessageSender;
  thumbnailUrl?: string | null;
  iconEmoji?: string | null;
  size?: "sm" | "md" | "lg";
};

const DIM = {
  sm: "!h-9 !w-9 !text-sm",
  md: "!h-14 !w-14 !text-lg",
  lg: "!h-24 !w-24 !text-4xl",
};
const GLYPH = { sm: "h-4 w-4", md: "h-6 w-6", lg: "h-10 w-10" };
const EMOJI = { sm: "text-lg", md: "text-2xl", lg: "text-5xl" };

/** DM は相手の写真、プロジェクトはサムネイル、グループはアイコン */
export function ConversationAvatar({ type, user, thumbnailUrl, iconEmoji, size = "md" }: Props) {
  if (type === "direct" && user) {
    return (
      <MemberAvatarBubble
        userId={user.id}
        name={user.displayName}
        avatarUrl={user.avatarUrl}
        className={`!shadow-none !ring-0 ${DIM[size]}`}
      />
    );
  }
  if (thumbnailUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- remote project thumbs
      <img src={thumbnailUrl} alt="" className={`shrink-0 rounded-full bg-zinc-100 object-cover ${DIM[size]}`} />
    );
  }
  const Icon = type === "project" ? FolderKanban : Users;
  const customEmoji = iconEmoji && iconEmoji !== "📁" && iconEmoji !== "💬" ? iconEmoji : null;
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 ${DIM[size]}`}
      aria-hidden
    >
      {customEmoji ? <span className={EMOJI[size]}>{customEmoji}</span> : <Icon className={GLYPH[size]} />}
    </div>
  );
}
