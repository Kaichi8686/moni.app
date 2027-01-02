"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AppBrandHeader } from "@/components/AppBrandHeader";
import { ProjectTabGlide, type AppFeatureKey } from "@/components/projects/ProjectTabGlide";
import { ProjectNoticeBell } from "@/components/projects/ProjectNoticeBell";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { enterProjectListMode, readProjectListMode } from "@/lib/navigation/projectCluster";
import { supabase } from "@/lib/supabase";
import { readLastProject } from "@/lib/workspace/lastProject";

function ProjectsHomeViewInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { tx } = useI18n();
  /** キューブ一覧を明示表示（スイッチャー「一覧に戻る」など） */
  const forceList = searchParams.get("list") === "1";
  const startCreate = searchParams.get("create") === "1";
  const initialName = searchParams.get("name") ?? "";
  const initialDescription = searchParams.get("desc") ?? "";
  const [hasSession, setHasSession] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [listRefreshKey, setListRefreshKey] = useState(0);
  /**
   * 一覧モード／?list=1／last なし → すぐキューブを出す。
   * last があるときだけ短いリダイレクト待ち（membership 全件は待たない）。
   */
  const [resolving, setResolving] = useState(() => {
    if (forceList) return false;
    if (typeof window === "undefined") return false;
    if (readProjectListMode()) return false;
    return Boolean(readLastProject()?.id);
  });

  useEffect(() => {
    let cancelled = false;

    const showList = () => {
      if (cancelled) return;
      enterProjectListMode();
      setResolving(false);
    };

    const applySession = (session: { user: { id: string; email?: string | null } } | null) => {
      if (cancelled) return;
      setHasSession(Boolean(session));
      setUserId(session?.user.id ?? null);
    };

    if (forceList) {
      if (!supabase) {
        const t = window.setTimeout(showList, 0);
        return () => {
          cancelled = true;
          window.clearTimeout(t);
        };
      }
      const client = supabase;
      void client.auth.getSession().then(({ data }) => applySession(data.session));
      const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
        applySession(session);
      });
      const t = window.setTimeout(showList, 0);
      return () => {
        cancelled = true;
        window.clearTimeout(t);
        sub.subscription.unsubscribe();
      };
    }

    if (!supabase) {
      const t = window.setTimeout(showList, 0);
      return () => {
        cancelled = true;
        window.clearTimeout(t);
      };
    }

    const client = supabase;

    void (async () => {
      const { data } = await client.auth.getSession();
      if (cancelled) return;
      const session = data.session;
      applySession(session);
      const uid = session?.user.id;
      if (!uid) {
        // 未ログインは LP のみ（プレビュー侵入も不可）
        router.replace("/?landing=1");
        return;
      }

      // 「一覧に戻る」後は、他タブからホームに戻ってもキューブのまま
      if (readProjectListMode()) {
        showList();
        return;
      }

      const last = readLastProject();
      // membership 全件取得は待たず、last があれば即 overview へ（権限は各ページ側で判定）
      if (last?.id) {
        router.replace(`/projects/${last.id}/overview`);
        return;
      }

      showList();
    })();

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      applySession(session);
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [forceList, router]);

  function onNavigate(key: AppFeatureKey) {
    if (key === "projects") return;
    if (key === "account") {
      router.push("/profile");
      return;
    }
    if (key === "chat" || key === "discovery") {
      router.push("/discover");
      return;
    }
    if (key === "mentor" || key === "articles") {
      router.push("/idea");
      return;
    }
    router.push("/projects");
  }

  if (resolving) {
    return (
      <div
        id="moni-app"
        className="projects-soft-lilac-bg relative flex min-h-[100dvh] flex-col items-center justify-center pt-[env(safe-area-inset-top,0px)] text-zinc-500"
      >
        <p className="text-sm font-medium">{tx("プロジェクトを開いています…", "Opening project…")}</p>
      </div>
    );
  }

  return (
    <div
      id="moni-app"
      className="projects-soft-lilac-bg relative flex min-h-[100dvh] flex-col pt-[env(safe-area-inset-top,0px)] text-zinc-900 antialiased"
    >
      <div className="relative mx-auto flex w-full max-w-none flex-1 flex-col pb-bottom-nav">
        <AppBrandHeader
          right={
            !hasSession ? (
              <Link
                href="/login"
                className="inline-flex min-h-[40px] shrink-0 touch-manipulation items-center rounded-lg border border-zinc-900 bg-zinc-900 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800"
              >
                {tx("ログイン", "Log in")}
              </Link>
            ) : (
              <ProjectNoticeBell
                userId={userId}
                onAccepted={() => setListRefreshKey((k) => k + 1)}
              />
            )
          }
        />

        <main className="flex min-h-0 flex-1 flex-col">
          <ProjectTabGlide
            hasSession={hasSession}
            userId={userId}
            onNavigate={onNavigate}
            fillViewport
            reloadSignal={listRefreshKey}
            startCreate={startCreate}
            initialName={initialName}
            initialDescription={initialDescription}
          />
        </main>
      </div>
    </div>
  );
}

export function ProjectsHomeView() {
  return (
    <Suspense
      fallback={
        <div className="projects-soft-lilac-bg flex min-h-[100dvh] items-center justify-center text-sm text-zinc-500">
          Loading…
        </div>
      }
    >
      <ProjectsHomeViewInner />
    </Suspense>
  );
}
