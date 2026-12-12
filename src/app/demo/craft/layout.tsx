import type { ReactNode } from "react";

/** デモ専用。既存の AppBottomNav / プロジェクトシェルは載せない */
export default function CraftDemoLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-[100dvh]">{children}</div>;
}
