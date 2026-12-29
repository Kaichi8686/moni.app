/**
 * プロフィールタブの見た目。探すタブ・ミッションと同じ「2pxの枠＋ぼかしなしの下の厚み」でそろえる。
 * リンクにも使うので、押したときの沈み込みは enabled: を付けずに書く（enabled: はリンクに効かない）。
 */
const FOCUS =
  "outline-none focus-visible:outline-solid focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#FFD84D]";

const BTN = `inline-flex min-h-[48px] touch-manipulation select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl text-[15px] font-extrabold leading-none transition-[transform,box-shadow] duration-75 ease-out active:translate-y-[4px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;

/** オレンジの主ボタン */
export const PROFILE_BTN_PRIMARY = `${BTN} bg-[#FF9600] px-5 text-white shadow-[0_4px_0_#D97706]`;

/** 白いボタン */
export const PROFILE_BTN_WHITE = `${BTN} border-2 border-[#e3e5e8] bg-white px-4 text-[#C76F00] shadow-[0_4px_0_#e3e5e8]`;

/** まだ書いていない項目を足すボタン */
export const PROFILE_BTN_ADD = `inline-flex min-h-[44px] touch-manipulation select-none items-center gap-1 rounded-[13px] border-2 border-[#e3e5e8] bg-white px-3.5 text-[14px] font-extrabold text-[#C76F00] shadow-[0_3px_0_#e3e5e8] transition-[transform,box-shadow] duration-75 active:translate-y-[3px] active:shadow-none ${FOCUS}`;

/** 文字だけのリンク */
export const PROFILE_TEXT_LINK = `inline-flex min-h-[44px] max-w-full items-center gap-1 rounded-lg text-[14px] font-extrabold text-[#C76F00] active:opacity-60 ${FOCUS}`;

export const PROFILE_CARD = "rounded-[20px] border-2 border-[#e3e5e8] bg-white p-5";
export const PROFILE_CARD_TITLE = "text-[17px] font-extrabold text-[#202124]";
