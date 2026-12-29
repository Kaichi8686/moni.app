"use client";

import { useState } from "react";
import { FollowModal } from "@/components/profile/FollowModal";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { FollowListUser } from "@/lib/profile/types";

type Props = {
  followerCount: number;
  followingCount: number;
  profileId: string;
  loadFollowList: (type: "followers" | "following") => Promise<FollowListUser[]>;
  onToggleFollow: (targetId: string) => Promise<void>;
  viewerId: string | null;
  compact?: boolean;
};

function formatStat(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

export function ProfileStats({
  followerCount,
  followingCount,
  profileId,
  loadFollowList,
  onToggleFollow,
  viewerId,
  compact = false,
}: Props) {
  const [modal, setModal] = useState<"followers" | "following" | null>(null);
  const { tx } = useI18n();
  const valueClass = compact
    ? "text-[17px] font-extrabold tabular-nums tracking-tight text-[#202124]"
    : "text-[15px] font-semibold tabular-nums tracking-tight text-zinc-900";
  const labelClass = compact
    ? "text-[13px] font-medium text-[#5f6368]"
    : "text-[12px] font-medium text-zinc-500";

  const items = [
    { value: followerCount, label: tx("フォロワー", "Followers"), onClick: () => setModal("followers") },
    { value: followingCount, label: tx("フォロー中", "Following"), onClick: () => setModal("following") },
  ];

  return (
    <>
      <div className="flex w-full flex-wrap items-baseline gap-x-4 gap-y-1 sm:gap-x-5">
        {items.map(({ value, label, onClick }) => {
          const inner = (
            <span className="inline-flex items-baseline gap-1">
              <span className={valueClass}>{formatStat(value)}</span>
              <span className={labelClass}>{label}</span>
            </span>
          );
          if (onClick) {
            return (
              <button
                key={label}
                type="button"
                onClick={onClick}
                className="min-h-[44px] touch-manipulation text-left transition hover:opacity-70"
              >
                {inner}
              </button>
            );
          }
          return (
            <div key={label} className="flex min-h-[44px] items-center">
              {inner}
            </div>
          );
        })}
      </div>

      {modal ? (
        <FollowModal
          type={modal}
          profileId={profileId}
          viewerId={viewerId}
          onClose={() => setModal(null)}
          loadUsers={() => loadFollowList(modal)}
          onToggleFollow={onToggleFollow}
        />
      ) : null}
    </>
  );
}
