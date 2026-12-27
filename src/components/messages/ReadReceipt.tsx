"use client";

import { useI18n } from "@/lib/i18n/I18nProvider";

type Reader = { id: string; displayName: string; avatarUrl?: string | null };

type Props = {
  readers: Reader[];
  /** グループでは「既読 2」のように人数も出す */
  showCount?: boolean;
};

/** 自分のメッセージに対する既読表示（文字のみ） */
export function ReadReceipt({ readers, showCount = false }: Props) {
  const { tx } = useI18n();
  if (readers.length === 0) return null;

  return (
    <span>
      {tx("既読", "Read")}
      {showCount ? ` ${readers.length}` : ""}
    </span>
  );
}
