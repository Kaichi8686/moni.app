import { Shippori_Mincho, Zen_Kaku_Gothic_New } from "next/font/google";

const zenKaku = Zen_Kaku_Gothic_New({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-profile-sans",
  display: "swap",
});

const shippori = Shippori_Mincho({
  weight: ["500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-profile-why",
  display: "swap",
});

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${zenKaku.variable} ${shippori.variable} min-h-full font-[family-name:var(--font-profile-sans),sans-serif]`}
    >
      {children}
    </div>
  );
}
