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
  // 旧形式（〜ことで、〜になってほしい）は、なってほしい姿（impact）だけを出す
  const oldImpact = !axis.why?.text?.trim() ? (axis.why?.impact ?? "").trim() : "";
  const axisText = axisLineOf(axis) ? oldImpact || axisLineOf(axis).trim() : "";
  if (axisText) {
    return { text: axisText, confirmedAt: axis.why?.confirmedAt ?? null };
  }

  const why = loadBestWhyState(userId);
  if (why.statement?.confirmedAt) {
    const text = why.statement.impact?.trim() || confirmedAxisText(why).trim();
    if (text) return { text, confirmedAt: why.statement.confirmedAt };
  }

  return EMPTY;
}

function tokyoParts(iso: string): { year: string; month: string; day: string } | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  if (!year || !month || !day) return null;
  return { year, month, day };
}

function pad2(value: string): string {
  return value.padStart(2, "0");
}

/** プロフィールの根っこカード用。例: 2026.12.23 */
export function formatWhyWrittenDate(iso: string): string {
  const parts = tokyoParts(iso);
  if (!parts) return "";
  return `${parts.year}.${pad2(parts.month)}.${pad2(parts.day)}`;
}
