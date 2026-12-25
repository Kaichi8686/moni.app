"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";

/**
 * 「いまやってる」の大きいカードを1枚ずつ横にめくる。2枚以上のときだけ下に点を出す。
 * カードの間（gap-4）は左右の余白（px-4）と同じ幅にして、となりのカードをのぞかせない
 */
export function DoingCarousel({
  ids,
  children,
}: {
  /** 並んでいるミッション（最近開いた順） */
  ids: string[];
  children: ReactNode;
}) {
  const { tx } = useI18n();
  const listRef = useRef<HTMLUListElement | null>(null);
  const [active, setActive] = useState(0);
  const [overflows, setOverflows] = useState(false);
  const idsKey = ids.join(",");

  const measure = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const max = list.scrollWidth - list.clientWidth;
    setOverflows(max > 1);
    const lefts = Array.from(list.children, (card) => (card as HTMLElement).offsetLeft);
    const at = list.scrollLeft;
    // 右端では最後のカードが左にそろわないので、最後とみなす
    setActive(
      max > 1 && at >= max - 1
        ? lefts.length - 1
        : lefts.reduce(
            (best, left, index) =>
              Math.abs(left - lefts[0] - at) < Math.abs(lefts[best] - lefts[0] - at) ? index : best,
            0,
          ),
    );
  }, []);

  const scrollToCard = useCallback((index: number) => {
    const list = listRef.current;
    const first = list?.children[0] as HTMLElement | undefined;
    const card = list?.children[index] as HTMLElement | undefined;
    if (list && first && card) list.scrollTo({ left: card.offsetLeft - first.offsetLeft, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [idsKey, measure]);

  // 開いたもの・始めたものが先頭に来るので、先頭が変わったらそこを見せる
  const firstId = ids[0];
  useEffect(() => {
    listRef.current?.scrollTo({ left: 0 });
  }, [firstId]);

  return (
    <div>
      <ul
        ref={listRef}
        onScroll={measure}
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label={tx("いまやってるミッション", "Missions you’re doing")}
      >
        {children}
      </ul>
      {overflows ? (
        <div className="mt-1 flex justify-center">
          {ids.map((id, index) => (
            <button
              key={id}
              type="button"
              onClick={() => scrollToCard(index)}
              aria-label={tx(`${index + 1}つ目を見る`, `Show ${index + 1}`)}
              aria-current={index === active}
              className="flex h-7 min-w-[18px] items-center justify-center px-[3px]"
            >
              <span
                className={`h-[7px] rounded-full transition-[width,background-color] ${
                  index === active ? "w-[18px] bg-[#FF9600]" : "w-[7px] bg-[#d5d8dc]"
                }`}
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
