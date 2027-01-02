"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { ProfileActionButtons } from "@/components/profile/ProfileActionButtons";
import { ProfileActivity, ProfileCard } from "@/components/profile/ProfileCard";
import { ProfileProjects } from "@/components/profile/ProfileProjects";
import { ProfileStats } from "@/components/profile/ProfileStats";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { countryLabel } from "@/lib/profile/countries";
import { genderLabel } from "@/lib/profile/gender";
import { interestFieldLabel } from "@/lib/profile/interestFields";
import type { ProfileWhy } from "@/lib/profile/loadProfileWhy";
import {
  SKILL_PRESETS,
  TRAIT_PRESETS,
  displayTagLabel,
} from "@/lib/profile/skillsTraits";
import { socialIssueLabel } from "@/lib/profile/socialIssues";
import type { FollowListUser, ProfileView } from "@/lib/profile/types";

type Props = {
  profile: ProfileView;
  isOwnProfile: boolean;
  isFollowing: boolean;
  isPending: boolean;
  loadFollowList: (type: "followers" | "following") => Promise<FollowListUser[]>;
  onToggleFollow: (targetId: string) => Promise<void>;
  onFollowChange: () => void;
  viewerId: string | null;
  profileUserId?: string;
  why: ProfileWhy;
  activityStreak: number;
  activityLog: Record<string, number>;
};

const headerBtn =
  "inline-flex min-h-[44px] items-center justify-center rounded-md px-4 text-[14px] font-semibold transition";

function TagList({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-1.5">{children}</div>;
}

function TagChip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[#d5dbe3] bg-[#F3F5F7] px-2.5 py-1 text-[12px] font-medium text-[#1F3A5F]">
      {children}
    </span>
  );
}

function UnsetLink({ label }: { label: string }) {
  return (
    <Link
      href="/profile/edit"
      className="inline-flex min-h-[44px] items-center rounded-md border border-dashed border-[#9aa8b8] bg-white px-3.5 text-[13px] font-medium text-[#1F3A5F] transition hover:border-[#1F3A5F] hover:bg-[#f7f9fb]"
    >
      + {label}
    </Link>
  );
}

function DetailBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[12px] font-medium tracking-wide text-[#6b7785]">{title}</p>
      {children}
    </div>
  );
}

export function ProfileHeader({
  profile,
  isOwnProfile,
  isFollowing,
  isPending,
  loadFollowList,
  onToggleFollow,
  onFollowChange,
  viewerId,
  profileUserId,
  why,
  activityStreak,
  activityLog,
}: Props) {
  const { locale, tx } = useI18n();
  const website = profile.website?.trim();
  const websiteLabel = website?.replace(/^https?:\/\//, "") ?? "";
  const skills = profile.skills ?? [];
  const traits = profile.traits ?? [];
  const interestFields = profile.interestFields ?? [];
  const socialIssues = profile.socialIssues ?? [];
  const bio = profile.bio?.trim() ?? "";
  const [shareLabel, setShareLabel] = useState("");

  const shareProfile = async () => {
    const url = `${window.location.origin}/profile/${profile.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: profile.displayName, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareLabel(tx("リンクをコピーしました", "Link copied"));
      window.setTimeout(() => setShareLabel(""), 2000);
    } catch {
      /* 共有キャンセルは無視 */
    }
  };

  const facts = [
    profile.age != null ? tx(`${profile.age}歳`, `${profile.age} yrs`) : null,
    profile.gender && profile.gender !== "prefer_not" ? genderLabel(profile.gender, locale) : null,
    profile.country ? countryLabel(profile.country, locale) : null,
    profile.location?.trim() || null,
    profile.school?.trim() || null,
  ].filter((item): item is string => Boolean(item));

  const detailItems: Array<{ key: string; title: string; empty: boolean; body: ReactNode }> = [
    {
      key: "skills",
      title: tx("好きなこと", "Likes"),
      empty: skills.length === 0,
      body: (
        <TagList>
          {skills.map((tag) => (
            <TagChip key={`skill-${tag}`}>{displayTagLabel(tag, SKILL_PRESETS, locale)}</TagChip>
          ))}
        </TagList>
      ),
    },
    {
      key: "fields",
      title: tx("分野", "Fields"),
      empty: interestFields.length === 0,
      body: (
        <TagList>
          {interestFields.map((tag) => (
            <TagChip key={`field-${tag}`}>{interestFieldLabel(tag, locale)}</TagChip>
          ))}
        </TagList>
      ),
    },
    {
      key: "traits",
      title: tx("人柄", "Personality"),
      empty: traits.length === 0,
      body: (
        <TagList>
          {traits.map((tag) => (
            <TagChip key={`trait-${tag}`}>{displayTagLabel(tag, TRAIT_PRESETS, locale)}</TagChip>
          ))}
        </TagList>
      ),
    },
    {
      key: "issues",
      title: tx("向き合いたい課題", "Causes"),
      empty: socialIssues.length === 0,
      body: (
        <TagList>
          {socialIssues.map((tag) => (
            <TagChip key={`issue-${tag}`}>{socialIssueLabel(tag, locale)}</TagChip>
          ))}
        </TagList>
      ),
    },
    {
      key: "school",
      title: tx("学校", "School"),
      empty: !profile.school?.trim(),
      body: <p className="text-[14px] text-[#243140]">{profile.school}</p>,
    },
    {
      key: "location",
      title: tx("場所", "Location"),
      empty: !profile.location?.trim(),
      body: <p className="text-[14px] text-[#243140]">{profile.location}</p>,
    },
  ];

  const visibleDetails = isOwnProfile
    ? detailItems.filter((item) => item.empty && item.key !== "school" && item.key !== "location")
    : [];
  const filledTags = detailItems.filter(
    (item) => !item.empty && item.key !== "school" && item.key !== "location",
  );
  const unsetLabels: Record<string, string> = {
    skills: tx("好きなこと", "Likes"),
    fields: tx("分野", "Fields"),
    traits: tx("人柄", "Personality"),
    issues: tx("向き合いたい課題", "Causes"),
    school: tx("学校", "School"),
    location: tx("場所", "Location"),
  };

  return (
    <div className="mx-auto w-full max-w-[960px] px-4 pt-3 pb-6 sm:px-6">
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-2.5">
        <ProfileCard
          displayName={profile.displayName}
          username={profile.username}
          avatarUrl={profile.avatarUrl}
          whyText={why.text}
          isOwnProfile={isOwnProfile}
        >
          <div className="border-t border-[#EEF1F5] pt-2.5">
          {bio ? (
            <p className="whitespace-pre-wrap text-[13px] leading-[1.65] text-[#243140]">{bio}</p>
          ) : isOwnProfile ? (
            <div>
              <UnsetLink label={tx("自己紹介", "Bio")} />
            </div>
          ) : (
            <p className="text-[13px] leading-[1.6] text-[#6b7785]">
              {tx("自己紹介はありません。", "No bio.")}
            </p>
          )}

          {facts.length ? (
            <p className="mt-1 text-[12px] text-[#6b7785]">{facts.join(" · ")}</p>
          ) : null}


          {filledTags.length ? (
            <div className="mt-2 flex flex-col gap-1.5">
              {filledTags.map((item) => (
                <div key={item.key} className="flex items-start gap-2">
                  <span className="w-[72px] shrink-0 pt-1 text-[11px] text-[#6b7785]">{item.title}</span>
                  <div className="min-w-0 flex-1">{item.body}</div>
                </div>
              ))}
            </div>
          ) : null}
          <div className="mt-1 flex flex-wrap items-center gap-x-4">
            {website ? (
              <a
                href={website.startsWith("http") ? website : `https://${website}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center text-[13px] font-medium text-[#1F3A5F] underline-offset-2 hover:underline"
              >
                {websiteLabel}
              </a>
            ) : null}

            {profileUserId ? (
              <Link
                href={`/profile/${profileUserId}/portfolio`}
                className="inline-flex min-h-[44px] items-center gap-1 text-[14px] font-semibold text-[#1F3A5F] underline-offset-2 hover:underline"
              >
                {tx("ポートフォリオ", "Portfolio")}
                <ArrowUpRight className="h-4 w-4" aria-hidden />
              </Link>
            ) : null}
          </div>

          <div>
            <ProfileStats
              compact
              followerCount={profile.followerCount}
              followingCount={profile.followingCount}
              profileId={profile.id}
              loadFollowList={loadFollowList}
              onToggleFollow={onToggleFollow}
              viewerId={viewerId}
            />
          </div>
          </div>
        </ProfileCard>

        {isOwnProfile ? (
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => void shareProfile()}
              className={`${headerBtn} min-h-[44px] flex-1 rounded-full bg-[#E8B64C] font-bold text-[#1B2430] hover:bg-[#f0c56a]`}
            >
              {shareLabel || tx("名刺をシェア", "Share card")}
            </button>
            <Link
              href="/profile/edit"
              className={`${headerBtn} flex-1 rounded-full border border-[#cfd6de] bg-white text-[#1B2430] hover:bg-[#f7f9fb]`}
            >
              {tx("編集", "Edit")}
            </Link>
            <Link
              href="/mybook"
              className={`${headerBtn} rounded-full border border-[#cfd6de] bg-white text-[#1B2430] hover:bg-[#f7f9fb]`}
            >
              {tx("マイブック", "My Book")}
            </Link>
          </div>
        ) : (
          <ProfileActionButtons
            isOwnProfile={false}
            isFollowing={isFollowing}
            isPending={isPending}
            profileId={profile.id}
            onFollowChange={onFollowChange}
          />
        )}
      </div>

      <details className="group mx-auto mt-3 max-w-[480px] rounded-2xl border border-[#e1e6ec] bg-white">
        <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between px-4 text-[14px] font-medium tracking-normal text-[#1B2430] [&::-webkit-details-marker]:hidden">
          {tx("活動記録・プロジェクト", "Activity & projects")}
          <ChevronDown className="h-4 w-4 text-[#6b7785] transition group-open:rotate-180" aria-hidden />
        </summary>
      <div className="grid grid-cols-1 gap-3 px-3 pb-3">
        <ProfileActivity
          activityStreak={activityStreak}
          activityLog={activityLog}
        />
        <ProfileProjects userId={profile.id} isOwnProfile={isOwnProfile} />

        {visibleDetails.length ? (
          <section className="rounded-xl border border-[#e1e6ec] bg-white px-3.5 py-3">
            <h2 className="text-[13px] font-medium tracking-normal text-[#6b7785]">
              {isOwnProfile ? tx("追加できる項目", "Add more") : tx("プロフィール", "Profile")}
            </h2>
            <div className={`mt-2 ${isOwnProfile ? "flex flex-wrap gap-2" : "space-y-3"}`}>
              {visibleDetails.map((item) =>
                item.empty ? (
                  <UnsetLink key={item.key} label={unsetLabels[item.key] ?? item.title} />
                ) : (
                  <DetailBlock key={item.key} title={item.title}>
                    {item.body}
                  </DetailBlock>
                ),
              )}
            </div>
          </section>
        ) : null}
      </div>
      </details>
    </div>
  );
}
