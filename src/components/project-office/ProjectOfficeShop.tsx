"use client";

import { OFFICE_SHOP_CATALOG } from "@/lib/project-office/constants";
import { expansionLevelForPoints } from "@/lib/project-office/expansion";
import type { OfficeItemId, ProjectOfficeState } from "@/lib/project-office/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  office: ProjectOfficeState;
  busy?: boolean;
  onBuy: (itemId: OfficeItemId) => void;
  onClose: () => void;
};

export function ProjectOfficeShop({ office, busy, onBuy, onClose }: Props) {
  const { tx } = useI18n();
  const level = expansionLevelForPoints(office.totalEarned);

  return (
    <div className="absolute inset-x-0 bottom-0 z-40 max-h-[55%] overflow-hidden rounded-t-3xl border border-amber-100 bg-[#fff9ef]/95 shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-amber-100 px-4 py-3">
        <div>
          <p className="text-sm font-bold text-zinc-900">{tx("オフィスショップ", "Office shop")}</p>
          <p className="text-[11px] text-zinc-500">
            {tx(`残高 ${office.points} pt`, `${office.points} pt balance`)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-700"
        >
          {tx("閉じる", "Close")}
        </button>
      </div>
      <div className="grid max-h-[42vh] grid-cols-2 gap-2 overflow-y-auto p-3 sm:grid-cols-3">
        {OFFICE_SHOP_CATALOG.map((item) => {
          const owned = office.purchasedItems.includes(item.id);
          const locked = level < item.minLevel;
          const cantAfford = office.points < item.cost;
          const disabled = busy || owned || locked || cantAfford;
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onBuy(item.id)}
              className="flex flex-col items-start rounded-2xl border border-amber-100 bg-white p-3 text-left shadow-sm transition enabled:hover:border-orange-200 enabled:hover:bg-orange-50 disabled:opacity-50"
            >
              <span className="text-2xl" aria-hidden>
                {item.emoji}
              </span>
              <span className="mt-1 text-sm font-bold text-zinc-900">
                {tx(item.nameJa, item.nameEn)}
              </span>
              <span className="mt-0.5 line-clamp-2 text-[11px] text-zinc-500">
                {tx(item.descriptionJa, item.descriptionEn)}
              </span>
              <span className="mt-2 text-xs font-semibold text-orange-600">
                {owned
                  ? tx("購入済み", "Owned")
                  : locked
                    ? tx(`Lv.${item.minLevel} 必要`, `Needs Lv.${item.minLevel}`)
                    : `${item.cost} pt`}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
