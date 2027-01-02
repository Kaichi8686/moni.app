"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ProfileActivityGraph } from "@/components/gamification/ProfileActivityGraph";
import { badgeLabel, getBadgeDefinition } from "@/lib/gamification/badges";
import { MONI_TIER_META } from "@/lib/gamification/moniTier";
import { milestoneTypeLabel } from "@/lib/gamification/milestones";
import { loadProfileGamification } from "@/lib/gamification/profileGamification";
import { buildPortfolioData, type PortfolioData } from "@/lib/portfolio/buildPortfolioData";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { supabase, supabaseEnabled } from "@/lib/supabase";
import { WorkspacePageSkeleton } from "@/components/ui/Skeleton";

export default function PortfolioPage() {
  const { locale, tx } = useI18n();
  const params = useParams();
  const userId = typeof params.userId === "string" ? params.userId : "";
  const [data, setData] = useState<PortfolioData | null>(null);
  const [activityLog, setActivityLog] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!supabase || !userId) return;
    setLoading(true);
    const [portfolio, gam] = await Promise.all([
      buildPortfolioData(supabase, userId),
      loadProfileGamification(supabase, userId),
    ]);
    setData(portfolio);
    setActivityLog(gam.activityLog);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  if (!supabaseEnabled) {
    return <p className="p-8 text-center text-sm">{tx("Supabase 未接続", "Supabase not connected")}</p>;
  }

  if (loading) {
    return <WorkspacePageSkeleton className="p-8" />;
  }
  if (!data?.profile) {
    return <p className="p-8 text-center text-sm text-rose-600">{tx("見つかりません", "Not found")}</p>;
  }

  const tier = MONI_TIER_META[data.tier];
  const tierDesc = locale === "en" ? tier.descriptionEn : tier.description;

  const activeDays = Object.keys(activityLog).length;
  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale === "en" ? "en-US" : "ja-JP", { year: "numeric", month: "short", day: "numeric" });
  const stats = [
    { label: tx("連続", "Streak"), value: data.activityStreak, unit: tx("日", "d") },
    { label: tx("活動日", "Active days"), value: activeDays, unit: tx("日", "d") },
    { label: tx("プロジェクト", "Projects"), value: data.projects.length, unit: "" },
    { label: tx("バッジ", "Badges"), value: data.badges.length, unit: "" },
  ];
  const sectionTitle = "text-[11px] font-medium tracking-[0.24em] text-[#9A6B12]";

  return (
    <div className="min-h-[100dvh] bg-[#F3F5F7] pb-12 text-[#1B2430]">
      <header className="sticky top-0 z-10 border-b border-[#e1e6ec] bg-white/90 px-2 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-2xl items-center gap-1">
          <Link
            href={`/profile/${userId}`}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-lg hover:bg-zinc-100"
            aria-label={tx("戻る", "Back")}
          >
            ←
          </Link>
          <p className="text-[14px] font-medium text-[#5B6675]">{tx("ポートフォリオ", "Portfolio")}</p>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-3 px-4 py-4">
        <section className="relative overflow-hidden rounded-[20px] border border-[#E3E8EF] bg-white shadow-[0_6px_18px_rgba(27,36,48,0.08)]">
          <div className="h-16 bg-[linear-gradient(135deg,#F6EBD2,#F6F7F9)]" aria-hidden />
          <span
            className="absolute right-5 top-0 h-10 w-6 bg-[#E8B64C]"
            style={{ clipPath: "polygon(0 0,100% 0,100% 100%,50% 75%,0 100%)" }}
            aria-hidden
          />
          <div className="-mt-9 px-5 pb-5">
            <div className="h-[72px] w-[72px] overflow-hidden rounded-full border-4 border-white bg-[#E3E8EF]">
              {data.profile.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={data.profile.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : null}
            </div>
            <h1 className="mt-2 text-[22px] font-bold leading-tight">{data.profile.displayName}</h1>
            <p className="text-[12px] text-[#5B6675]">@{data.profile.username}</p>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#EBD9AE] bg-[#FBF5E7] px-2.5 py-1 text-[12px] font-medium text-[#7A5410]">
              {tier.label}
              <span className="text-[#9A6B12]/70">·</span>
              <span className="font-normal">{tierDesc}</span>
            </span>
            {data.profile.bio ? (
              <p className="mt-3 text-[14px] leading-[1.7] text-[#3A4452]">{data.profile.bio}</p>
            ) : null}
            <div className="mt-4 grid grid-cols-4 divide-x divide-[#EEF1F5] rounded-xl bg-[#F6F7F9] py-2.5">
              {stats.map((st) => (
                <div key={st.label} className="text-center">
                  <p className="text-[18px] font-bold leading-tight">
                    {st.value}
                    <span className="text-[11px] font-normal text-[#5B6675]">{st.unit}</span>
                  </p>
                  <p className="text-[10px] text-[#5B6675]">{st.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#e1e6ec] bg-white p-4">
          <h2 className={sectionTitle}>PROJECTS</h2>
          {data.projects.length === 0 ? (
            <p className="mt-2 text-[13px] text-[#5B6675]">{tx("参加プロジェクトはまだありません", "No projects yet")}</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {data.projects.map((p, i) => (
                <li key={p.id}>
                  <Link
                    href={`/projects/${p.id}/overview`}
                    className="flex gap-3 rounded-xl border border-[#E3E8EF] p-3.5 transition hover:border-[#cfd6de] hover:bg-[#fafbfc]"
                  >
                    <span className="font-[family-name:var(--font-profile-why),serif] text-[22px] leading-none text-[#E8B64C]">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-bold">{p.name}</p>
                      {p.description ? (
                        <p className="mt-1 line-clamp-2 text-[12px] leading-[1.6] text-[#5B6675]">{p.description}</p>
                      ) : null}
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-[#3A4452]">
                        <span className="rounded-full bg-[#F3F5F7] px-2 py-0.5">
                          {tx("マイルストーン", "Milestones")} {p.milestoneCount}
                        </span>
                        <span className="rounded-full bg-[#F3F5F7] px-2 py-0.5">
                          {tx("進行中のミッション", "Open missions")} {p.openIssueCount}
                        </span>
                      </div>
                    </div>
                    <span className="self-center text-[#9aa8b8]" aria-hidden>
                      ›
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {data.badges.length > 0 ? (
          <section className="rounded-2xl border border-[#e1e6ec] bg-white p-4">
            <h2 className={sectionTitle}>BADGES</h2>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {data.badges.map((b) => {
                const def = getBadgeDefinition(b.id);
                const label = def ? badgeLabel(def, locale) : b.label;
                return (
                  <div key={b.id} className="flex flex-col items-center gap-1 rounded-xl bg-[#F6F7F9] px-2 py-3 text-center">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[20px] shadow-[0_1px_3px_rgba(27,36,48,0.1)]" aria-hidden>
                      {b.icon}
                    </span>
                    <span className="text-[11px] font-medium leading-tight text-[#3A4452]">{label}</span>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {data.milestones.length > 0 ? (
          <section className="rounded-2xl border border-[#e1e6ec] bg-white p-4">
            <h2 className={sectionTitle}>MILESTONES</h2>
            <ol className="mt-3 border-l-2 border-[#EEF1F5] pl-4">
              {data.milestones.map((m) => (
                <li key={m.id} className="relative pb-3 last:pb-0">
                  <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 border-white bg-[#E8B64C]" aria-hidden />
                  <p className="text-[11px] text-[#5B6675]">
                    {fmtDate(m.achievedAt)} · {milestoneTypeLabel(m.type, locale)}
                  </p>
                  <p className="text-[14px] font-medium">{m.title}</p>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <ProfileActivityGraph activityLog={activityLog} />
      </main>
    </div>
  );
}
