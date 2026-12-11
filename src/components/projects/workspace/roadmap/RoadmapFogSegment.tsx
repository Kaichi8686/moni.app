"use client";

type Props = {
  className?: string;
  /** 互換用。文言は出さない */
  label?: string;
};

/**
 * 到達状態のあいだを「まだ決めない区間」として溶かす。
 * ラベルなし。薄い縦線が途中で消え、ゴーストの気配だけ残す。
 */
export function RoadmapFogSegment({ className = "" }: Props) {
  return (
    <div
      className={`relative isolate h-[96px] overflow-hidden ${className}`}
      aria-hidden="true"
      role="presentation"
    >
      {/* vertical path that dissolves in the middle */}
      <div className="absolute left-[1.15rem] top-0 bottom-0 w-px sm:left-5">
        <div
          className="h-full w-full"
          style={{
            background:
              "linear-gradient(180deg, rgba(161,161,170,0.55) 0%, rgba(161,161,170,0.2) 18%, rgba(161,161,170,0) 42%, rgba(161,161,170,0) 58%, rgba(161,161,170,0.2) 82%, rgba(161,161,170,0.5) 100%)",
          }}
        />
      </div>

      {/* soft veil — no copy, just atmosphere */}
      <div
        className="pointer-events-none absolute inset-y-2 left-0 right-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(250,250,250,0) 0%, rgba(250,250,250,0.55) 28%, rgba(250,250,250,0.85) 50%, rgba(250,250,250,0.55) 72%, rgba(250,250,250,0) 100%)",
        }}
      />

      {/* ghost silhouettes of a future step — unreadable on purpose */}
      <div className="pointer-events-none absolute inset-0 flex items-center pl-10 pr-3 sm:pl-12">
        <div className="relative w-full max-w-[280px]">
          <div
            className="absolute -inset-x-2 -inset-y-3 rounded-2xl"
            style={{
              background:
                "radial-gradient(80% 90% at 40% 50%, rgba(255,150,0,0.06), transparent 70%)",
              filter: "blur(12px)",
            }}
          />
          <div
            className="h-9 w-full rounded-xl border border-zinc-200/40 bg-zinc-100/50"
            style={{ filter: "blur(5px)", opacity: 0.55, transform: "scaleY(0.92)" }}
          />
          <div
            className="mt-2 h-2.5 w-[72%] rounded-full bg-zinc-200/70"
            style={{ filter: "blur(3.5px)", opacity: 0.5 }}
          />
          <div
            className="mt-1.5 h-2 w-[48%] rounded-full bg-zinc-200/50"
            style={{ filter: "blur(4px)", opacity: 0.35 }}
          />
        </div>
      </div>
    </div>
  );
}
