import { axisLineOf, loadBestAxisState } from "@/lib/axis-onboarding/storage";
import { confirmedAxisText } from "@/lib/why/labels";
import { loadBestWhyState } from "@/lib/why/storage";

export type ProfileWhy = {
  text: string;
  confirmedAt: string | null;
};

const EMPTY: ProfileWhy = { text: "", confirmedAt: null };

/** 自分の WHY。軸づくりを優先し、旧 Why フローの確定文を続ける。サーバー列はまだ無い。 */
export function loadOwnProfileWhy(userId: string): ProfileWhy {
  if (typeof window === "undefined" || !userId) return EMPTY;

  const axis = loadBestAxisState(userId);
  const axisText = axisLineOf(axis).trim();
  if (axisText) {
    return { text: axisText, confirmedAt: axis.why?.confirmedAt ?? null };
  }

  const why = loadBestWhyState(userId);
  if (why.statement?.confirmedAt) {
    const text = confirmedAxisText(why).trim();
    if (text) return { text, confirmedAt: why.statement.confirmedAt };
  }

  return EMPTY;
}
