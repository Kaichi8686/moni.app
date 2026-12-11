"use client";

type Props = {
  className?: string;
  /** 互換用。文言は出さない */
  label?: string;
};

/**
 * RoadmapStepList と同じ骨格:
 * 左 w-11 の番号丸 + 右 rounded-2xl カード（px-4 py-3.5）
 */
function GhostStep({
  number,
  titleWidth,
  subWidth,
  blurPx,
  opacity,
}: {
  number: string;
  titleWidth: string;
  subWidth: string;
  blurPx: number;
  opacity: number;
}) {
  return (
    /* blur のはみ出し用に内側パディング。外側で clip しない */
    <div className="px-1 py-2">
      <div
        className="flex gap-3"
        style={{
          filter: `blur(${blurPx}px)`,
          WebkitFilter: `blur(${blurPx}px)`,
          opacity,
          transform: "translateZ(0)",
        }}
      >
        <div className="relative flex w-11 shrink-0 flex-col items-center pt-0.5">
          <span
            className="relative z-[1] flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold tabular-nums text-white shadow-sm"
            style={{ background: "#FF9600" }}
          >
            {number}
          </span>
        </div>
        <div className="min-w-0 flex-1 pb-1">
          <div
            className="rounded-2xl border bg-white px-4 py-3.5 shadow-sm"
            style={{ borderColor: "rgba(255, 150, 0, 0.55)" }}
          >
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1 space-y-2">
                <div
                  className="h-[15px] rounded-md"
                  style={{
                    width: titleWidth,
                    background: "linear-gradient(90deg, rgba(255,150,0,0.5), rgba(255,150,0,0.2))",
                  }}
                />
                <div
                  className="h-2.5 rounded-md"
                  style={{
                    width: subWidth,
                    background: "rgba(255, 150, 0, 0.22)",
                  }}
                />
              </div>
              {/* 実カードの chevron 位置を合わせる空枠 */}
              <span className="inline-flex h-7 w-7 shrink-0 rounded-full bg-orange-100/80" aria-hidden />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 到達状態のあいだを溶かす。
 * 実ステップと同配置・同サイズのオレンジ番号＋枠をぼかし、途中で切らない。
 */
export function RoadmapFogSegment({ className = "" }: Props) {
  return (
    <div
      className={`relative isolate py-1 ${className}`}
      aria-hidden="true"
      role="presentation"
    >
      {/* 実リストと同じ左レール位置（w-11 の中央） */}
      <div
        className="pointer-events-none absolute bottom-3 left-[1.375rem] top-3 w-px -translate-x-1/2"
        style={{
          background:
            "linear-gradient(180deg, rgba(255,150,0,0.35) 0%, rgba(255,150,0,0.12) 18%, rgba(161,161,170,0) 40%, rgba(161,161,170,0) 60%, rgba(255,150,0,0.12) 82%, rgba(255,150,0,0.3) 100%)",
        }}
      />

      {/*
        overflow で切らず、mask で上下を溶かす。
        ぼかし分は各 GhostStep の padding で確保。
      */}
      <div
        className="relative"
        style={{
          WebkitMaskImage:
            "linear-gradient(180deg, transparent 0%, #000 14%, #000 86%, transparent 100%)",
          maskImage:
            "linear-gradient(180deg, transparent 0%, #000 14%, #000 86%, transparent 100%)",
        }}
      >
        <div className="-my-1 space-y-0">
          <GhostStep number="3" titleWidth="72%" subWidth="48%" blurPx={3.5} opacity={0.78} />
          <GhostStep number="4" titleWidth="66%" subWidth="42%" blurPx={5.5} opacity={0.58} />
          <GhostStep number="5" titleWidth="58%" subWidth="36%" blurPx={8} opacity={0.38} />
        </div>

        {/* 霧のベール（中身は切らない・上に薄く被せるだけ） */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(250,250,250,0.15) 0%, rgba(250,250,250,0.45) 28%, rgba(250,250,250,0.62) 50%, rgba(250,250,250,0.45) 72%, rgba(250,250,250,0.15) 100%)",
          }}
        />
      </div>
    </div>
  );
}
