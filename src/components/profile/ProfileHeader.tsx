"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { ProfileActionButtons } from "@/components/profile/ProfileActionButtons";
import { ProfileAvatar } from "@/components/profile/ProfileAvatar";
import { ProfileStats } from "@/components/profile/ProfileStats";
import { ProfileWhyCard } from "@/components/profile/ProfileWhyCard";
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
}: Props) {
  const { locale, tx } = useI18n();
  const website = profile.website?.trim();
  const websiteLabel = website?.replace(/^https?:\/\//, "") ?? "";
  const skills = profile.skills ?? [];
  const traits = profile.traits ?? [];
  const interestFields = profile.interestFields ?? [];
  const socialIssues = profile.socialIssues ?? [];
  const bio = profile.bio?.trim() ?? "";

  const facts = [
    profile.age != null ? tx(`${profile.age}歳`, `${profile.age} yrs`) : null,
    profile.gender && profile.gender !== "prefer_not" ? genderLabel(profile.gender, locale) : null,
    profile.country ? countryLabel(profile.country, locale) : null,
  ].filter((item): item is string => Boolean(item));

  const detailItems: Array<{ key: string; title: string; empty: boolean; body: ReactNode }> = [
    {
      key: "skills",
      title: tx("興味のあること", "Interests"),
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
      title: tx("興味のある分野", "Fields of interest"),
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
      title: tx("性格", "Personality"),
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
      title: tx("気になる社会問題", "Social issues"),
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

  const visibleDetails = detailItems.filter((item) => (isOwnProfile ? true : !item.empty));
  const unsetLabels: Record<string, string> = {
    skills: tx("興味のあること", "Interests"),
    fields: tx("興味のある分野", "Fields of interest"),
    traits: tx("性格", "Personality"),
    issues: tx("気になる社会問題", "Social issues"),
    school: tx("学校", "School"),
    location: tx("場所", "Location"),
  };

  return (
    <div className="mx-auto w-full max-w-[960px] px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <ProfileAvatar
            displayName={profile.displayName}
            avatarUrl={profile.avatarUrl}
            size="header"
          />
          <div className="min-w-0">
            <h1 className="truncate text-[18px] font-bold leading-tight text-[#1a2430]">
              {profile.displayName}
            </h1>
            <p className="truncate text-[13px] text-[#6b7785]">@{profile.username}</p>
          </div>
        </div>

        {isOwnProfile ? (
          <div className="flex flex-wrap gap-2">
            <Link
              href="/mybook"
              className={`${headerBtn} border border-[#cfd6de] bg-white text-[#1F3A5F] hover:bg-[#f7f9fb]`}
            >
              {tx("マイブック", "My Book")}
            </Link>
            <Link
              href="/profile/edit"
              className={`${headerBtn} bg-[#1F3A5F] text-white hover:bg-[#18304f]`}
            >
              {tx("プロフィールを編集", "Edit profile")}
            </Link>
          </div>
        ) : (
          <div className="w-full sm:w-auto sm:min-w-[280px]">
            <ProfileActionButtons
              isOwnProfile={false}
              isFollowing={isFollowing}
              isPending={isPending}
              profileId={profile.id}
              onFollowChange={onFollowChange}
            />
          </div>
        )}
      </header>

      <div className="mt-6">
        <ProfileWhyCard text={why.text} confirmedAt={why.confirmedAt} isOwnProfile={isOwnProfile} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-[#e1e6ec] bg-white p-5">
          <h2 className="text-[15px] font-bold text-[#1a2430]">
            {isOwnProfile ? tx("わたしのこと", "About me") : tx("この人のこと", "About them")}
          </h2>
          {bio ? (
            <p className="mt-3 whitespace-pre-wrap text-[14px] leading-[1.7] text-[#243140]">{bio}</p>
          ) : isOwnProfile ? (
            <div className="mt-3">
              <UnsetLink label={tx("自己紹介", "Bio")} />
            </div>
          ) : (
            <p className="mt-3 text-[14px] leading-[1.7] text-[#6b7785]">
              {tx("自己紹介はありません。", "No bio.")}
            </p>
          )}

          {facts.length ? (
            <p className="mt-3 text-[13px] leading-relaxed text-[#6b7785]">{facts.join(" · ")}</p>
          ) : null}

          <div className="mt-2 flex flex-col items-start">
            {website ? (
              <a
                href={website.startsWith("http") ? website : `https://${website}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center text-[13px] font-medium text-[#1F3A5F] underline-offset-2 hover:underline"
              >
                {websiteLabel}
              </a>
            ) : isOwnProfile ? (
              <UnsetLink label={tx("リンク", "Link")} />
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

          <div className="mt-2">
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
        </section>

        {visibleDetails.length ? (
          <section className="rounded-xl border border-[#e1e6ec] bg-white p-5">
            <h2 className="text-[15px] font-bold text-[#1a2430]">
              {isOwnProfile ? tx("まだ書いていないこと", "Still unwritten") : tx("プロフィール", "Profile")}
            </h2>
            <div className="mt-4 space-y-4">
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
    </div>
  );
}
