"use client";

import { useId } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { FlowerKind } from "@/lib/idea-garden/types";

type FlowerProps = {
  kind: FlowerKind;
  size?: number;
  gold?: boolean;
  className?: string;
  /** 成長段階 0=種跡 1=芽 2=茎+葉 3=つぼみ 4=満開 */
  stage?: 0 | 1 | 2 | 3 | 4;
};

const PALETTE: Record<
  FlowerKind,
  { petal: string; petalDark: string; center: string; leaf: string }
> = {
  rose: { petal: "#FB7185", petalDark: "#E11D48", center: "#FEF3C7", leaf: "#22C55E" },
  sunflower: { petal: "#FBBF24", petalDark: "#D97706", center: "#78350F", leaf: "#16A34A" },
  tulip: { petal: "#F43F5E", petalDark: "#BE123C", center: "#FDE68A", leaf: "#22C55E" },
  lavender: { petal: "#A78BFA", petalDark: "#7C3AED", center: "#F5F3FF", leaf: "#4ADE80" },
  daisy: { petal: "#F8FAFC", petalDark: "#CBD5E1", center: "#FACC15", leaf: "#22C55E" },
  lily: { petal: "#FCE7F3", petalDark: "#F9A8D4", center: "#FDE047", leaf: "#16A34A" },
};

function goldify(c: string, gold?: boolean): string {
  if (!gold) return c;
  if (c === "#78350F") return "#92400E";
  if (c === "#F8FAFC" || c === "#F5F3FF" || c === "#FEF3C7" || c === "#FCE7F3") return "#FEF3C7";
  return "#FBBF24";
}

const STEM_H = [0, 28, 62, 78, 84] as const;

const softSpring = { type: "spring" as const, stiffness: 48, damping: 14, mass: 0.9 };
const softAppear = { type: "spring" as const, stiffness: 70, damping: 16, mass: 0.7 };

/** ミニ花（種袋ラベル用） */
export function MiniFlowerArt({
  kind,
  size = 64,
  gold,
}: {
  kind: FlowerKind;
  size?: number;
  gold?: boolean;
}) {
  const p = PALETTE[kind];
  const petal = goldify(p.petal, gold);
  const petalDark = goldify(p.petalDark, gold);
  const center = goldify(p.center, gold);
  const leaf = gold ? "#CA8A04" : p.leaf;

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <line x1="32" y1="36" x2="32" y2="58" stroke={leaf} strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="22" cy="48" rx="10" ry="5" fill={leaf} transform="rotate(-25 22 48)" />
      <ellipse cx="42" cy="50" rx="10" ry="5" fill={leaf} transform="rotate(25 42 50)" />
      {kind === "sunflower" ? (
        <>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <ellipse
              key={deg}
              cx="32"
              cy="22"
              rx="7"
              ry="14"
              fill={petal}
              stroke={petalDark}
              strokeWidth="1.5"
              transform={`rotate(${deg} 32 28)`}
            />
          ))}
          <circle cx="32" cy="28" r="10" fill={center} stroke={petalDark} strokeWidth="2" />
        </>
      ) : kind === "tulip" ? (
        <>
          <path d="M20 36 C20 18 32 12 32 12 C32 12 44 18 44 36 Z" fill={petal} stroke={petalDark} strokeWidth="2" />
          <path d="M26 36 C26 24 32 18 32 18" fill="none" stroke={petalDark} strokeWidth="2" opacity="0.45" />
        </>
      ) : kind === "lavender" ? (
        <>
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <circle cx={32 - 6} cy={30 - i * 5} r="5" fill={petal} stroke={petalDark} strokeWidth="1.2" />
              <circle cx={32 + 6} cy={30 - i * 5} r="5" fill={petal} stroke={petalDark} strokeWidth="1.2" />
            </g>
          ))}
          <circle cx="32" cy="8" r="5" fill={petal} stroke={petalDark} strokeWidth="1.2" />
        </>
      ) : (
        <>
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <ellipse
              key={deg}
              cx="32"
              cy="20"
              rx="8"
              ry="12"
              fill={petal}
              stroke={petalDark}
              strokeWidth="1.6"
              transform={`rotate(${deg} 32 28)`}
            />
          ))}
          <circle cx="32" cy="28" r="7" fill={center} stroke={petalDark} strokeWidth="1.8" />
        </>
      )}
      {gold ? (
        <>
          <circle cx="14" cy="14" r="2.2" fill="#FEF08A" />
          <circle cx="50" cy="18" r="1.8" fill="#FEF08A" />
          <circle cx="18" cy="40" r="1.6" fill="#FDE68A" />
        </>
      ) : null}
    </svg>
  );
}

type HeadProps = {
  kind: FlowerKind;
  petal: string;
  petalDark: string;
  center: string;
  gold?: boolean;
  uid: string;
};

/** 花びら1枚（先細りの涙型）。根元が原点、先端が -len */
function petalPath(len: number, w: number, tip = 0.35): string {
  return `M0 0 C${-w} ${-len * 0.3} ${-w * tip * 1.6} ${-len * 0.92} 0 ${-len} C${w * tip * 1.6} ${-len * 0.92} ${w} ${-len * 0.3} 0 0 Z`;
}

function ring(n: number, offset = 0): number[] {
  return Array.from({ length: n }, (_, i) => offset + (360 / n) * i);
}

function BloomHead({ kind, petal, petalDark, center, uid }: HeadProps) {
  const g = `${uid}-petal`;
  const c = `${uid}-center`;
  const defs = (
    <defs>
      <linearGradient id={g} x1="0" y1="1" x2="0" y2="0">
        <stop offset="0%" stopColor={petalDark} />
        <stop offset="55%" stopColor={petal} />
        <stop offset="100%" stopColor={petal} />
      </linearGradient>
      <radialGradient id={c} cx="40%" cy="35%" r="70%">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
        <stop offset="35%" stopColor={center} />
        <stop offset="100%" stopColor={center} />
      </radialGradient>
    </defs>
  );

  if (kind === "sunflower") {
    return (
      <g transform="translate(0 -22)">
        {defs}
        {ring(14, 12).map((deg) => (
          <path key={`b${deg}`} d={petalPath(34, 8)} fill={petalDark} transform={`rotate(${deg})`} />
        ))}
        {ring(14).map((deg) => (
          <path
            key={deg}
            d={petalPath(32, 8)}
            fill={`url(#${g})`}
            stroke={petalDark}
            strokeWidth="1.2"
            transform={`rotate(${deg})`}
          />
        ))}
        <circle r="15" fill={center} stroke={petalDark} strokeWidth="2" />
        {Array.from({ length: 22 }, (_, i) => {
          const a = i * 2.39996;
          const r = 2.6 * Math.sqrt(i + 0.5);
          return <circle key={i} cx={Math.cos(a) * r} cy={Math.sin(a) * r} r="1.3" fill="#3F1D06" opacity="0.7" />;
        })}
        <ellipse cx="-5" cy="-6" rx="5" ry="3" fill="#FFFFFF" opacity="0.18" />
      </g>
    );
  }

  if (kind === "tulip") {
    return (
      <g transform="translate(0 4)">
        {defs}
        <path d="M-20 -6 C-26 -30 -16 -46 -6 -50 C-6 -34 -8 -18 -4 0 Z" fill={petalDark} />
        <path d="M20 -6 C26 -30 16 -46 6 -50 C6 -34 8 -18 4 0 Z" fill={petalDark} />
        <path
          d="M-21 -8 C-24 -30 -14 -44 -4 -48 C-2 -36 0 -40 4 -48 C14 -44 24 -30 21 -8 C16 4 -16 4 -21 -8 Z"
          fill={`url(#${g})`}
          stroke={petalDark}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M-8 -6 C-12 -22 -6 -38 0 -44 C6 -38 12 -22 8 -6 C4 0 -4 0 -8 -6 Z"
          fill={petal}
          stroke={petalDark}
          strokeWidth="1.6"
          opacity="0.95"
        />
        <path d="M-14 -14 C-16 -26 -12 -34 -8 -38" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.35" />
      </g>
    );
  }

  if (kind === "lavender") {
    const florets = Array.from({ length: 11 }, (_, i) => i);
    return (
      <g>
        {defs}
        <line x1="0" y1="0" x2="0" y2="-64" stroke="#4D7C0F" strokeWidth="2.4" strokeLinecap="round" />
        {florets.map((i) => {
          const y = -6 - i * 5.6;
          const spread = 9 - i * 0.55;
          const r = 5.6 - i * 0.28;
          return (
            <g key={i}>
              <ellipse cx={-spread * 0.55} cy={y} rx={r * 0.8} ry={r} fill={`url(#${g})`} stroke={petalDark} strokeWidth="0.9" transform={`rotate(-20 ${-spread * 0.55} ${y})`} />
              <ellipse cx={spread * 0.55} cy={y - 2.4} rx={r * 0.8} ry={r} fill={`url(#${g})`} stroke={petalDark} strokeWidth="0.9" transform={`rotate(20 ${spread * 0.55} ${y - 2.4})`} />
            </g>
          );
        })}
        <ellipse cx="0" cy="-68" rx="3.4" ry="4.6" fill={petal} stroke={petalDark} strokeWidth="0.9" />
      </g>
    );
  }

  if (kind === "rose") {
    return (
      <g transform="translate(0 -20)">
        {defs}
        {ring(5, 18).map((deg) => (
          <ellipse key={deg} cx="0" cy="-12" rx="13" ry="14" fill={petalDark} transform={`rotate(${deg})`} />
        ))}
        {ring(5).map((deg) => (
          <ellipse key={`m${deg}`} cx="0" cy="-10" rx="12" ry="12" fill={`url(#${g})`} stroke={petalDark} strokeWidth="1.4" transform={`rotate(${deg})`} />
        ))}
        <circle r="13" fill={petal} stroke={petalDark} strokeWidth="1.6" />
        <path
          d="M-1 -1 C4 -3 5 3 0 4 C-6 5 -7 -4 -2 -7 C5 -10 10 -2 7 4 C4 10 -8 10 -10 2"
          fill="none"
          stroke={petalDark}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <ellipse cx="-5" cy="-7" rx="4" ry="2.4" fill="#FFFFFF" opacity="0.3" />
      </g>
    );
  }

  if (kind === "lily") {
    return (
      <g transform="translate(0 -22)">
        {defs}
        {ring(3, 60).map((deg) => (
          <path key={`b${deg}`} d={petalPath(34, 11, 0.2)} fill={`url(#${g})`} stroke={petalDark} strokeWidth="1.4" transform={`rotate(${deg})`} />
        ))}
        {ring(3).map((deg) => (
          <g key={deg} transform={`rotate(${deg})`}>
            <path d={petalPath(36, 12, 0.2)} fill={`url(#${g})`} stroke={petalDark} strokeWidth="1.6" />
            <path d="M0 -4 L0 -28" stroke={petalDark} strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
            {[10, 15, 20].map((y) => (
              <circle key={y} cx={y % 2 ? 2.5 : -2.5} cy={-y} r="0.9" fill="#BE185D" opacity="0.6" />
            ))}
          </g>
        ))}
        {ring(6, 30).map((deg) => (
          <g key={`s${deg}`} transform={`rotate(${deg})`}>
            <line x1="0" y1="0" x2="0" y2="-15" stroke="#84CC16" strokeWidth="1.1" />
            <ellipse cx="0" cy="-16" rx="1.6" ry="2.6" fill="#B45309" />
          </g>
        ))}
        <circle r="3.6" fill={`url(#${c})`} />
      </g>
    );
  }

  // daisy
  return (
    <g transform="translate(0 -20)">
      {defs}
      {ring(16, 11).map((deg) => (
        <path key={`b${deg}`} d={petalPath(28, 5.5, 0.6)} fill={petalDark} transform={`rotate(${deg})`} />
      ))}
      {ring(16).map((deg) => (
        <path key={deg} d={petalPath(27, 5.5, 0.6)} fill={petal} stroke={petalDark} strokeWidth="1" transform={`rotate(${deg})`} />
      ))}
      <circle r="10" fill={`url(#${c})`} stroke="#CA8A04" strokeWidth="1.6" />
      {ring(8).map((deg) => (
        <circle key={`d${deg}`} cx="0" cy="-5" r="0.9" fill="#A16207" opacity="0.55" transform={`rotate(${deg})`} />
      ))}
    </g>
  );
}

/** 鉢付きの成長アニメ用フラワー（ゆるっと伸びる） */
export function GrowingPlantArt({ kind, stage = 4, gold, className = "" }: FlowerProps) {
  const p = PALETTE[kind];
  const petal = goldify(p.petal, gold);
  const petalDark = goldify(p.petalDark, gold);
  const center = goldify(p.center, gold);
  const leaf = gold ? "#CA8A04" : p.leaf;
  const stemH = STEM_H[stage] ?? 84;
  const growing = stage > 0 && stage < 4;
  const uid = `fl${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const potFill = gold ? "#F59E0B" : "#E2553F";
  const potDark = gold ? "#B45309" : "#9A2E1F";
  const potRim = gold ? "#FBBF24" : "#F07A5F";

  return (
    <motion.svg
      viewBox="0 0 200 260"
      className={className}
      aria-hidden
      style={{ originX: "100px", originY: "232px", transformBox: "fill-box", transformOrigin: "50% 90%" }}
      animate={
        growing
          ? { rotate: [0, -1.4, 1.1, -0.7, 0.4, 0] }
          : { rotate: 0 }
      }
      transition={
        growing
          ? { duration: 2.8, ease: "easeInOut", repeat: Infinity, repeatType: "mirror" }
          : { duration: 0.6 }
      }
    >
      <defs>
        <linearGradient id={`${uid}-pot`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={potDark} />
          <stop offset="28%" stopColor={potFill} />
          <stop offset="70%" stopColor={potFill} />
          <stop offset="100%" stopColor={potDark} />
        </linearGradient>
        <radialGradient id={`${uid}-soil`} cx="50%" cy="30%" r="70%">
          <stop offset="0%" stopColor={gold ? "#A16207" : "#6B4A2F"} />
          <stop offset="100%" stopColor={gold ? "#713F12" : "#3F2A1A"} />
        </radialGradient>
        <linearGradient id={`${uid}-leaf`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={leaf} />
          <stop offset="100%" stopColor={gold ? "#A16207" : "#15803D"} />
        </linearGradient>
      </defs>
      {/* pot */}
      <ellipse cx="100" cy="234" rx="50" ry="8" fill="#000" opacity="0.16" />
      <path
        d="M60 184 L71 228 C73 236 127 236 129 228 L140 184 Z"
        fill={`url(#${uid}-pot)`}
        stroke={potDark}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M68 196 L76 226" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.18" />
      <rect x="52" y="168" width="96" height="22" rx="7" fill={potRim} stroke={potDark} strokeWidth="3" />
      <rect x="58" y="172" width="84" height="4" rx="2" fill="#FFFFFF" opacity="0.25" />
      <ellipse cx="100" cy="176" rx="40" ry="7" fill={`url(#${uid}-soil)`} />
      <circle cx="86" cy="176" r="1.4" fill="#000" opacity="0.2" />
      <circle cx="112" cy="175" r="1.2" fill="#000" opacity="0.2" />

      {/* stem — ゆるく伸びる */}
      <motion.line
        x1="100"
        y1={178}
        x2="100"
        initial={false}
        animate={{ y2: 178 - stemH, opacity: stage >= 1 ? 1 : 0 }}
        transition={softSpring}
        stroke={leaf}
        strokeWidth="5"
        strokeLinecap="round"
      />

      {/* leaves — その場でうっすら出現（スライドなし） */}
      <AnimatePresence>
        {stage >= 2 ? (
          <motion.g key="leaves" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.g
              initial={{ opacity: 0, scale: 0.94, y: -(stemH * 0.45) }}
              animate={{ opacity: 1, scale: 1, y: -(stemH * 0.45) }}
              transition={{ opacity: { duration: 0.55, ease: "easeOut" }, scale: softAppear, y: softSpring }}
              style={{ originX: "78px", originY: "178px" }}
            >
              <g transform="rotate(-28 80 178)">
                <path d="M100 178 C92 168 70 168 60 178 C70 188 92 188 100 178 Z" fill={`url(#${uid}-leaf)`} />
                <path d="M98 178 L66 178" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.35" strokeLinecap="round" />
              </g>
            </motion.g>
            <motion.g
              initial={{ opacity: 0, scale: 0.94, y: -(stemH * 0.6) }}
              animate={{ opacity: 1, scale: 1, y: -(stemH * 0.6) }}
              transition={{
                opacity: { duration: 0.55, ease: "easeOut", delay: 0.06 },
                scale: { ...softAppear, delay: 0.06 },
                y: softSpring,
              }}
              style={{ originX: "122px", originY: "178px" }}
            >
              <g transform="rotate(28 120 178)">
                <path d="M100 178 C108 168 130 168 140 178 C130 188 108 188 100 178 Z" fill={`url(#${uid}-leaf)`} />
                <path d="M102 178 L134 178" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.35" strokeLinecap="round" />
              </g>
            </motion.g>
          </motion.g>
        ) : null}
      </AnimatePresence>

      {/* bud → bloom — その場でうっすら */}
      <AnimatePresence mode="wait">
        {stage === 3 ? (
          <motion.g
            key="bud"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 0.5, ease: "easeOut" }, scale: softAppear }}
            style={{ originX: "100px", originY: `${178 - stemH - 6}px` }}
          >
            <ellipse
              cx="100"
              cy={178 - stemH - 6}
              rx="14"
              ry="18"
              fill={petal}
              stroke={petalDark}
              strokeWidth="3"
            />
          </motion.g>
        ) : null}
        {stage >= 4 ? (
          <g key="bloom" transform={`translate(100 ${178 - stemH})`}>
            <motion.g
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1.22 }}
              transition={{ opacity: { duration: 0.55, ease: "easeOut" }, scale: softAppear }}
            >
              <BloomHead
                kind={kind}
                petal={petal}
                petalDark={petalDark}
                center={center}
                gold={gold}
                uid={uid}
              />
              {gold
                ? [0, 72, 144, 216, 288].map((deg) => (
                    <g key={`spark-${deg}`} transform={`rotate(${deg})`}>
                      <path d="M0 -48 L2 -56 L0 -64 L-2 -56 Z" fill="#FEF08A" />
                    </g>
                  ))
                : null}
            </motion.g>
          </g>
        ) : null}
      </AnimatePresence>
    </motion.svg>
  );
}

export function FlowerArt(props: FlowerProps) {
  return <GrowingPlantArt {...props} stage={props.stage ?? 4} />;
}
