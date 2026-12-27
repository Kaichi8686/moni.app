"use client";

import type { ReactNode } from "react";
import { ArrowLeft, Search, X } from "lucide-react";
import { Skeleton } from "@/components/ui/Skeleton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { PROJECT_ICON_BG, projectHashIndex } from "@/lib/projects/projectCardVisual";

/** 探すタブの部品。はじめの道・ミッションと同じ「2pxの枠＋ぼかしなしの下の厚み」でそろえる */

export const DISCOVER_FOCUS =
  "outline-none focus-visible:outline-solid focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#FFD84D]";

export const DISCOVER_PEOPLE_GRID = "grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 xl:grid-cols-3";

const TILE_GRID = "grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5";

export const DISCOVER_TEXTAREA =
  "w-full resize-none rounded-2xl border-2 border-[#eceef0] bg-white px-3.5 py-3 text-base text-[#202124] outline-none placeholder:text-[#80868b] focus:border-[#FF9600]";

/** DuoButton と同じ見た目のリンク */
export const DISCOVER_LINK_BUTTON =
  "inline-flex w-full items-center justify-center rounded-2xl bg-[#FF9600] px-6 py-3.5 text-[16px] font-extrabold leading-none text-white shadow-[0_4px_0_#D97706] transition-[transform,box-shadow] duration-75 active:translate-y-[4px] active:shadow-none";

export function DiscoverSearchField({
  value,
  onChange,
  onSubmit,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder: string;
  label: string;
}) {
  const { tx } = useI18n();
  return (
    <form
      role="search"
      className="relative w-full shrink-0"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit?.();
      }}
    >
      <Search
        className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#C76F00]"
        strokeWidth={3}
        aria-hidden
      />
      <input
        className="min-h-[52px] w-full rounded-2xl border-2 border-[#eceef0] bg-white pl-12 pr-12 text-base font-semibold text-[#202124] outline-none placeholder:font-medium placeholder:text-[#5f6368] focus:border-[#FF9600]"
        enterKeyHint="search"
        placeholder={placeholder}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          className={`absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-[#5f6368] active:opacity-60 ${DISCOVER_FOCUS}`}
          aria-label={tx("検索の文字を消す", "Clear search")}
        >
          <X className="h-5 w-5" strokeWidth={2.6} aria-hidden />
        </button>
      ) : null}
    </form>
  );
}

/** 一覧の上の見出し（「あなたの興味に近い募集」など） */
export function DiscoverListTitle({ children }: { children: ReactNode }) {
  return <p className="mb-3 text-[15px] font-extrabold text-[#202124]">{children}</p>;
}

export function DiscoverEmpty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mt-2 flex flex-col items-center rounded-[18px] bg-[#FFF4E0] px-5 py-9 text-center">
      <span
        className="grid h-[53px] w-[53px] place-items-center rounded-full bg-[#FF9600] text-white shadow-[0_5px_0_#D97706]"
        aria-hidden
      >
        <Search className="h-6 w-6" strokeWidth={3.5} />
      </span>
      <p className="mt-5 text-[16px] font-extrabold leading-snug text-[#202124]">{title}</p>
      {hint ? <p className="mt-1.5 text-[13px] leading-relaxed text-[#5F6368]">{hint}</p> : null}
    </div>
  );
}

export function DiscoverPeopleSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className={DISCOVER_PEOPLE_GRID}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-start gap-3.5">
          <Skeleton className="mt-2 h-14 w-14 shrink-0 rounded-full" />
          <Skeleton className="h-[104px] flex-1 rounded-[18px]" />
        </div>
      ))}
    </div>
  );
}

export function DiscoverTileSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className={TILE_GRID}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="aspect-[4/5] w-full rounded-[18px]" />
      ))}
    </div>
  );
}

export function DiscoverTileGrid({ children }: { children: ReactNode }) {
  return <ul className={TILE_GRID}>{children}</ul>;
}

/** プロジェクトと募集の一覧で共通のカード */
export function DiscoverTile({
  projectId,
  title,
  sub,
  reason,
  category,
  thumbnailUrl,
  recruiting,
  mine,
  onOpen,
}: {
  projectId: string;
  title: string;
  /** 題名の下の1行（求める人・プロジェクト名） */
  sub?: string | null;
  /** 自分との共通点。あれば系統の代わりに出す */
  reason?: string | null;
  category: string;
  thumbnailUrl?: string | null;
  recruiting?: boolean;
  mine?: boolean;
  onOpen: () => void;
}) {
  const { tx } = useI18n();
  const thumb = thumbnailUrl?.trim();
  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={onOpen}
        className={`flex h-full w-full min-w-0 flex-col overflow-hidden rounded-[18px] border-2 border-[#e3e5e8] bg-white text-left shadow-[0_4px_0_#e3e5e8] transition-[transform,box-shadow] duration-75 active:translate-y-[4px] active:shadow-none ${DISCOVER_FOCUS}`}
      >
        <span className="relative block aspect-[4/3] w-full overflow-hidden bg-[#f1f3f4]">
          {thumb ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="" className="h-full w-full object-cover" />
          ) : (
            <span
              className={`flex h-full w-full items-center justify-center text-5xl font-black text-white ${PROJECT_ICON_BG[projectHashIndex(projectId, PROJECT_ICON_BG.length)]}`}
              aria-hidden
            >
              {(title.trim().charAt(0) || "P").toUpperCase()}
            </span>
          )}
          {mine || recruiting ? (
            <span className="absolute bottom-2 left-2 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold leading-none text-[#A85600]">
              {mine ? tx("あなたの募集", "Yours") : tx("仲間募集中", "Recruiting")}
            </span>
          ) : null}
        </span>
        <span className="flex w-full min-w-0 flex-1 flex-col px-3 pb-3 pt-2.5">
          <span className="line-clamp-2 w-full break-words text-[15px] font-extrabold leading-snug text-[#202124] [overflow-wrap:anywhere]">
            {title}
          </span>
          {sub ? <span className="mt-0.5 line-clamp-1 w-full text-[12px] text-[#5F6368]">{sub}</span> : null}
          <span
            className={`mt-auto line-clamp-1 w-full pt-1.5 text-[12px] ${reason ? "font-bold text-[#A85600]" : "text-[#5F6368]"}`}
          >
            {reason || category}
          </span>
        </span>
      </button>
    </li>
  );
}

/** 詳細画面の上の行 */
export function DiscoverDetailHeader({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const { tx } = useI18n();
  return (
    <div className="flex shrink-0 items-center justify-between px-3 py-2">
      <button
        type="button"
        className={`grid h-11 w-11 place-items-center rounded-full text-[#202124] active:bg-[#f1f3f4] ${DISCOVER_FOCUS}`}
        onClick={onClose}
        aria-label={tx("閉じる", "Close")}
      >
        <ArrowLeft className="h-5 w-5" strokeWidth={2.5} aria-hidden />
      </button>
      <h3 id={id} className="text-[15px] font-extrabold text-[#202124]">
        {title}
      </h3>
      <span className="w-11 shrink-0" aria-hidden />
    </div>
  );
}
