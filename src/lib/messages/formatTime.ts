import { differenceInCalendarDays, format, isSameYear } from "date-fns";
import { enUS, ja } from "date-fns/locale";

type Locale = "ja" | "en";

/** 一覧の右端に出す時刻。今日は時刻、昨日、1週間以内は曜日、それ以前は日付 */
export function formatInboxTime(iso: string, locale: Locale, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const days = differenceInCalendarDays(now, d);
  if (days <= 0) return format(d, "H:mm");
  if (days === 1) return locale === "en" ? "Yesterday" : "昨日";
  if (days < 7) return locale === "en" ? format(d, "EEE", { locale: enUS }) : format(d, "EEEE", { locale: ja });
  return format(d, isSameYear(d, now) ? "M/d" : "yyyy/M/d");
}

/** 会話中の日付区切り */
export function formatDayDivider(iso: string, locale: Locale, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const days = differenceInCalendarDays(now, d);
  if (days === 0) return locale === "en" ? "Today" : "今日";
  if (days === 1) return locale === "en" ? "Yesterday" : "昨日";
  const sameYear = isSameYear(d, now);
  return locale === "en"
    ? format(d, sameYear ? "EEE, MMM d" : "MMM d, yyyy", { locale: enUS })
    : format(d, sameYear ? "M月d日(E)" : "yyyy年M月d日(E)", { locale: ja });
}
