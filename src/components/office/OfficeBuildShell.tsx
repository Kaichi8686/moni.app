import { DotGothic16, Zen_Kaku_Gothic_New } from "next/font/google";
import type { ReactNode } from "react";

const dotGothic = DotGothic16({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-dotgothic",
  display: "swap",
  preload: false,
});

const zenKaku = Zen_Kaku_Gothic_New({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-zen-kaku",
  display: "swap",
  preload: false,
});

/** Fonts + root class for office-build UI (CSS imported by route layouts). */
export function OfficeBuildShell({ children }: { children: ReactNode }) {
  return (
    <div className={`${dotGothic.variable} ${zenKaku.variable} office-build-root`}>
      {children}
    </div>
  );
}
