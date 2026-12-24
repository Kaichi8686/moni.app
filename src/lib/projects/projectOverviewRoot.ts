import { axisLineOf, loadBestAxisState } from "@/lib/axis-onboarding/storage";
import { isWhyConfirmed } from "@/lib/axis-onboarding/whyLock";
import { loadOwnProfileWhy } from "@/lib/profile/loadProfileWhy";

export type ConfirmedProjectRoot = {
  confirmed: boolean;
  text: string;
  confirmedAt: string | null;
  /** 根っこで答えた「誰の」。参考表示のみ。 */
  who: string;
};

const EMPTY: ConfirmedProjectRoot = {
  confirmed: false,
  text: "",
  confirmedAt: null,
  who: "",
};

/**
 * 確定済みの根っこ。編集や複製はしない。
 * 軸づくりの確定文を優先し、旧 Why フローの確定文を続ける。
 */
export function loadConfirmedProjectRoot(userId: string | null | undefined): ConfirmedProjectRoot {
  if (typeof window === "undefined" || !userId) return EMPTY;

  const axis = loadBestAxisState(userId);
  if (isWhyConfirmed(axis)) {
    const text = axisLineOf(axis).trim();
    if (text) {
      return {
        confirmed: true,
        text,
        confirmedAt: axis.why?.confirmedAt ?? null,
        who: axis.root?.who?.trim() || axis.why?.who?.trim() || "",
      };
    }
  }

  const legacy = loadOwnProfileWhy(userId);
  if (legacy.text.trim() && legacy.confirmedAt) {
    return {
      confirmed: true,
      text: legacy.text.trim(),
      confirmedAt: legacy.confirmedAt,
      who: "",
    };
  }

  return EMPTY;
}

export const ROOT_MASU_HREF = "/idea?spark=axis";
