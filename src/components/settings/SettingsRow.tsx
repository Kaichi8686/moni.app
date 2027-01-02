"use client";

import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";

export type SettingsItem = {
  icon: LucideIcon;
  label: string;
  description?: string;
  href?: string;
  color: string;
  type?: "toggle" | "link";
  onClick?: () => void;
  toggle?: React.ReactNode;
};

type Props = {
  item: SettingsItem;
  isLast: boolean;
};

export function SettingsRow({ item, isLast }: Props) {
  const inner = (
    <>
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-white"
        style={{ background: item.color }}
      >
        <item.icon className="h-[18px] w-[18px]" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold leading-snug text-zinc-900">{item.label}</p>
        {item.description ? (
          <p className="mt-0.5 text-xs leading-snug text-zinc-500">{item.description}</p>
        ) : null}
      </div>
      {item.type === "toggle" && item.toggle ? (
        item.toggle
      ) : (
        <ChevronRight className="h-5 w-5 shrink-0 text-zinc-400" aria-hidden />
      )}
    </>
  );

  const rowClass = `settings-card-row flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-zinc-50 active:bg-zinc-100 ${
    !isLast ? "border-b border-zinc-100" : ""
  }`;

  if (item.href) {
    return (
      <Link href={item.href} className={rowClass}>
        {inner}
      </Link>
    );
  }

  return (
    <button type="button" onClick={item.onClick} className={rowClass}>
      {inner}
    </button>
  );
}
