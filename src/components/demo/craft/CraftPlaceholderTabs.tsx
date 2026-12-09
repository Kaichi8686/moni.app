"use client";

type Props = {
  kind: "town" | "rank";
};

export function CraftPlaceholderTabs({ kind }: Props) {
  if (kind === "town") {
    return (
      <div className="mx-auto flex min-h-[50vh] w-full max-w-lg flex-col items-center justify-center px-6 pb-28 pt-10 text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-400">Town</p>
        <h2 className="mt-2 text-xl font-bold text-zinc-900">街（仮）</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          今回のデモでは街の描画は作りません。ロードマップの体験確認用の置きスペースです。
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[50vh] w-full max-w-lg flex-col items-center justify-center px-6 pb-28 pt-10 text-center">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-400">Rank</p>
      <h2 className="mt-2 text-xl font-bold text-zinc-900">順位（仮）</h2>
      <p className="mt-2 text-sm leading-relaxed text-zinc-600">
        ランキング実装はスコープ外です。ナビの見た目確認用です。
      </p>
    </div>
  );
}
