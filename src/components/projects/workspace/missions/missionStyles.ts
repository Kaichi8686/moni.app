/**
 * ミッションタブの見た目（概要タブと同じ平らなピル型・メッセージタブのオレンジ）。
 * #FF9600 メイン / #E07F00 薄い面の上の文字 / #FFF3E0 選んだ面 / #202124・#5f6368 文字 / #f1f3f4 区切り線
 */

const PRESS = "transition-[transform,filter] duration-100 ease-out active:scale-[0.98] active:brightness-[0.9]";

/** オレンジの主ボタン（ピル型） */
export const MISSION_BTN_PRIMARY = `inline-flex min-h-11 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#FF9600] px-4 text-[13px] font-bold text-white ${PRESS} disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100`;

/** 細い枠のボタン（ピル型） */
export const MISSION_BTN_OUTLINE = `inline-flex min-h-11 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#FFD49A] bg-white px-4 text-[13px] font-medium text-[#E07F00] ${PRESS} disabled:cursor-not-allowed disabled:opacity-50`;

/** 紫の枠ボタン（概要の「次の一歩を決める」と同じ） */
export const MISSION_BTN_AI = `inline-flex min-h-10 select-none items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[#8A3FFC] bg-white px-4 text-[13px] font-bold text-[#6F2BD9] ${PRESS} disabled:opacity-60`;

/** 選択チップ */
export const MISSION_CHIP =
  "inline-flex min-h-[34px] select-none items-center gap-1.5 rounded-full border px-3 text-[13px] transition active:scale-[0.98]";
export const MISSION_CHIP_OFF = "border-[#FFD49A] bg-white text-[#5f6368]";
export const MISSION_CHIP_ON = "border-[#FF9600] bg-[#FFF3E0] font-bold text-[#E07F00]";
