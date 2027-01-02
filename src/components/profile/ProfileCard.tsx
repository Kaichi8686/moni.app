"use client";

import Link from "next/link";
import { ProfileAvatar } from "@/components/profile/ProfileAvatar";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { addDaysYmdJapan, todayKeyJapan } from "@/lib/projects/teamActivityStreak";

type Props = {
  displayName: string;
  username: string;
  avatarUrl: string | null | undefined;
  bio: string;
  whyText: string;
  isOwnProfile: boolean;
  activityStreak: number;
  activityLog: Record<string, number>;
  followerCount: number;
};

const ACCENT = "#E8B64C";
const ACCENT_TEXT = "#9A6B12";

/** 直近4週間（月曜始まり・今週まで）の28マス */
function buildWeeks(log: Record<string, number>): Array<{ key: string; done: boolean; future: boolean }> {
  const today = todayKeyJapan();
  const [y, m, d] = today.split("-").map(Number);
  const wd = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  const start = addDaysYmdJapan(today, -wd - 21);
  return Array.from({ length: 28 }, (_, i) => {
    const key = addDaysYmdJapan(start, i);
    return { key, done: (log[key] ?? 0) > 0, future: key > today };
  });
}

export function ProfileCard({
  displayName,
  username,
  avatarUrl,
  bio,
  whyText,
  isOwnProfile,
  activityStreak,
  activityLog,
  followerCount,
}: Props) {
  const { tx } = useI18n();
  const cells = buildWeeks(activityLog);
  const days = [tx("月", "M"), tx("火", "T"), tx("水", "W"), tx("木", "T"), tx("金", "F"), tx("土", "S"), tx("日", "S")];
  const totalDays = Object.keys(activityLog).length;
  const totalSteps = Object.values(activityLog).reduce((a, b) => a + b, 0);
  const hasWhy = Boolean(whyText.trim());

  return (
    <article className="relative flex flex-col gap-2.5 rounded-[20px] border border-[#E3E8EF] bg-white px-4 py-3.5 shadow-[0_6px_18px_rgba(27,36,48,0.08)]">
      <span
        className="absolute right-5 top-0 h-9 w-[22px]"
        style={{ background: ACCENT, clipPath: "polygon(0 0,100% 0,100% 100%,50% 75%,0 100%)" }}
        aria-hidden
      />

      <div className="flex items-center gap-3.5 pr-8">
        <ProfileAvatar displayName={displayName} avatarUrl={avatarUrl} size="header" />
        <div className="min-w-0">
          <h1 className="truncate text-[19px] font-bold leading-tight text-[#1B2430]">{displayName}</h1>
          <p className="truncate text-[12px] text-[#5B6675]">@{username}</p>
          {bio ? <p className="mt-0.5 line-clamp-1 text-[12px] text-[#3A4452]">{bio}</p> : null}
        </div>
      </div>

      <div>
        <p className="text-[10px] tracking-[0.3em]" style={{ color: ACCENT_TEXT }}>
          MY WHY
        </p>
        {hasWhy ? (
          <p className="mt-1 font-[family-name:var(--font-profile-why),serif] text-[17px] leading-[1.55] text-[#1B2430]">
            「{whyText}」
          </p>
        ) : isOwnProfile ? (
          <Link
            href="/idea"
            className="mt-1 inline-flex min-h-[36px] items-center rounded-md border border-dashed border-[#9aa8b8] px-3.5 text-[13px] font-medium text-[#1B2430] hover:bg-[#f7f9fb]"
          >
            + {tx("WHY を書く", "Write your WHY")}
          </Link>
        ) : (
          <p className="mt-1 text-[13px] text-[#5B6675]">{tx("WHYはまだありません", "No WHY yet")}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5 rounded-xl bg-[#F6F7F9] px-3 py-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[12px] text-[#3A4452]">{tx("直近4週間", "Last 4 weeks")}</span>
          <span className="text-[12px] text-[#1B2430]">
            <b className="text-[16px]" style={{ color: ACCENT_TEXT }}>
              {activityStreak}
            </b>{" "}
            {tx("日連続", "day streak")}
          </span>
        </div>
        <div className="grid grid-cols-7 gap-[3px]" role="img" aria-label={tx("直近4週間の記録", "Activity in the last 4 weeks")}>
          {days.map((d, i) => (
            <span key={`d${i}`} className="text-center text-[10px] leading-none text-[#6b7785]" aria-hidden>
              {d}
            </span>
          ))}
          {cells.map((c) => (
            <span
              key={c.key}
              className="h-2.5 rounded-[3px]"
              style={{ background: c.future ? "transparent" : c.done ? ACCENT : "#E3E8EF" }}
              aria-hidden
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="text-[16px] font-bold leading-tight text-[#1B2430]">{totalDays}</p>
          <p className="text-[11px] text-[#5B6675]">{tx("続けた日", "Days")}</p>
        </div>
        <div>
          <p className="text-[16px] font-bold leading-tight text-[#1B2430]">{totalSteps}</p>
          <p className="text-[11px] text-[#5B6675]">{tx("残した一歩", "Steps")}</p>
        </div>
        <div>
          <p className="text-[16px] font-bold leading-tight text-[#1B2430]">{followerCount}</p>
          <p className="text-[11px] text-[#5B6675]">{tx("フォロワー", "Followers")}</p>
        </div>
      </div>
    </article>
  );
}
