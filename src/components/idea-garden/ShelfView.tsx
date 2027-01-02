"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { motion } from "framer-motion";
import { FlowerArt } from "@/components/idea-garden/illustrations/FlowerArt";
import { formatWeekLabel } from "@/lib/idea-garden/calendar";
import type { PlantedIdea } from "@/lib/idea-garden/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

const COLS = 3;
/** 見た目用の最低棚段数（スクロールでいくらでも増える） */
const MIN_ROWS = 2;

type Props = {
  weekKeys: string[];
  weekIndex: number;
  onWeekIndex: (i: number) => void;
  plants: PlantedIdea[];
  headerSlot?: ReactNode;
  onPlantClick?: (plant: PlantedIdea) => void;
  /** 丸囲みプラス → 新しい種袋選びへ */
  onAddClick?: () => void;
};

type Slot =
  | { type: "plant"; plant: PlantedIdea }
  | { type: "add" }
  | { type: "empty" };

/**
 * プラスは常に左上 (0,0)。
 * 花は下段から左→右、段が埋まったら一段上へ（古いほど下、新しいほど上）。
 */
function buildShelfRows(plants: PlantedIdea[], showAdd: boolean): Slot[][] {
  const sorted = [...plants].sort((a, b) => {
    const byCreated = a.createdAt.localeCompare(b.createdAt);
    if (byCreated !== 0) return byCreated;
    return a.dateKey.localeCompare(b.dateKey) || a.id.localeCompare(b.id);
  });

  const plantCount = sorted.length;
  const occupied = plantCount + (showAdd ? 1 : 0);
  const rowCount = Math.max(MIN_ROWS, Math.ceil(Math.max(occupied, 1) / COLS));
  const rows: Slot[][] = Array.from({ length: rowCount }, () =>
    Array.from({ length: COLS }, () => ({ type: "empty" as const })),
  );

  if (showAdd) {
    rows[0]![0] = { type: "add" };
  }

  // 下段左から上へ。プラス枠 (0,0) はスキップ
  let pi = 0;
  for (let ri = rowCount - 1; ri >= 0 && pi < plantCount; ri--) {
    for (let ci = 0; ci < COLS && pi < plantCount; ci++) {
      if (ri === 0 && ci === 0 && showAdd) continue;
      rows[ri]![ci] = { type: "plant", plant: sorted[pi]! };
      pi += 1;
    }
  }

  return rows;
}

export function ShelfView({
  weekKeys,
  weekIndex,
  onWeekIndex,
  plants,
  headerSlot,
  onPlantClick,
  onAddClick,
}: Props) {
  const { tx, locale } = useI18n();
  const weekKey = weekKeys[weekIndex] ?? weekKeys[0]!;
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const goPrev = () => {
    if (weekIndex < weekKeys.length - 1) onWeekIndex(weekIndex + 1);
  };
  const goNext = () => {
    if (weekIndex > 0) onWeekIndex(weekIndex - 1);
  };

  const showAdd = Boolean(onAddClick);
  const rows = buildShelfRows(plants, showAdd);

  // 見える範囲は下段寄り（最初の花が下の棚に来る）
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [plants.length, weekIndex, showAdd]);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col px-4 pb-4 pt-2">
      {headerSlot}

      <div className="mt-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={goPrev}
          disabled={weekIndex >= weekKeys.length - 1}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#3C3C3C] shadow-sm disabled:opacity-30"
          aria-label={tx("先週", "Previous week")}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <p className="text-center text-[14px] font-extrabold text-[#3C3C3C]">
          {formatWeekLabel(weekKey, locale === "en" ? "en" : "ja")}
        </p>
        <button
          type="button"
          onClick={goNext}
          disabled={weekIndex <= 0}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#3C3C3C] shadow-sm disabled:opacity-30"
          aria-label={tx("今週へ", "Newer week")}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div
        className="relative mt-4 overflow-hidden rounded-[1.75rem] border-[3px] border-[#B88A5E] bg-[linear-gradient(180deg,#CDEBFA_0%,#E9F6E4_55%,#F3E7D3_100%)] shadow-[0_8px_0_#8A6240,0_14px_24px_rgba(90,60,30,0.18)]"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStart.current = t ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchEnd={(e) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (start == null) return;
          const end = e.changedTouches[0];
          if (!end) return;
          const dx = end.clientX - start.x;
          const dy = end.clientY - start.y;
          if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
          if (dx > 0) goPrev();
          else goNext();
        }}
      >
        <div className="pointer-events-none absolute inset-0 z-[1] rounded-[1.6rem] shadow-[inset_0_0_0_10px_#A67C52,inset_0_0_0_12px_#8A6240,inset_0_10px_18px_12px_rgba(0,0,0,0.12)]" />

        <div
          ref={scrollerRef}
          className="relative max-h-[min(58vh,480px)] overflow-y-auto overscroll-y-contain px-2 pb-5 pt-6 [-webkit-overflow-scrolling:touch]"
        >
          <div className="relative space-y-1">
            {rows.map((row, ri) => (
              <div key={ri} className="relative">
                <div className="grid min-h-[148px] grid-cols-3 items-end gap-0.5 px-0.5 pb-1">
                  {row.every((s) => s.type === "empty") ? (
                    <p className="col-span-3 mb-8 text-center text-[12px] font-bold text-[#8A6240]/70">
                      {ri === rows.length - 1 && plants.length === 0 && !showAdd
                        ? tx("まだ花がないよ", "No flowers yet")
                        : ""}
                    </p>
                  ) : (
                    row.map((slot, ci) => {
                      if (slot.type === "empty") {
                        return <div key={`empty-${ri}-${ci}`} />;
                      }
                      if (slot.type === "add") {
                        return (
                          <motion.button
                            key="add-slot"
                            type="button"
                            layout
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            onClick={onAddClick}
                            className="relative mb-4 flex w-full flex-col items-center outline-none [&:active_.plus-face]:translate-y-[4px] [&:active_.plus-face]:shadow-none"
                            aria-label={tx("アイデアを追加", "Add an idea")}
                          >
                            <span
                              className={[
                                "plus-face inline-flex h-[68px] w-[68px] items-center justify-center rounded-full",
                                "border-[4px] border-[#FF9600] bg-white text-[#FF9600]",
                                "shadow-[0_4px_0_#D97706]",
                                "transition-[transform,box-shadow] duration-75 ease-out",
                              ].join(" ")}
                            >
                              <Plus className="h-8 w-8" strokeWidth={3} />
                            </span>
                            <p className="mt-2 text-center text-[11px] font-extrabold text-[#3C3C3C]">
                              {tx("追加", "Add")}
                            </p>
                          </motion.button>
                        );
                      }
                      return (
                        <motion.button
                          key={slot.plant.id}
                          type="button"
                          layout
                          initial={{ opacity: 0, y: 12, scale: 0.9 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          whileTap={{ scale: 0.94 }}
                          onClick={() => onPlantClick?.(slot.plant)}
                          className="relative flex w-full flex-col items-center outline-none"
                          aria-label={slot.plant.title}
                        >
                          {slot.plant.gold ? (
                            <div className="pointer-events-none absolute -top-1 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">
                              <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden>
                                <path
                                  d="M8 0 L9.5 6 L16 8 L9.5 10 L8 16 L6.5 10 L0 8 L6.5 6 Z"
                                  fill="#FEF08A"
                                  stroke="#F59E0B"
                                  strokeWidth="0.8"
                                />
                              </svg>
                              <svg width="10" height="10" viewBox="0 0 16 16" aria-hidden>
                                <path
                                  d="M8 0 L9.5 6 L16 8 L9.5 10 L8 16 L6.5 10 L0 8 L6.5 6 Z"
                                  fill="#FDE68A"
                                  stroke="#D97706"
                                  strokeWidth="0.8"
                                />
                              </svg>
                            </div>
                          ) : null}
                          <FlowerArt
                            kind={slot.plant.flowerKind}
                            gold={slot.plant.gold}
                            stage={4}
                            className="h-[132px] w-[112px] drop-shadow-md"
                          />
                          <p className="mb-1 mt-0.5 max-w-[96%] truncate rounded-full bg-white/85 px-2 py-0.5 text-center text-[11px] font-extrabold text-[#3C3C3C] shadow-sm">
                            {slot.plant.title}
                          </p>
                        </motion.button>
                      );
                    })
                  )}
                </div>
                <div className="relative mx-1">
                  <div className="h-2 rounded-t-md bg-[#C99A6B]" />
                  <div className="h-3 rounded-b-md bg-[repeating-linear-gradient(90deg,#A67C52_0px,#A67C52_22px,#9C7249_22px,#9C7249_24px)] shadow-[0_4px_0_#6E4A2A,0_8px_10px_rgba(0,0,0,0.18)]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-3 text-center text-[12px] font-semibold text-zinc-500">
        {tx(
          "左右で週を切替・上にスクロールで棚を伸ばす",
          "Swipe sideways for weeks · scroll up for more shelves",
        )}
      </p>
    </div>
  );
}
