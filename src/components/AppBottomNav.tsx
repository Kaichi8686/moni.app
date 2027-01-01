"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Home, ListTodo, Mail, Search, Sparkles, Telescope } from "lucide-react";
import { useVirtualKeyboardOpen } from "@/hooks/useVirtualKeyboardOpen";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { HOME_PROJECTS_HREF, resolveHomeProjectsHref } from "@/lib/navigation/homeProjects";
import {
  closeProjectCluster,
  enterProjectListMode,
  isInsideProjectWorkspace,
  markProjectClusterUnlocked,
  openProjectCluster,
  readProjectClusterUnlocked,
  readProjectListMode,
  readStoredProjectClusterOpen,
  subscribeProjectCluster,
  writeStoredProjectClusterOpen,
} from "@/lib/navigation/projectCluster";
import {
  clearMailProjectScope,
  isProjectId,
  mailInboxHref,
  writeMailProjectScope,
} from "@/lib/messages/mailScope";
import { fetchInboxUnreadCount, INBOX_READ_EVENT } from "@/lib/messages/unreadCount";
import { supabase } from "@/lib/supabase";
import { LAST_PROJECT_CHANGE_EVENT, readLastProject } from "@/lib/workspace/lastProject";
import type { MessageKey } from "@/lib/i18n/messages";

const PROFILE_MAIL_ID = "profile-mail";
const PROJECT_MAIL_ID = "project-mail";

function isMailTabId(id: string): boolean {
  return id === PROFILE_MAIL_ID || id === PROJECT_MAIL_ID || id === "mail";
}

function getClusterUnlockedSnapshot(): boolean {
  return readProjectClusterUnlocked();
}

function getListModeSnapshot(): boolean {
  return readProjectListMode();
}

function getServerFalseSnapshot(): boolean {
  return false;
}

type NavMatch = (pathname: string, tab: string | null, segment: string | null) => boolean;

type NavItem = {
  id: string;
  href: string;
  labelKey: MessageKey;
  icon: ReactNode;
  match: NavMatch;
  badgeKey?: "mail";
};

type ThumbState = { x: number; y: number; w: number; h: number; visible: boolean };

function isProjectIssuesPath(pathname: string): boolean {
  return /^\/projects\/[0-9a-f-]{36}\/issues(?:\/|$)/i.test(pathname);
}

function isProjectOutlookPath(pathname: string): boolean {
  return /^\/projects\/[0-9a-f-]{36}\/outlook(?:\/|$)/i.test(pathname);
}

function isProjectRecruitPath(pathname: string): boolean {
  return /^\/projects\/[0-9a-f-]{36}\/recruit(?:\/|$)/i.test(pathname);
}

function isProjectCoachPath(pathname: string): boolean {
  return /^\/projects\/[0-9a-f-]{36}\/coach(?:\/|$)/i.test(pathname);
}

/** 投票（メッセージ導線）— ホーム／概要タブではなくメッセージ側として扱う */
function isProjectIdeasPath(pathname: string): boolean {
  return /^\/projects\/[0-9a-f-]{36}\/ideas(?:\/|$)/i.test(pathname);
}

function resolveProjectScopedHref(
  pathname: string,
  suffix: "issues" | "recruit" | "coach" | "outlook",
  lastProjectId?: string | null,
): string {
  const fromPath = pathname.match(/^\/projects\/([0-9a-f-]{36})(?:\/|$)/i);
  if (fromPath?.[1]) return `/projects/${fromPath[1]}/${suffix}`;
  const lastId = lastProjectId ?? readLastProject()?.id ?? null;
  if (lastId) return `/projects/${lastId}/${suffix}`;
  return HOME_PROJECTS_HREF;
}

function resolveProjectIssuesHref(pathname: string, lastProjectId?: string | null): string {
  return resolveProjectScopedHref(pathname, "issues", lastProjectId);
}

function resolveProjectCoachHref(pathname: string, lastProjectId?: string | null): string {
  return resolveProjectScopedHref(pathname, "coach", lastProjectId);
}

function resolveProjectOutlookHref(pathname: string, lastProjectId?: string | null): string {
  return resolveProjectScopedHref(pathname, "outlook", lastProjectId);
}

function subscribeLastProject(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === "moni:lastProjectId" || e.key === "moni:lastProjectName") {
      onStoreChange();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(LAST_PROJECT_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LAST_PROJECT_CHANGE_EVENT, onStoreChange);
  };
}

function getLastProjectIdSnapshot(): string | null {
  return readLastProject()?.id ?? null;
}

function getLastProjectIdServerSnapshot(): string | null {
  return null;
}

const PROJECT_ITEM: NavItem = {
  id: "projects",
  href: HOME_PROJECTS_HREF,
  labelKey: "navProjects",
  icon: <Home className="app-bottom-nav-svg" strokeWidth={1.75} aria-hidden />,
  match: (p) => {
    if (p === "/projects") return true;
    const m = p.match(/^\/projects\/([0-9a-f-]{36})(?:\/(.*))?$/i);
    if (!m) return false;
    const rest = m[2] ?? "";
    // 見通し・課題・AI（旧募集）は開いたクラスタ側の専用タブ
    if (rest === "outlook" || rest.startsWith("outlook/")) return false;
    if (rest === "issues" || rest.startsWith("issues/")) return false;
    if (rest === "coach" || rest.startsWith("coach/")) return false;
    if (rest === "recruit" || rest.startsWith("recruit/")) return false;
    // 投票はメッセージ導線（プロジェクトホーム扱いしない）
    if (rest === "ideas" || rest.startsWith("ideas/")) return false;
    return true;
  },
};

/** Closed (default): same as before — Messages / AI / Find */
const CLOSED_TABS: NavItem[] = [
  {
    id: PROFILE_MAIL_ID,
    href: "/messages",
    labelKey: "navMail",
    icon: <Mail className="app-bottom-nav-svg" strokeWidth={1.75} aria-hidden />,
    // プロジェクト側メール（?project= / 投票）は開いたクラスタ側。ここでは pathname だけでは区別できないので
    // 実際の active は render 時に onProfileMail で上書きする。
    match: (p) => p === "/messages" || p.startsWith("/messages/"),
    badgeKey: "mail",
  },
  {
    id: "ai",
    href: "/idea",
    labelKey: "navAi",
    icon: <Sparkles className="app-bottom-nav-svg" strokeWidth={1.75} aria-hidden />,
    match: (p) =>
      p === "/idea" ||
      p.startsWith("/idea/") ||
      p === "/idea-interview" ||
      p === "/invest-sim" ||
      p.startsWith("/invest-sim/"),
  },
  {
    id: "search",
    href: "/discover",
    labelKey: "navSearch",
    icon: <Search className="app-bottom-nav-svg" strokeWidth={1.75} aria-hidden />,
    match: (p) =>
      p === "/discover" ||
      p.startsWith("/discover/") ||
      p === "/league" ||
      p.startsWith("/league/") ||
      p === "/contest" ||
      p.startsWith("/contest/"),
  },
];

/** Open (project cluster): Messages / Outlook / Issues / AI */
const OPEN_TABS: NavItem[] = [
  {
    id: PROJECT_MAIL_ID,
    href: "/messages",
    labelKey: "navMail",
    icon: <Mail className="app-bottom-nav-svg" strokeWidth={1.75} aria-hidden />,
    match: (p) => p === "/messages" || p.startsWith("/messages/") || isProjectIdeasPath(p),
    badgeKey: "mail",
  },
  {
    id: "outlook",
    // href is resolved at render time via last/current project
    href: HOME_PROJECTS_HREF,
    labelKey: "navOutlook",
    icon: <Telescope className="app-bottom-nav-svg" strokeWidth={1.75} aria-hidden />,
    match: (p) => isProjectOutlookPath(p),
  },
  {
    id: "issues",
    // href is resolved at render time via last/current project
    href: HOME_PROJECTS_HREF,
    labelKey: "navIdea",
    icon: <ListTodo className="app-bottom-nav-svg" strokeWidth={1.75} aria-hidden />,
    match: (p) => isProjectIssuesPath(p),
  },
  {
    id: "coach",
    // href is resolved at render time via last/current project
    href: HOME_PROJECTS_HREF,
    labelKey: "navAi",
    icon: <Sparkles className="app-bottom-nav-svg" strokeWidth={1.75} aria-hidden />,
    match: (p) => isProjectCoachPath(p),
  },
];

const PROFILE_ITEM: NavItem = {
  id: "profile",
  href: "/profile",
  labelKey: "navProfile",
  icon: "◉",
  match: (p) => p.startsWith("/profile"),
};

/** URL だけで「プロジェクトクラスタを開くべきか」を決める（session の残骸を信じない） */
function clusterShouldOpenForLocation(
  pathname: string,
  messagesProjectParam: string | null,
  listMode: boolean,
): boolean | null {
  if (listMode || pathname === "/projects" || pathname === "/projects/") return false;
  if (isInsideProjectWorkspace(pathname)) return true;
  if (isProjectIssuesPath(pathname) || isProjectRecruitPath(pathname) || isProjectIdeasPath(pathname)) {
    return true;
  }
  const onMessages = pathname === "/messages" || pathname.startsWith("/messages/");
  if (onMessages) return isProjectId(messagesProjectParam);
  if (pathname.startsWith("/profile")) return false;
  if (CLOSED_TABS.some((item) => !isMailTabId(item.id) && item.match(pathname, null, null))) {
    return false;
  }
  return null;
}

function readInitialClusterOpenPref(): boolean {
  if (typeof window === "undefined") return false;
  const pathname = window.location.pathname;
  const project = new URLSearchParams(window.location.search).get("project");
  const fromUrl = clusterShouldOpenForLocation(pathname, project, readProjectListMode());
  if (fromUrl !== null) return fromUrl;
  return readStoredProjectClusterOpen() ?? false;
}

function measureThumb(container: HTMLElement | null): ThumbState {
  if (!container) return { x: 0, y: 0, w: 0, h: 0, visible: false };
  const active = container.querySelector<HTMLElement>(".app-bottom-nav-item.is-active");
  if (!active) return { x: 0, y: 0, w: 0, h: 0, visible: false };
  const rootRect = container.getBoundingClientRect();
  const itemRect = active.getBoundingClientRect();
  return {
    x: itemRect.left - rootRect.left + container.scrollLeft,
    y: itemRect.top - rootRect.top + container.scrollTop,
    w: itemRect.width,
    h: itemRect.height,
    visible: itemRect.width > 0 && itemRect.height > 0,
  };
}

function useSlidingThumb(
  containerRef: RefObject<HTMLElement | null>,
  enabled: boolean,
  activeKey: string | null,
  layoutKey: string | boolean,
) {
  const [thumb, setThumb] = useState<ThumbState>({ x: 0, y: 0, w: 0, h: 0, visible: false });
  const [ready, setReady] = useState(false);

  const update = useCallback(() => {
    if (!enabled) {
      setThumb((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    const next = measureThumb(containerRef.current);
    setThumb(next);
    if (next.visible) setReady(true);
  }, [containerRef, enabled]);

  useLayoutEffect(() => {
    let cancelled = false;
    const run = () => {
      if (!cancelled) update();
    };
    const raf = window.requestAnimationFrame(run);
    const timers = [60, 180, 320].map((ms) => window.setTimeout(run, ms));
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      for (const t of timers) window.clearTimeout(t);
    };
  }, [update, enabled, activeKey, layoutKey]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !enabled) return;
    const ro = new ResizeObserver(() => update());
    ro.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [containerRef, enabled, update]);

  return { thumb, ready };
}

function SlidingThumb({ thumb, ready }: { thumb: ThumbState; ready: boolean }) {
  return (
    <span
      className={`app-bottom-nav-thumb ${thumb.visible ? "is-visible" : ""} ${ready ? "is-ready" : ""}`}
      aria-hidden
      style={{
        width: thumb.w,
        height: thumb.h,
        transform: `translate(${thumb.x}px, ${thumb.y}px)`,
      }}
    />
  );
}

function NavLink({
  item,
  active,
  badgeCount,
  label,
  locale,
  className,
  href,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  badgeCount: number;
  label: string;
  locale: string;
  className?: string;
  href?: string;
  onNavigate?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <Link
      href={href ?? item.href}
      className={`app-bottom-nav-item ${active ? "is-active" : ""} ${className ?? ""}`.trim()}
      aria-current={active ? "page" : undefined}
      aria-label={
        badgeCount > 0
          ? locale === "ja"
            ? `${label}、未読${badgeCount}件`
            : `${label}, ${badgeCount} unread`
          : label
      }
      title={label}
      data-nav-id={item.id}
      onClick={(event) => onNavigate?.(event)}
    >
      <span className="app-bottom-nav-item-icon" aria-hidden>
        {item.icon}
        {badgeCount > 0 ? (
          <span className="app-bottom-nav-dot" />
        ) : null}
      </span>
    </Link>
  );
}

function AppBottomNavInner({ className }: { className?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");
  const segment = searchParams.get("segment");
  const { t, locale } = useI18n();
  const [mailUnread, setMailUnread] = useState(0);
  const [openPref, setOpenPref] = useState(readInitialClusterOpenPref);
  const [seenRouteKey, setSeenRouteKey] = useState("");
  // クラスタ展開アニメ中は開側タブをまだ押せなくする（閉じ側メッセージ位置と一瞬重なるため）
  const [openTabsArmed, setOpenTabsArmed] = useState(false);
  // プロフィール側メッセージへ遷移中に、古い ?project= URL のまま route sync が
  // プロジェクトクラスタを開き直して飛び移るのを防ぐ
  const [mailNavIntent, setMailNavIntent] = useState<"profile" | "project" | null>(null);
  const projectPillRef = useRef<HTMLDivElement>(null);
  const profilePillRef = useRef<HTMLDivElement>(null);
  const lastProjectId = useSyncExternalStore(
    subscribeLastProject,
    getLastProjectIdSnapshot,
    getLastProjectIdServerSnapshot,
  );
  const clusterUnlockedStored = useSyncExternalStore(
    subscribeProjectCluster,
    getClusterUnlockedSnapshot,
    getServerFalseSnapshot,
  );
  const listMode = useSyncExternalStore(
    subscribeProjectCluster,
    getListModeSnapshot,
    getServerFalseSnapshot,
  );

  const projectActive = PROJECT_ITEM.match(pathname, tab, segment);
  const insideProject = isInsideProjectWorkspace(pathname);
  const onProjectsList = pathname === "/projects" || pathname === "/projects/";
  const profileActive = PROFILE_ITEM.match(pathname, tab, segment);
  // 見通し・課題・AIは開いたクラスタ専用（閉じた側の AI / 探すとは別）
  const openOnlyActive = OPEN_TABS.some(
    (item) =>
      (item.id === "coach" || item.id === "issues" || item.id === "outlook") && item.match(pathname, tab, segment),
  );
  const closedSideActive = CLOSED_TABS.some(
    (item) => !isMailTabId(item.id) && item.match(pathname, tab, segment),
  );
  /** 一覧モード中／未オープン時はクラスタ開けない＝矢印なし */
  const projectClusterUnlocked =
    !listMode && (clusterUnlockedStored || insideProject || openOnlyActive);

  const issuesHref = resolveProjectIssuesHref(pathname, lastProjectId);
  const outlookHref = resolveProjectOutlookHref(pathname, lastProjectId);
  const coachHref = resolveProjectCoachHref(pathname, lastProjectId);
  /** プロジェクトブロックのメールは、そのプロジェクトのメンバー／グループに絞る */
  const projectMailHref = mailInboxHref(lastProjectId);
  /** 一覧モード中はキューブへ。そうでなければ最後のプロジェクトへ */
  const projectsHomeHref = resolveHomeProjectsHref(lastProjectId, listMode);
  const messagesProjectParam = searchParams.get("project");
  const onMessagesPath = pathname === "/messages" || pathname.startsWith("/messages/");
  // URL の ?project=（と投票パス）だけで判定する。session scope 残りでプロフィール側会話を
  // プロジェクト側扱いにしない（タブを押したのに反対側へ飛ぶ原因になっていた）
  const onProjectMail =
    (onMessagesPath && isProjectId(messagesProjectParam)) || isProjectIdeasPath(pathname);
  const onProfileMail = onMessagesPath && !onProjectMail;
  // mailProjectScope は routeKey に入れない。クリアした瞬間に再 sync され、
  // まだ ?project= の URL だとプロジェクトクラスタが開き直ってしまうため。
  const routeKey = `${pathname}|${tab ?? ""}|${segment ?? ""}|${openOnlyActive ? "1" : "0"}|${listMode ? "L" : "P"}|${messagesProjectParam ?? ""}`;

  // 同じ render で反映する（復帰直後に session の「開」が1フレーム残ってプロジェクト側メッセージが押せるのを防ぐ）
  let nextOpenPref = openPref;
  if (routeKey !== seenRouteKey) {
    setSeenRouteKey(routeKey);
    const intent =
      mailNavIntent === "profile" && onProfileMail
        ? null
        : mailNavIntent === "project" && onProjectMail
          ? null
          : mailNavIntent;
    if (intent !== mailNavIntent) setMailNavIntent(intent);

    if (openOnlyActive || insideProject) {
      // 具体的なプロジェクト内にいるときだけホームブロックを伸ばす
      if (mailNavIntent !== null) setMailNavIntent(null);
      openProjectCluster();
      nextOpenPref = true;
      setOpenPref(true);
    } else if (onProjectsList || listMode) {
      // キューブ一覧：ブロック閉じ＋矢印なしを維持
      if (mailNavIntent !== null) setMailNavIntent(null);
      enterProjectListMode();
      nextOpenPref = false;
      setOpenPref(false);
    } else if (onProjectMail) {
      // プロフィール側へ遷移中は、古い ?project= のままクラスタを開き直さない
      if (intent === "profile" || mailNavIntent === "profile") {
        closeProjectCluster();
        nextOpenPref = false;
        setOpenPref(false);
      } else {
        // プロジェクト側メール／投票：ホームブロックを伸ばす（プロフィール側メールとは別）
        openProjectCluster();
        nextOpenPref = true;
        setOpenPref(true);
      }
    } else if (onProfileMail || profileActive || closedSideActive) {
      // プロフィール側／AI／探す: 長時間離席後も session の「開」残骸でプロジェクト側を出さない
      if (mailNavIntent !== null) setMailNavIntent(null);
      clearMailProjectScope();
      closeProjectCluster();
      nextOpenPref = false;
      setOpenPref(false);
    } else {
      const fromUrl = clusterShouldOpenForLocation(pathname, messagesProjectParam, listMode);
      if (fromUrl !== null) {
        nextOpenPref = fromUrl;
        setOpenPref(fromUrl);
        if (fromUrl) openProjectCluster();
        else closeProjectCluster();
      } else {
        const stored = readStoredProjectClusterOpen();
        if (stored !== null) {
          nextOpenPref = stored;
          setOpenPref(stored);
        }
      }
    }
  }

  const clusterOpen = nextOpenPref && projectClusterUnlocked;
  if (!clusterOpen && openTabsArmed) {
    setOpenTabsArmed(false);
  }
  const openTabsLive = clusterOpen && openTabsArmed;
  // メッセージはプロジェクト側 / プロフィール側で別タブ扱い。閉じたクラスタにプロジェクトメールのマークを付けない
  const openSetActiveId =
    OPEN_TABS.find((item) =>
      isMailTabId(item.id) ? onProjectMail : item.match(pathname, tab, segment),
    )?.id ?? (projectActive ? "projects" : null);
  const closedSetActiveId =
    CLOSED_TABS.find((item) =>
      isMailTabId(item.id) ? onProfileMail : item.match(pathname, tab, segment),
    )?.id ?? (profileActive ? "profile" : null);

  const { thumb: projectThumb, ready: projectThumbReady } = useSlidingThumb(
    projectPillRef,
    clusterOpen || projectActive,
    openSetActiveId,
    clusterOpen,
  );
  const { thumb: profileThumb, ready: profileThumbReady } = useSlidingThumb(
    profilePillRef,
    !clusterOpen,
    closedSetActiveId,
    clusterOpen,
  );

  useEffect(() => {
    if (!clusterOpen) return;
    const timer = window.setTimeout(() => setOpenTabsArmed(true), 280);
    return () => window.clearTimeout(timer);
  }, [clusterOpen]);

  // 長時間バックグラウンド復帰 / bfcache 復元時: URL を正とし、session の残骸を捨てる
  useEffect(() => {
    const syncFromUrl = () => {
      const path = window.location.pathname;
      const project = new URLSearchParams(window.location.search).get("project");
      const fromUrl = clusterShouldOpenForLocation(path, project, readProjectListMode());
      if (fromUrl === false) {
        clearMailProjectScope();
        closeProjectCluster();
        setOpenPref(false);
        setMailNavIntent(null);
      } else if (fromUrl === true) {
        openProjectCluster();
        setOpenPref(true);
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") syncFromUrl();
    };
    const onPageShow = () => {
      // bfcache 復元でも session の開閉が URL と食い違うことがある
      syncFromUrl();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  const setClusterOpen = useCallback((open: boolean) => {
    if (open) markProjectClusterUnlocked();
    setOpenPref(open);
    writeStoredProjectClusterOpen(open);
  }, []);

  const expandHomeBlock = useCallback(() => {
    // 一覧モード／未選択時はホーム＝キューブのみ（クラスタは開けない）
    if (readProjectListMode()) return;
    if (!readProjectClusterUnlocked() && !isInsideProjectWorkspace(pathname)) return;
    setClusterOpen(true);
  }, [pathname, setClusterOpen]);

  const expandProfileBlock = useCallback(() => {
    setClusterOpen(false);
  }, [setClusterOpen]);

  const goProfileMail = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      // Link のデフォルト遷移と scope クリアが競合すると、古い ?project= のまま
      // プロジェクトクラスタが開き直す。意図を先に固定してから明示遷移する。
      event.preventDefault();
      setMailNavIntent("profile");
      clearMailProjectScope();
      setClusterOpen(false);
      router.push("/messages");
    },
    [router, setClusterOpen],
  );

  const goProjectMail = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      setMailNavIntent("project");
      if (lastProjectId) writeMailProjectScope(lastProjectId);
      setClusterOpen(true);
      router.push(mailInboxHref(lastProjectId));
    },
    [lastProjectId, router, setClusterOpen],
  );

  const toggleCluster = useCallback(() => {
    if (readProjectListMode()) return;
    if (!readProjectClusterUnlocked() && !isInsideProjectWorkspace(pathname)) return;
    setOpenPref((prev) => {
      const next = !prev;
      if (next) markProjectClusterUnlocked();
      writeStoredProjectClusterOpen(next);
      return next;
    });
  }, [pathname]);

  const unreadRequestRef = useRef(0);
  const refreshMailUnread = useCallback(async () => {
    // 先に始めた古い集計が後から返っても、読んだあとの結果を上書きしない
    const request = ++unreadRequestRef.current;
    if (!supabase) {
      setMailUnread(0);
      return;
    }
    try {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) {
        setMailUnread(0);
        return;
      }
      const count = await fetchInboxUnreadCount(supabase, uid);
      if (request === unreadRequestRef.current) setMailUnread(count);
    } catch {
      if (request === unreadRequestRef.current) setMailUnread(0);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshMailUnread();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshMailUnread, pathname]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    const { data: sub } = client.auth.onAuthStateChange(() => {
      void refreshMailUnread();
    });

    const channel = client
      .channel("nav-mail-unread")
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => {
        void refreshMailUnread();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "conversation_members" }, () => {
        void refreshMailUnread();
      })
      .subscribe();

    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshMailUnread();
    };
    document.addEventListener("visibilitychange", onVisible);
    const onRead = () => void refreshMailUnread();
    window.addEventListener(INBOX_READ_EVENT, onRead);
    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshMailUnread();
    }, 45000);

    return () => {
      sub.subscription.unsubscribe();
      void client.removeChannel(channel);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(INBOX_READ_EVENT, onRead);
      window.clearInterval(poll);
    };
  }, [refreshMailUnread]);

  const projectLabel = t(PROJECT_ITEM.labelKey);
  const profileLabel = t(PROFILE_ITEM.labelKey);
  const expandLabel =
    locale === "ja" ? "メッセージ・見通し・ミッション・AIを表示" : "Show messages, outlook, missions, and AI";
  const collapseLabel =
    locale === "ja" ? "メッセージ・見通し・ミッション・AIを隠す" : "Hide messages, outlook, missions, and AI";

  const keyboardOpen = useVirtualKeyboardOpen();
  const [aiChatImmersive, setAiChatImmersive] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const sync = () => setAiChatImmersive(root.classList.contains("moni-ai-chat-immersive"));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  const renderTab = (item: NavItem, className: string, side: "open" | "closed") => {
    const isMail = isMailTabId(item.id);
    const active = isMail
      ? side === "open"
        ? onProjectMail
        : onProfileMail
      : item.match(pathname, tab, segment);
    const badgeCount = item.badgeKey === "mail" ? mailUnread : 0;
    // href は clusterOpen ではなく「どちらのタブ群か」で決める。
    // 開いている間も閉じ側 DOM は残るので、clusterOpen に合わせると
    // プロフィール側メッセージのリンクがプロジェクト側 URL に化けて飛び移る。
    const href =
      item.id === "issues"
        ? issuesHref
        : item.id === "outlook"
          ? outlookHref
        : item.id === "coach"
          ? coachHref
          : isMail
            ? side === "open"
              ? projectMailHref
              : "/messages"
            : undefined;
    const onNavigate = isMail ? (side === "open" ? goProjectMail : goProfileMail) : undefined;
    return (
      <NavLink
        key={`${side}-${item.id}`}
        item={item}
        active={active}
        badgeCount={badgeCount}
        label={t(item.labelKey)}
        locale={locale}
        className={className}
        href={href}
        onNavigate={onNavigate}
      />
    );
  };

  return (
    <nav
      className={`app-bottom-nav ${keyboardOpen ? "is-keyboard-open" : ""} ${className ?? ""}`.trim()}
      aria-hidden={keyboardOpen || aiChatImmersive || undefined}
      aria-label={locale === "ja" ? "メイン機能の切り替え" : "Main navigation"}
    >
      <div className={`app-bottom-nav-inner ${clusterOpen ? "is-cluster-open" : "is-cluster-closed"}`}>
        <div
          ref={projectPillRef}
          className={`app-bottom-nav-project-pill ${clusterOpen ? "is-expanded" : "is-collapsed"}`}
        >
          <SlidingThumb thumb={projectThumb} ready={projectThumbReady} />
          <div className={`app-bottom-nav-project-anchor ${projectActive ? "is-active" : ""}`}>
            <NavLink
              item={PROJECT_ITEM}
              active={projectActive}
              badgeCount={0}
              label={projectLabel}
              locale={locale}
              className="app-bottom-nav-item--project"
              href={projectsHomeHref}
              onNavigate={expandHomeBlock}
            />
            {!clusterOpen && projectClusterUnlocked ? (
              <button
                type="button"
                className="app-bottom-nav-cluster-toggle is-expand"
                aria-expanded={false}
                aria-controls="app-bottom-nav-open-tabs"
                aria-label={expandLabel}
                title={expandLabel}
                onClick={toggleCluster}
              >
                <ChevronRight className="app-bottom-nav-cluster-chevron" strokeWidth={2.25} aria-hidden />
              </button>
            ) : null}
          </div>

          <div
            id="app-bottom-nav-open-tabs"
            className="app-bottom-nav-open-tabs"
            {...(!openTabsLive ? { inert: true } : {})}
          >
            {/* 閉じているときは DOM から外す。CSS 崩れ／復帰直後でもプロジェクト側メッセージを押せないようにする */}
            {clusterOpen
              ? OPEN_TABS.map((item) => renderTab(item, "app-bottom-nav-item--extra", "open"))
              : null}
          </div>

          <button
            type="button"
            className="app-bottom-nav-cluster-toggle is-collapse"
            aria-expanded={clusterOpen}
            aria-controls="app-bottom-nav-open-tabs"
            aria-label={collapseLabel}
            title={collapseLabel}
            onClick={toggleCluster}
            tabIndex={clusterOpen ? 0 : -1}
            {...(!clusterOpen ? { inert: true } : {})}
          >
            <ChevronLeft className="app-bottom-nav-cluster-chevron" strokeWidth={2.25} aria-hidden />
          </button>
        </div>

        <div
          ref={profilePillRef}
          className={`app-bottom-nav-profile-pill ${profileActive ? "has-profile-active" : ""}`}
        >
          <SlidingThumb thumb={profileThumb} ready={profileThumbReady} />
          <div className="app-bottom-nav-default-tabs" {...(clusterOpen ? { inert: true } : {})}>
            {!clusterOpen
              ? CLOSED_TABS.map((item) => renderTab(item, "app-bottom-nav-item--default", "closed"))
              : null}
          </div>
          <div className={`app-bottom-nav-profile-slot ${profileActive ? "is-active" : ""}`}>
            <NavLink
              item={PROFILE_ITEM}
              active={profileActive}
              badgeCount={0}
              label={profileLabel}
              locale={locale}
              className="app-bottom-nav-item--profile"
              onNavigate={expandProfileBlock}
            />
          </div>
        </div>
      </div>
    </nav>
  );
}

export function AppBottomNav({ className }: { className?: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setMounted(true), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const content = (
    <Suspense fallback={<nav className={`app-bottom-nav ${className ?? ""}`.trim()} aria-hidden />}>
      <AppBottomNavInner className={className} />
    </Suspense>
  );

  // Portal to body so any nested `position:fixed` / transformed ancestor
  // cannot trap the tab bar above the true screen bottom on iOS Safari.
  // Keep an in-tree fallback until mount so the bar never flashes away.
  if (!mounted || typeof document === "undefined") return content;
  return createPortal(content, document.body);
}
