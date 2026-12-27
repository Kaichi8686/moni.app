"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n/I18nProvider";

/** マウスでこれだけ横に動かしたら、となりのカードへめくる */
const DRAG_PX = 40;

/** 点で出す枚数。これより多いと小さい画面に入りきらないので「3/12」にする */
const MAX_DOTS = 8;

/** 点の両わきの矢印。上のステップの矢印より目立たないように、線だけにする */
function SlideArrow({ dir, disabled, onClick }: { dir: "prev" | "next"; disabled: boolean; onClick: () => void }) {
  const { tx } = useI18n();
  const Icon = dir === "prev" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={dir === "prev" ? tx("前のカード", "Previous card") : tx("次のカード", "Next card")}
      className="flex h-11 w-11 items-center justify-center rounded-full text-[#80868b] enabled:active:bg-[#eceef0] disabled:text-[#d5d8dc]"
    >
      <Icon className="h-5 w-5" strokeWidth={2.4} aria-hidden />
    </button>
  );
}

/**
 * 「いまやってる」の大きいカードを1枚ずつ横にめくる。2枚以上のときだけ下に矢印と点を出す。
 * カードの間（gap-4）は左右の余白（px-4）と同じ幅にして、となりのカードをのぞかせない
 */
export function DoingCarousel({
  ids,
  label,
  children,
}: {
  /** 並んでいるミッション（最近開いた順） */
  ids: string[];
  /** 読み上げ用の名前。ミッション以外を並べるときに渡す */
  label?: string;
  children: ReactNode;
}) {
  const { tx } = useI18n();
  const listRef = useRef<HTMLUListElement | null>(null);
  /** マウスでつかんでいる位置。めくったら moved にして、離したときにカードを開かない */
  const dragRef = useRef<{ x: number; moved: boolean } | null>(null);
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

  // 指のスワイプはブラウザのスクロールに任せる。マウスではスクロールできないので、ここでめくる
  function onPointerDown(event: PointerEvent<HTMLUListElement>) {
    dragRef.current = event.pointerType === "mouse" && event.button === 0 ? { x: event.clientX, moved: false } : null;
  }

  function onPointerMove(event: PointerEvent<HTMLUListElement>) {
    const drag = dragRef.current;
    if (!drag || drag.moved || event.buttons !== 1) return;
    const moved = event.clientX - drag.x;
    if (Math.abs(moved) < DRAG_PX) return;
    drag.moved = true;
    scrollToCard(active + (moved < 0 ? 1 : -1));
  }

  return (
    <div>
      <ul
        ref={listRef}
        onScroll={measure}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onDragStart={(event) => event.preventDefault()}
        onClickCapture={(event) => {
          if (!dragRef.current?.moved) return;
          dragRef.current = null;
          event.preventDefault();
          event.stopPropagation();
        }}
        className="-mx-4 flex select-none snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label={label ?? tx("いまやってるミッション", "Missions you’re doing")}
      >
        {children}
      </ul>
      {overflows ? (
        <div className="-mb-2 flex items-center justify-center gap-1">
          <SlideArrow dir="prev" disabled={active === 0} onClick={() => scrollToCard(active - 1)} />
          {ids.length > MAX_DOTS ? (
            <span className="text-[12.5px] font-semibold tabular-nums text-[#5f6368]">
              {active + 1}/{ids.length}
            </span>
          ) : (
            <div className="flex">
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
          )}
          <SlideArrow dir="next" disabled={active === ids.length - 1} onClick={() => scrollToCard(active + 1)} />
        </div>
      ) : null}
    </div>
  );
}
