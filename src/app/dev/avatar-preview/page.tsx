"use client";

import { AvatarLookCustomizer } from "@/components/project-office/AvatarLookCustomizer";

/** 開発用: 認証なしで部位タブ付きアバター編集を確認する */
export default function AvatarPreviewPage() {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col gap-4 bg-zinc-100 p-4">
      <h1 className="text-lg font-bold text-zinc-800">Avatar customizer preview</h1>
      <AvatarLookCustomizer userId="dev-preview" />
    </main>
  );
}
