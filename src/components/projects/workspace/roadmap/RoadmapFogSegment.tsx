"use client";

type Props = {
  className?: string;
  /** 互換用。文言は出さない */
  label?: string;
};

function GhostStep({
  number,
  titleWidth,
  lineWidth,
  blur,
  opacity,
}: {
  number: string;
  titleWidth: string;
  lineWidth: string;
  blur: number;
  opacity: number;
}) {
  return (
    <div
      className="flex items-start gap-3"
      style={{
        filter: `blur(${blur}px)`,
        opacity,
      }}
    >
      {/* 左の番号丸 — 実ステップと同じオレンジ */}
      <span
        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums text-white shadow-sm"
        style={{ background: "#FF9600" }}
      >
        {number}
      </span>
      {/* 右のカード枠 — オレンジ縁＋中の文字ブロック */}
      <div
        className="min-w-0 flex-1 rounded-2xl border bg-white px-3.5 py-3"
        style={{
          borderColor: "rgba(255, 150, 0, 0.55)",
          boxShadow: "0 0 0 1px rgba(255, 150, 0, 0.08)",
        }}
      >
        <div
          className="h-3 rounded-full"
          style={{
            width: titleWidth,
            background: "linear-gradient(90deg, rgba(255,150,0,0.45), rgba(255,150,0,0.18))",
          }}
        />
        <div
          className="mt-2.5 h-2 rounded-full"
          style={{
            width: lineWidth,
            background: "rgba(255, 150, 0, 0.22)",
          }}
        />
      </div>
    </div>
  );
}

/**
 * 到達状態のあいだを「まだ決めない区間」として溶かす。
 * オレンジの番号丸＋枠カードをぼかして、下にステップがある気配を出す。
 */
export function RoadmapFogSegment({ className = "" }: Props) {
  return (
    <div
      className={`relative isolate h-[176px] overflow-hidden sm:h-[192px] ${className}`}
      aria-hidden="true"
      role="presentation"
    >
      {/* vertical path that dissolves through the middle */}
      <div className="absolute left-[1.15rem] top-0 bottom-0 w-px sm:left-5">
        <div
          className="h-full w-full"
          style={{
            background:
              "linear-gradient(180deg, rgba(255,150,0,0.35) 0%, rgba(255,150,0,0.12) 16%, rgba(161,161,170,0) 36%, rgba(161,161,170,0) 64%, rgba(255,150,0,0.1) 84%, rgba(255,150,0,0.28) 100%)",
          }}
        />
      </div>

      {/* orange-framed ghost steps */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-center gap-3.5 pl-2 pr-2 sm:pl-3 sm:pr-3">
        <GhostStep number="3" titleWidth="78%" lineWidth="52%" blur={2.8} opacity={0.72} />
        <GhostStep number="4" titleWidth="70%" lineWidth="44%" blur={4.2} opacity={0.52} />
        <GhostStep number="5" titleWidth="62%" lineWidth="38%" blur={6} opacity={0.34} />
      </div>

      {/* soft veil — keeps them unreadable but shape/color readable */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(250,250,250,0.2) 0%, rgba(250,250,250,0.55) 20%, rgba(250,250,250,0.78) 50%, rgba(250,250,250,0.55) 80%, rgba(250,250,250,0.22) 100%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-3 inset-y-5 rounded-[28px]"
        style={{
          background:
            "radial-gradient(85% 65% at 42% 50%, rgba(255,150,0,0.07), transparent 70%)",
          filter: "blur(14px)",
        }}
      />
    </div>
  );
}
