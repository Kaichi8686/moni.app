"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Check, Star } from "lucide-react";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { burstCelebration, prefersReducedMotion } from "@/lib/ui/confetti";

/** はじめの道のマスが1つできたとき。少し見せたら自動で進み、押せばすぐ進む */
export function StarterCelebration({
  title,
  answer,
  finale = false,
  onDone,
}: {
  title: string;
  /** いま決めたこと */
  answer: string;
  /** 最後のマス（★）。紙吹雪を増やして、少し長く見せる */
  finale?: boolean;
  onDone: () => void;
}) {
  const { tx } = useI18n();
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const timers = [window.setTimeout(() => done.current(), finale ? 2800 : 1900)];
    if (!prefersReducedMotion()) {
      burstCelebration({ zIndex: 425 });
      if (finale) timers.push(window.setTimeout(() => burstCelebration({ zIndex: 425 }), 500));
    }
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [finale]);

  return createPortal(
    <button
      type="button"
      onClick={onDone}
      className="fixed inset-0 z-[420] flex w-full flex-col items-center justify-center bg-[#FFFCF8] px-6 text-center"
    >
      <span className="relative grid h-[112px] w-[112px] place-items-center">
        <span className="starter-burst" aria-hidden />
        <span className="starter-pop grid h-[104px] w-[104px] place-items-center rounded-full bg-[#FF9600] text-white shadow-[0_8px_0_#D97706]">
          {finale ? (
            <Star className="h-14 w-14 fill-current" aria-hidden />
          ) : (
            <Check className="h-14 w-14" strokeWidth={3.6} aria-hidden />
          )}
        </span>
      </span>
      <span role="status" className="starter-rise mt-9 block max-w-full">
        <span className="block whitespace-pre-line text-[26px] font-black leading-snug text-[#202124]">{title}</span>
        <span className="mt-2 line-clamp-3 block break-words text-[15px] font-bold text-[#A85600]">「{answer}」</span>
      </span>
      <span className="absolute inset-x-0 bottom-[max(2rem,env(safe-area-inset-bottom))] text-[13px] font-semibold text-[#5F6368]">
        {tx("押すと進む", "Tap to continue")}
      </span>
    </button>,
    document.body,
  );
}
