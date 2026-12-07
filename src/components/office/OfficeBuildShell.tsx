import { DotGothic16, Zen_Kaku_Gothic_New } from "next/font/google";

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

/** /office と /idea（オフィス埋め込み）で表示フォントを揃える */
export function OfficeBuildShell({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${dotGothic.variable} ${zenKaku.variable} office-build-root`}>
      {children}
    </div>
  );
}
