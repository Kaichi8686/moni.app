"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { Check, Coins, Lock, X } from "lucide-react";
import { ShopItemPreview3D } from "@/components/project-office/ShopItemPreview3D";
import {
  EXPANSION_STAGES,
  OFFICE_SHOP_CATALOG,
} from "@/lib/project-office/constants";
import { expansionLevelForPoints } from "@/lib/project-office/expansion";
import type {
  OfficeItemId,
  OfficeShopItem,
  ProjectOfficeState,
} from "@/lib/project-office/types";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  office: ProjectOfficeState;
  busy?: boolean;
  onBuy: (itemId: OfficeItemId) => void | Promise<void>;
  onClose: () => void;
};

type ItemState = "buy" | "owned" | "locked" | "short";

const PRESS = "transition active:scale-[0.98] active:brightness-[0.85]";

export function ProjectOfficeShop({ office, busy, onBuy, onClose }: Props) {
  const { tx } = useI18n();
  const level = expansionLevelForPoints(office.totalEarned);

  const stateOf = (item: OfficeShopItem): ItemState => {
    if (office.purchasedItems.includes(item.id)) return "owned";
    if (level < item.minLevel) return "locked";
    if (office.points < item.cost) return "short";
    return "buy";
  };

  const available = OFFICE_SHOP_CATALOG.filter((i) => level >= i.minLevel);
  const lockedItems = OFFICE_SHOP_CATALOG.filter((i) => level < i.minLevel);

  const [selectedId, setSelectedId] = useState<OfficeItemId>(() => {
    const first =
      available.find((i) => stateOf(i) === "buy") ??
      available.find((i) => stateOf(i) !== "owned") ??
      OFFICE_SHOP_CATALOG[0]!;
    return first.id;
  });
  const [pending, setPending] = useState<OfficeItemId | null>(null);

  const selected = useMemo(
    () =>
      OFFICE_SHOP_CATALOG.find((i) => i.id === selectedId) ??
      OFFICE_SHOP_CATALOG[0]!,
    [selectedId],
  );
  const selectedState = stateOf(selected);

  // 買ったあと、実際に持ち物に入っていれば「置きました」を少しのあいだ出す
  const justPlaced = pending && office.purchasedItems.includes(pending) ? pending : null;

  const unlockName = (item: OfficeShopItem) => {
    const stage = EXPANSION_STAGES.find((s) => s.level === item.minLevel);
    return stage ? tx(stage.nameJa, stage.nameEn) : `Lv.${item.minLevel}`;
  };

  const statusText = (item: OfficeShopItem) => {
    switch (stateOf(item)) {
      case "owned":
        return tx("オフィスに置いてあります", "In your office");
      case "locked":
        return tx(
          `${unlockName(item)}で解放`,
          `Unlocks at ${unlockName(item)}`,
        );
      case "short":
        return tx(
          `あと ${item.cost - office.points} pt`,
          `${item.cost - office.points} pt to go`,
        );
      default:
        return tx(item.descriptionJa, item.descriptionEn);
    }
  };

  async function buy() {
    if (selectedState !== "buy" || busy) return;
    const id = selected.id;
    setPending(id);
    await onBuy(id);
    window.setTimeout(() => setPending((cur) => (cur === id ? null : cur)), 1800);
  }

  function actionButton() {
    const base =
      "flex h-12 w-full items-center justify-center gap-1.5 rounded-full text-[15px] font-bold";
    if (justPlaced === selected.id) {
      return (
        <div className={`${base} bg-[#e9f5e1] text-[#3f7f2c]`}>
          <Check className="h-4 w-4" aria-hidden />
          {tx("置きました！", "Placed!")}
        </div>
      );
    }
    switch (selectedState) {
      case "owned":
        return (
          <div className={`${base} bg-[#f3ead9] text-zinc-500`}>
            <Check className="h-4 w-4" aria-hidden />
            {tx("オフィスに置いてあります", "Already in your office")}
          </div>
        );
      case "locked":
        return (
          <div className={`${base} bg-[#f3ead9] text-zinc-500`}>
            <Lock className="h-4 w-4" aria-hidden />
            {tx(
              `${unlockName(selected)}にすると置けます`,
              `Unlocks at ${unlockName(selected)}`,
            )}
          </div>
        );
      case "short":
        return (
          <div className={`${base} bg-[#f3ead9] text-zinc-500`}>
            {tx(
              `あと ${selected.cost - office.points} pt たりません`,
              `${selected.cost - office.points} pt short`,
            )}
          </div>
        );
      default:
        return (
          <button
            type="button"
            disabled={busy}
            onClick={() => void buy()}
            className={`${base} ${PRESS} bg-[#C24A22] text-white shadow-[0_6px_16px_rgba(194,74,34,0.28)] disabled:opacity-60`}
          >
            {busy
              ? tx("置いています…", "Placing…")
              : tx(
                  `${selected.cost} pt で買って置く`,
                  `Buy & place for ${selected.cost} pt`,
                )}
          </button>
        );
    }
  }

  function row(item: OfficeShopItem) {
    const state = stateOf(item);
    const isSelected = item.id === selected.id;
    return (
      <li key={item.id}>
        <button
          type="button"
          onClick={() => setSelectedId(item.id)}
          aria-pressed={isSelected}
          className={`flex w-full items-center gap-3 rounded-2xl px-2 text-left ${PRESS} ${
            isSelected ? "bg-[#fff0d4]" : ""
          }`}
        >
          <Image
            src={`/office-items/${item.id}.png`}
            alt=""
            width={52}
            height={52}
            className={`h-[52px] w-[52px] shrink-0 object-contain ${state === "locked" ? "opacity-40 grayscale" : ""}`}
          />
          <div
            className={`flex min-w-0 flex-1 items-center gap-3 border-b py-3 ${
              isSelected ? "border-transparent" : "border-[#f1e6d3]"
            }`}
          >
            <div className="min-w-0 flex-1">
              <p
                className={`text-[15px] font-semibold ${state === "locked" ? "text-zinc-400" : "text-zinc-900"}`}
              >
                {tx(item.nameJa, item.nameEn)}
              </p>
              <p className="mt-0.5 truncate text-[12px] text-zinc-400">
                {statusText(item)}
              </p>
            </div>
            <span className="shrink-0 text-[14px] font-bold tabular-nums">
              {state === "owned" ? (
                <Check
                  className="h-5 w-5 text-[#5a9a45]"
                  aria-label={tx("購入済み", "Owned")}
                />
              ) : state === "locked" ? (
                <Lock
                  className="h-4 w-4 text-zinc-300"
                  aria-label={tx("未解放", "Locked")}
                />
              ) : (
                <span
                  className={
                    state === "short" ? "text-zinc-400" : "text-[#C24A22]"
                  }
                >
                  {item.cost} pt
                </span>
              )}
            </span>
          </div>
        </button>
      </li>
    );
  }

  return (
    <div
      className="absolute inset-x-0 bottom-0 z-40 flex max-h-[74%] flex-col rounded-t-[28px] bg-[#fffaf0] shadow-[0_-16px_48px_rgba(60,40,20,0.18)]"
      role="dialog"
      aria-label={tx("ショップ", "Shop")}
    >
      <div
        className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-[#eadcc4]"
        aria-hidden
      />

      <header className="mx-auto flex w-full max-w-3xl shrink-0 items-center gap-3 px-5 pb-1 pt-3">
        <h2 className="text-[18px] font-bold text-zinc-900">
          {tx("ショップ", "Shop")}
        </h2>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#fff0d4] px-2.5 py-1 text-[13px] font-bold tabular-nums text-[#C24A22]">
          <Coins className="h-3.5 w-3.5" aria-hidden />
          {office.points} pt
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={tx("閉じる", "Close")}
          className={`ml-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#f3ead9] text-zinc-600 ${PRESS}`}
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </header>

      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:gap-8">
        {/* 選んだ家具の3D */}
        <section className="flex shrink-0 items-center gap-4 py-2 sm:w-64 sm:flex-col sm:items-stretch sm:gap-2">
          <ShopItemPreview3D
            itemId={selected.id}
            className="h-32 w-32 shrink-0 sm:h-56 sm:w-full"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[18px] font-bold leading-tight text-zinc-900">
              {tx(selected.nameJa, selected.nameEn)}
            </p>
            <p className="mt-1 text-[13px] leading-snug text-zinc-500">
              {tx(selected.descriptionJa, selected.descriptionEn)}
            </p>
            <div className="mt-3">{actionButton()}</div>
          </div>
        </section>

        {/* 一覧 */}
        <div className="-mx-2 min-h-0 flex-1 overflow-y-auto pb-2 sm:mx-0 sm:pt-2">
          <ul>{available.map(row)}</ul>
          {lockedItems.length > 0 ? (
            <>
              <p className="px-2 pb-1 pt-5 text-[12px] font-semibold text-zinc-400">
                {tx("オフィスを広げると解放", "Unlock by growing your office")}
              </p>
              <ul>{lockedItems.map(row)}</ul>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
