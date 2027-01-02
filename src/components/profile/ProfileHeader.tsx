"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { ProfileActionButtons } from "@/components/profile/ProfileActionButtons";
import { ProfileCard } from "@/components/profile/ProfileCard";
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

  const visibleDetails = isOwnProfile
    ? detailItems.filter((item) => item.empty && item.key !== "school" && item.key !== "location")
    : detailItems.filter((item) => !item.empty);
  const unsetLabels: Record<string, string> = {
    skills: tx("興味のあること", "Interests"),
    fields: tx("興味のある分野", "Fields of interest"),
    traits: tx("性格", "Personality"),
    issues: tx("気になる社会問題", "Social issues"),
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
          bio={bio}
          whyText={why.text}
          isOwnProfile={isOwnProfile}
          activityStreak={activityStreak}
          activityLog={activityLog}
          followerCount={profile.followerCount}
        />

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
          {isOwnProfile ? tx("わたしのこと・プロジェクト", "About me & projects") : tx("この人のこと・プロジェクト", "About & projects")}
          <ChevronDown className="h-4 w-4 text-[#6b7785] transition group-open:rotate-180" aria-hidden />
        </summary>
      <div className="grid grid-cols-1 gap-3 px-3 pb-3">
        <ProfileProjects userId={profile.id} isOwnProfile={isOwnProfile} />
        <section className="rounded-xl border border-[#e1e6ec] bg-white px-3.5 py-3">
          <h2 className="text-[13px] font-medium tracking-normal text-[#6b7785]">
            {isOwnProfile ? tx("わたしのこと", "About me") : tx("この人のこと", "About them")}
          </h2>
          {bio ? (
            <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-[1.6] text-[#243140]">{bio}</p>
          ) : isOwnProfile ? (
            <div className="mt-1.5">
              <UnsetLink label={tx("自己紹介", "Bio")} />
            </div>
          ) : (
            <p className="mt-1.5 text-[13px] leading-[1.6] text-[#6b7785]">
              {tx("自己紹介はありません。", "No bio.")}
            </p>
          )}

          {facts.length ? (
            <p className="mt-1 text-[12px] text-[#6b7785]">{facts.join(" · ")}</p>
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
        </section>

        {visibleDetails.length ? (
          <section className="rounded-xl border border-[#e1e6ec] bg-white px-3.5 py-3">
            <h2 className="text-[13px] font-medium tracking-normal text-[#6b7785]">
              {isOwnProfile ? tx("まだ書いていないこと", "Still unwritten") : tx("プロフィール", "Profile")}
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
