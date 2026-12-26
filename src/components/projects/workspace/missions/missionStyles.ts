/**
 * ミッションタブの見た目。
 * 読むところは静かに（線と文字だけ）、押して進めるところだけ DuoButton と同じ立体にする。
 * #FF9600 メイン / #D97706 下帯 / #C76F00 薄い面の上の文字 / #202124・#5f6368 文字 / #eceef0 区切り線
 */

/** 白い立体ボタン（主ボタンは DuoButton を使う） */
export const MISSION_BTN_WHITE =
  "inline-flex select-none items-center justify-center gap-1 whitespace-nowrap border-[1.5px] border-[#e3e5e8] bg-white font-extrabold text-[#C76F00] transition-[transform,box-shadow] duration-75 ease-out enabled:active:shadow-none disabled:cursor-not-allowed disabled:opacity-50";

/** 選択チップ（平ら） */
export const MISSION_CHIP =
  "inline-flex min-h-[34px] select-none items-center gap-1.5 rounded-[11px] px-[11px] text-[13px] transition active:scale-[0.98]";
export const MISSION_CHIP_OFF = "bg-[#f4f5f6] font-medium text-[#3c4043]";
export const MISSION_CHIP_ON = "bg-[#FFF3E0] font-bold text-[#9A5200] shadow-[inset_0_0_0_1.5px_#FF9600]";
