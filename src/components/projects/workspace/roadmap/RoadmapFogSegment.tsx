"use client";

type Props = {
  className?: string;
  /** 互換用。文言は出さない */
  label?: string;
};

function GhostStep({
  width = "100%",
  blur = 5,
  opacity = 0.45,
  numberTone = "zinc",
}: {
  width?: string;
  blur?: number;
  opacity?: number;
  numberTone?: "zinc" | "orange";
}) {
  return (
    <div
      className="flex items-start gap-3"
      style={{
        width,
        filter: `blur(${blur}px)`,
        opacity,
      }}
    >
      <span
        className={`mt-0.5 h-7 w-7 shrink-0 rounded-full ${
          numberTone === "orange" ? "bg-orange-300/50" : "bg-zinc-300/70"
        }`}
      />
      <div className="min-w-0 flex-1 space-y-2 pt-0.5">
        <div className="h-8 w-full rounded-xl border border-zinc-200/50 bg-zinc-100/70" />
        <div className="h-2 w-[68%] rounded-full bg-zinc-200/80" />
        <div className="h-2 w-[42%] rounded-full bg-zinc-200/55" />
      </div>
    </div>
  );
}

/**
 * 到達状態のあいだを「まだ決めない区間」として溶かす。
 * 下にステップの気配が見えるが、はっきりは読めない。
 */
export function RoadmapFogSegment({ className = "" }: Props) {
  return (
    <div
      className={`relative isolate h-[168px] overflow-hidden sm:h-[184px] ${className}`}
      aria-hidden="true"
      role="presentation"
    >
      {/* vertical path that dissolves through the middle */}
      <div className="absolute left-[1.15rem] top-0 bottom-0 w-px sm:left-5">
        <div
          className="h-full w-full"
          style={{
            background:
              "linear-gradient(180deg, rgba(161,161,170,0.5) 0%, rgba(161,161,170,0.18) 14%, rgba(161,161,170,0) 34%, rgba(161,161,170,0) 66%, rgba(161,161,170,0.16) 86%, rgba(161,161,170,0.45) 100%)",
          }}
        />
      </div>

      {/* stacked ghost steps under / inside the veil */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-center gap-3.5 pl-10 pr-3 sm:pl-12">
        <GhostStep width="96%" blur={3.5} opacity={0.42} numberTone="orange" />
        <GhostStep width="88%" blur={5.5} opacity={0.32} />
        <GhostStep width="78%" blur={7.5} opacity={0.22} />
      </div>

      {/* soft veil over the ghosts — stronger in the middle */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(250,250,250,0.15) 0%, rgba(250,250,250,0.72) 22%, rgba(250,250,250,0.92) 50%, rgba(250,250,250,0.72) 78%, rgba(250,250,250,0.18) 100%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-4 inset-y-6 rounded-[32px]"
        style={{
          background:
            "radial-gradient(90% 70% at 45% 50%, rgba(255,150,0,0.05), transparent 72%)",
          filter: "blur(16px)",
        }}
      />
    </div>
  );
}
