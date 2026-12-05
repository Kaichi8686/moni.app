"use client";

import Link from "next/link";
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
  onTitleClick?: () => void;
  /** DM 共有スペースなど、右上ハンバーガーから開く操作 */
  onMenuClick?: () => void;
  menuAriaLabel?: string;
};

export function ConversationHeader({
  title,
  subtitle,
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
      <h1 className="truncate text-lg font-semibold tracking-tight text-zinc-900">{title}</h1>
      {subtitle ? <p className="truncate text-xs text-zinc-500">{subtitle}</p> : null}
    </>
  );

  const backClassName =
    "flex h-9 w-9 items-center justify-center rounded-full text-zinc-700 hover:bg-zinc-100";

  return (
    <header className="sticky top-0 z-10 flex items-center gap-2 border-b bg-white px-2 py-2.5">
      {slideNav ? (
        <button
          type="button"
          onClick={() => slideNav.requestBack()}
          className={backClassName}
          aria-label={tx("戻る", "Back")}
        >
          <ChevronLeft className="h-6 w-6" />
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
          <ChevronLeft className="h-6 w-6" />
        </Link>
      )}
      {onTitleClick ? (
        <button type="button" onClick={onTitleClick} className="min-w-0 flex-1 text-left">
          {titleEl}
        </button>
      ) : (
        <div className="min-w-0 flex-1">{titleEl}</div>
      )}
      {onMenuClick ? (
        <button
          type="button"
          onClick={onMenuClick}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-700 hover:bg-zinc-100"
          aria-label={menuAriaLabel ?? tx("メニュー", "Menu")}
        >
          <Menu className="h-5 w-5" />
        </button>
      ) : null}
    </header>
  );
}
