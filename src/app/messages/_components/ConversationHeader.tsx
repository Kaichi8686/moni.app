"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, Menu } from "lucide-react";
import { useConversationSlideBack } from "@/app/messages/_components/ConversationSlideIn";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  isProjectId,
  mailInboxHref,
  writeMailProjectScope,
} from "@/lib/messages/mailScope";
import { closeProjectCluster, openProjectCluster } from "@/lib/navigation/projectCluster";

type Props = {
  title: string;
  subtitle?: string;
  avatar?: ReactNode;
  onTitleClick?: () => void;
  /** DM 共有スペースなど、右上ハンバーガーから開く操作 */
  onMenuClick?: () => void;
  menuAriaLabel?: string;
};

export function ConversationHeader({
  title,
  subtitle,
  avatar,
  onTitleClick,
  onMenuClick,
  menuAriaLabel,
}: Props) {
  const { tx } = useI18n();
  const searchParams = useSearchParams();
  const slideNav = useConversationSlideBack();
  const projectFromUrl = searchParams.get("project");
  // 戻る先は URL の ?project= のみ。session scope 残りでプロフィール会話から
  // プロジェクト inbox に戻してしまうのを防ぐ
  const projectId = isProjectId(projectFromUrl) ? projectFromUrl : null;
  const backHref = mailInboxHref(projectId);

  const titleEl = (
    <>
      {avatar}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base font-semibold leading-tight text-zinc-900">{title}</h1>
        {subtitle ? <p className="truncate text-xs text-zinc-500">{subtitle}</p> : null}
      </div>
    </>
  );

  const backClassName =
    "flex h-11 w-10 shrink-0 items-center justify-center rounded-full text-zinc-900 active:bg-zinc-100";

  return (
    <header className="z-10 flex shrink-0 items-center gap-1 border-b border-zinc-100 bg-white px-1 pb-1.5 pt-[calc(0.375rem+env(safe-area-inset-top,0px))]">
      {slideNav ? (
        <button
          type="button"
          onClick={() => slideNav.requestBack()}
          className={backClassName}
          aria-label={tx("戻る", "Back")}
        >
          <ChevronLeft className="h-7 w-7" strokeWidth={1.75} />
        </button>
      ) : (
        <Link
          href={backHref}
          onClick={() => {
            if (projectId) {
              writeMailProjectScope(projectId);
              openProjectCluster();
            } else {
              writeMailProjectScope(null);
              closeProjectCluster();
            }
          }}
          className={backClassName}
          aria-label={tx("戻る", "Back")}
        >
          <ChevronLeft className="h-7 w-7" strokeWidth={1.75} />
        </Link>
      )}
      {onTitleClick ? (
        <button type="button" onClick={onTitleClick} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
          {titleEl}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-2.5">{titleEl}</div>
      )}
      {onMenuClick ? (
        <button
          type="button"
          onClick={onMenuClick}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-zinc-900 active:bg-zinc-100"
          aria-label={menuAriaLabel ?? tx("メニュー", "Menu")}
        >
          <Menu className="h-6 w-6" strokeWidth={1.75} />
        </button>
      ) : null}
    </header>
  );
}
