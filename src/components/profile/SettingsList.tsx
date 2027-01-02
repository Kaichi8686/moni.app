"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Flag,
  HelpCircle,
  Lock,
  UserCircle,
} from "lucide-react";
import { AppAdminDashboard } from "@/components/admin/AppAdminDashboard";
import { AppBrandHeader } from "@/components/AppBrandHeader";
import { NotificationSettings } from "@/components/settings/NotificationSettings";
import { WhyRebuildPanel } from "@/components/settings/WhyRebuildPanel";
import { SettingsRow, type SettingsItem } from "@/components/settings/SettingsRow";
import { isAppAdminUser } from "@/lib/auth/appAdmin";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { supabase } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";

const ROLE_BADGE: Record<string, [string, string]> = {
  child: ["子ども", "Child"],
  parent: ["保護者", "Parent"],
  investor: ["投資家/起業家", "Investor"],
  admin: ["運営管理者", "Admin"],
};

export function SettingsList() {
  const router = useRouter();
  const { tx, locale } = useI18n();
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string>("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    void client.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      if (!data.session) return;
      const { data: profile } = await client
        .from("profiles")
        .select("role, display_name, avatar_url")
        .eq("id", data.session.user.id)
        .maybeSingle();
      setRole((profile?.role as string) ?? null);
      setDisplayName(((profile?.display_name as string) ?? "").trim());
      setAvatarUrl((profile?.avatar_url as string) || null);
    });
  }, []);

  const isAdmin = isAppAdminUser({ email: session?.user.email, role });

  const settingsGroups: { id: string; title: string; items: SettingsItem[] }[] = [
    {
      id: "profile",
      title: tx("プロフィール", "Profile"),
      items: [
        {
          icon: UserCircle,
          label: tx("プロフィールを編集", "Edit profile"),
          description: tx("名前・bio・写真・リンク", "Name, bio, photo, links"),
          href: "/profile/edit",
          color: "#18181B",
        },
        {
          icon: Eye,
          label: tx("プロフィールを見る", "View profile"),
          description: tx("公開プロフィールのプレビュー", "Preview your public profile"),
          href: "/profile",
          color: "#8B5CF6",
        },
      ],
    },
    {
      id: "privacy",
      title: tx("プライバシーと安全", "Privacy & safety"),
      items: [
        {
          icon: Lock,
          label: tx("アカウント切り替え", "Switch account"),
          description: tx("別のアカウントでログイン", "Log in with another account"),
          href: "/?auth=signin",
          color: "#059669",
        },
      ],
    },
    {
      id: "support",
      title: tx("サポート", "Support"),
      items: [
        {
          icon: HelpCircle,
          label: tx("moniについて", "About moni"),
          description: tx("サービスの説明ページ", "Product overview"),
          href: "/?landing=1",
          color: "#52525B",
        },
        {
          icon: Flag,
          label: tx("不具合を報告", "Report a problem"),
          href: "mailto:support@moni.app?subject=不具合報告",
          color: "#EF4444",
        },
      ],
    },
  ];

  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    // タブ画面ではなく LP へ（ログインは LP 上のモーダル）
    router.replace("/");
  }

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-zinc-100 pb-bottom-nav text-zinc-900 antialiased">
      <AppBrandHeader
        left={
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg transition hover:bg-zinc-100"
            aria-label={tx("戻る", "Back")}
          >
            <ChevronLeft className="h-5 w-5 text-zinc-900" />
          </button>
        }
        className="border-[#E5E7EB]"
      />

      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pb-6 pt-4 sm:px-6">
        {session ? (
          <Link
            href="/profile/edit"
            className="flex items-center gap-3 rounded-[18px] bg-white p-4 transition active:scale-[0.99]"
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-500 text-xl font-bold text-white">
                {(displayName || session.user.email || "?").slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[17px] font-bold text-zinc-900">
                {displayName || tx("名前未設定", "No name")}
              </p>
              <p className="truncate text-[13px] text-zinc-500">{session.user.email}</p>
              {role && ROLE_BADGE[role] ? (
                <span className="mt-1.5 inline-block rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-bold text-violet-700">
                  {tx(ROLE_BADGE[role][0], ROLE_BADGE[role][1])}
                </span>
              ) : null}
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-zinc-400" aria-hidden />
          </Link>
        ) : null}

        {session && isAdmin ? (
          <div className="mt-3">
            <AppAdminDashboard session={session} language={locale} compact />
          </div>
        ) : null}

        <nav aria-label={tx("設定メニュー", "Settings menu")}>
          {settingsGroups.map((group, gi) => (
            <section key={group.id}>
              <h2 className="mx-1 mb-2 mt-5 text-xs font-bold text-zinc-500">{group.title}</h2>
              <ul className="overflow-hidden rounded-[18px] bg-white">
                {group.items.map((item, i) => (
                  <li key={item.label}>
                    <SettingsRow item={item} isLast={i === group.items.length - 1} />
                  </li>
                ))}
              </ul>
              {gi === 0 && session ? (
                <>
                  <h2 className="mx-1 mb-2 mt-5 text-xs font-bold text-zinc-500">
                    {tx("通知・言語", "Notifications & language")}
                  </h2>
                  <div className="overflow-hidden rounded-[18px] bg-white">
                    <NotificationSettings userId={session.user.id} email={session.user.email} variant="embedded" />
                  </div>
                </>
              ) : null}
            </section>
          ))}
        </nav>

        <div className="mt-5">
          <WhyRebuildPanel />
        </div>

        <div className="mt-auto pt-5">
          {session ? (
            <button
              type="button"
              onClick={() => void signOut()}
              className="w-full rounded-[18px] bg-white py-4 text-[15px] font-bold text-rose-600 transition hover:bg-rose-50 active:scale-[0.99]"
            >
              {tx("ログアウト", "Log out")}
            </button>
          ) : null}
          <p className="mt-4 text-center text-xs font-medium text-zinc-400">moni v2.0.0</p>
        </div>
      </div>
    </div>
  );
}
