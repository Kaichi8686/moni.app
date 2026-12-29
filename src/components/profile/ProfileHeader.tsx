"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Compass,
  Globe,
  Heart,
  MapPin,
  Pencil,
  Plus,
  School,
  Smile,
  type LucideIcon,
} from "lucide-react";
import { ProfileActionButtons } from "@/components/profile/ProfileActionButtons";
import { ProfileAvatar } from "@/components/profile/ProfileAvatar";
import { ProfileStats } from "@/components/profile/ProfileStats";
import { ProfileWhyCard } from "@/components/profile/ProfileWhyCard";
import {
  PROFILE_BTN_ADD,
  PROFILE_BTN_WHITE,
  PROFILE_CARD,
  PROFILE_CARD_TITLE,
  PROFILE_TEXT_LINK,
} from "@/components/profile/profileStyles";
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

function TagList({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>;
}

function TagChip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex min-h-[32px] items-center rounded-[11px] bg-[#FFF3E0] px-3 py-1 text-[13px] font-bold text-[#9A5200]">
      {children}
    </span>
  );
}

function UnsetLink({ label }: { label: string }) {
  return (
    <Link href="/profile/edit" className={PROFILE_BTN_ADD}>
      <Plus className="h-4 w-4" strokeWidth={3} aria-hidden />
      {label}
    </Link>
  );
}

function DetailBlock({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span
        className="grid h-9 w-9 shrink-0 place-items-center rounded-[11px] bg-[#FF9600] text-white shadow-[0_3px_0_#D97706]"
        aria-hidden
      >
        <Icon className="h-[18px] w-[18px]" strokeWidth={2.6} />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="mb-1.5 text-[13px] font-bold text-[#5f6368]">{title}</h3>
        {children}
      </div>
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

  const detailItems: Array<{ key: string; icon: LucideIcon; title: string; empty: boolean; body: ReactNode }> = [
    {
      key: "skills",
      icon: Heart,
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
      icon: Compass,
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
      icon: Smile,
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
      icon: Globe,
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
      icon: School,
      title: tx("学校", "School"),
      empty: !profile.school?.trim(),
      body: <p className="break-words text-[15px] font-bold text-[#202124]">{profile.school}</p>,
    },
    {
      key: "location",
      icon: MapPin,
      title: tx("場所", "Location"),
      empty: !profile.location?.trim(),
      body: <p className="break-words text-[15px] font-bold text-[#202124]">{profile.location}</p>,
    },
  ];

  const filledDetails = detailItems.filter((item) => !item.empty);
  const unsetLabels = isOwnProfile
    ? [
        ...(bio ? [] : [{ key: "bio", label: tx("自己紹介", "Bio") }]),
        ...(website ? [] : [{ key: "website", label: tx("リンク", "Link") }]),
        ...detailItems.filter((item) => item.empty).map((item) => ({ key: item.key, label: item.title })),
      ]
    : [];

  return (
    <div className="mx-auto w-full max-w-[960px] px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <ProfileAvatar displayName={profile.displayName} avatarUrl={profile.avatarUrl} size="header" />
          <div className="min-w-0">
            <h1 className="truncate text-[22px] font-extrabold leading-tight text-[#202124]">
              {profile.displayName}
            </h1>
            <p className="mt-0.5 truncate text-[14px] text-[#5f6368]">@{profile.username}</p>
          </div>
        </div>

        {isOwnProfile ? (
          <div className="grid shrink-0 grid-cols-2 gap-2.5">
            <Link href="/mybook" className={PROFILE_BTN_WHITE}>
              <BookOpen className="h-[18px] w-[18px]" strokeWidth={2.6} aria-hidden />
              {tx("マイブック", "My Book")}
            </Link>
            <Link
              href="/profile/edit"
              className={PROFILE_BTN_WHITE}
              aria-label={tx("プロフィールを編集", "Edit profile")}
            >
              <Pencil className="h-[18px] w-[18px]" strokeWidth={2.6} aria-hidden />
              {tx("編集", "Edit")}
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

      <div
        className={`mt-7 grid grid-cols-1 items-start gap-4 ${filledDetails.length ? "md:grid-cols-2" : ""}`}
      >
        <section className={PROFILE_CARD}>
          <h2 className={PROFILE_CARD_TITLE}>
            {isOwnProfile ? tx("わたしのこと", "About me") : tx("この人のこと", "About them")}
          </h2>
          {bio ? (
            <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-[1.7] text-[#202124]">{bio}</p>
          ) : isOwnProfile ? null : (
            <p className="mt-3 text-[14px] leading-[1.7] text-[#5f6368]">
              {tx("自己紹介はありません。", "No bio.")}
            </p>
          )}

          {facts.length ? (
            <p className="mt-3 text-[13px] leading-relaxed text-[#5f6368]">{facts.join(" · ")}</p>
          ) : null}

          <div className="mt-2 flex flex-col items-start">
            {website ? (
              <a
                href={website.startsWith("http") ? website : `https://${website}`}
                target="_blank"
                rel="noopener noreferrer"
                className={PROFILE_TEXT_LINK}
              >
                <span className="min-w-0 truncate">{websiteLabel}</span>
              </a>
            ) : null}

            {profileUserId ? (
              <Link href={`/profile/${profileUserId}/portfolio`} className={PROFILE_TEXT_LINK}>
                {tx("ポートフォリオ", "Portfolio")}
                <ArrowUpRight className="h-4 w-4" strokeWidth={2.6} aria-hidden />
              </Link>
            ) : null}
          </div>

          <div className="mt-2 border-t-2 border-[#eceef0] pt-2">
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

        {filledDetails.length ? (
          <section className={PROFILE_CARD}>
            <h2 className={PROFILE_CARD_TITLE}>{tx("プロフィール", "Profile")}</h2>
            <div className="mt-4 space-y-5">
              {filledDetails.map((item) => (
                <DetailBlock key={item.key} icon={item.icon} title={item.title}>
                  {item.body}
                </DetailBlock>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {unsetLabels.length ? (
        <section className="mt-7">
          <h2 className={PROFILE_CARD_TITLE}>{tx("まだ書いていないこと", "Still unwritten")}</h2>
          <div className="mt-3 flex flex-wrap gap-x-2.5 gap-y-3">
            {unsetLabels.map((item) => (
              <UnsetLink key={item.key} label={item.label} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
