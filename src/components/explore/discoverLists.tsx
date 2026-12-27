"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { DISCOVER_CARD, DISCOVER_FOCUS, DISCOVER_GRID, DiscoverListTitle } from "@/components/explore/discoverUi";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** 横のスライドに並べる数。これより多いときは、最後に「もっと見る」を出す */
const SLIDE_COUNT = 6;
/** 「もっと見る」で広げたときの数と、さらに1回に増やす数 */
const CARDS_STEP = 12;
const ROWS_STEP = 10;
/** 上にスライドが出ているときの、一覧のはじめの数 */
const ROWS_SHORT = 4;

function MoreButton({ onClick }: { onClick: () => void }) {
  const { tx } = useI18n();
  return (
    <button
      type="button"
      onClick={onClick}
      className={`mt-4 flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-[#e3e5e8] bg-white text-[15px] font-extrabold text-[#A85600] shadow-[0_4px_0_#e3e5e8] transition-[transform,box-shadow] duration-75 active:translate-y-[4px] active:shadow-none ${DISCOVER_FOCUS}`}
    >
      {tx("もっと見る", "Show more")}
      <ChevronDown className="h-5 w-5" strokeWidth={2.8} aria-hidden />
    </button>
  );
}

/** おすすめの欄。中くらいのカードを横にスライドし、「もっと見る」で下に広げる */
export function DiscoverSlide<T>({
  title,
  items,
  renderCard,
}: {
  title: string;
  items: T[];
  /** カード（li）を返す。className は li に付ける */
  renderCard: (item: T, className?: string) => ReactNode;
}) {
  const { tx } = useI18n();
  const listRef = useRef<HTMLUListElement | null>(null);
  /** 広げて出している人数。0 はスライドのまま */
  const [shown, setShown] = useState(0);
  const [edge, setEdge] = useState({ prev: false, next: false });
  const expanded = shown > 0;

  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const max = list.scrollWidth - list.clientWidth;
    setEdge({ prev: list.scrollLeft > 1, next: list.scrollLeft < max - 1 });
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [expanded, items, measure]);

  const slide = (dir: 1 | -1) => {
    const list = listRef.current;
    list?.scrollBy({ left: dir * list.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <section>
      <div className="flex items-start justify-between">
        <DiscoverListTitle>{title}</DiscoverListTitle>
        {/* 指でスライドできない、マウスの画面だけに出す */}
        {!expanded && (edge.prev || edge.next) ? (
          <div className="-mt-2.5 hidden [@media(hover:hover)_and_(pointer:fine)]:flex">
            {([-1, 1] as const).map((dir) => {
              const Icon = dir < 0 ? ChevronLeft : ChevronRight;
              return (
                <button
                  key={dir}
                  type="button"
                  disabled={dir < 0 ? !edge.prev : !edge.next}
                  onClick={() => slide(dir)}
                  aria-label={dir < 0 ? tx("前へ", "Previous") : tx("次へ", "Next")}
                  className={`grid h-11 w-11 place-items-center rounded-full text-[#5F6368] enabled:active:bg-[#eceef0] disabled:text-[#d5d8dc] ${DISCOVER_FOCUS}`}
                >
                  <Icon className="h-5 w-5" strokeWidth={2.6} aria-hidden />
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
      {expanded ? (
        <>
          <ul className={DISCOVER_GRID}>
            {items.slice(0, shown).map((item) => renderCard(item))}
          </ul>
          {items.length > shown ? <MoreButton onClick={() => setShown((n) => n + CARDS_STEP)} /> : null}
        </>
      ) : (
        <ul
          ref={listRef}
          onScroll={measure}
          className="-mx-4 -mt-1 flex snap-x scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 pt-1 [scrollbar-width:none] sm:-mx-5 sm:scroll-px-5 sm:px-5 [&::-webkit-scrollbar]:hidden"
        >
          {items.slice(0, SLIDE_COUNT).map((item) => renderCard(item, "w-[200px] shrink-0 snap-start"))}
          {items.length > SLIDE_COUNT ? (
            <li className="w-[140px] shrink-0 snap-start">
              <button
                type="button"
                onClick={() => setShown(CARDS_STEP)}
                className={`${DISCOVER_CARD} items-center justify-center gap-3 !text-center ${DISCOVER_FOCUS}`}
              >
                <span
                  className="grid h-[53px] w-[53px] place-items-center rounded-full bg-[#FF9600] text-white shadow-[0_5px_0_#D97706]"
                  aria-hidden
                >
                  <ChevronRight className="h-6 w-6" strokeWidth={3.5} />
                </span>
                <span className="text-[15px] font-extrabold text-[#A85600]">{tx("もっと見る", "Show more")}</span>
              </button>
            </li>
          ) : null}
        </ul>
      )}
    </section>
  );
}

/** 枠のない一覧。「もっと見る」で続きを出す */
export function DiscoverRows<T>({
  items,
  renderRow,
  short = false,
}: {
  items: T[];
  renderRow: (item: T) => ReactNode;
  /** 短めに始める */
  short?: boolean;
}) {
  const [shown, setShown] = useState(short ? ROWS_SHORT : ROWS_STEP);
  return (
    <>
      <ul className="grid grid-cols-1 gap-x-8 md:grid-cols-2">{items.slice(0, shown).map(renderRow)}</ul>
      {items.length > shown ? <MoreButton onClick={() => setShown((n) => n + ROWS_STEP)} /> : null}
    </>
  );
}

/** 一覧の1行（人・プロジェクト・募集で共通） */
export function DiscoverRow({
  leading,
  title,
  sub,
  note,
  highlight,
  label,
  onOpen,
}: {
  leading: ReactNode;
  title: string;
  sub?: string | null;
  note: string;
  /** note が自分との共通点のとき */
  highlight: boolean;
  label?: string;
  onOpen: () => void;
}) {
  return (
    <li className="min-w-0 border-b-2 border-[#f1f3f4]">
      <button
        type="button"
        onClick={onOpen}
        aria-label={label}
        className={`flex w-full min-w-0 items-center gap-3.5 rounded-xl py-3 text-left active:opacity-60 ${DISCOVER_FOCUS}`}
      >
        {leading}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[16px] font-extrabold text-[#202124]">{title}</span>
          {sub ? <span className="truncate text-[13px] text-[#5F6368]">{sub}</span> : null}
          <span className={`truncate text-[12px] ${highlight ? "font-bold text-[#A85600]" : "text-[#5F6368]"}`}>
            {note}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-[#9aa0a6]" strokeWidth={2.4} aria-hidden />
      </button>
    </li>
  );
}
