"use client";

import { useRef, useState } from "react";
import { CreateProjectExpandOverlay } from "@/components/projects/CreateProjectExpandOverlay";
import { CREATE_CUBE_COLOR, originFromElement } from "@/lib/projects/createExpandOrigin";
import type { CreateExpandOrigin } from "@/lib/projects/createExpandOrigin";

/**
 * Local UI preview for the new-project expand transition (no auth / DB writes).
 */
export function CreateExpandDevClient() {
  const boxRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [origin, setOrigin] = useState<CreateExpandOrigin | null>(null);
  const [name, setName] = useState("");

  return (
    <div className="projects-soft-lilac-bg flex min-h-[100dvh] flex-col items-center justify-center gap-6 p-6">
      <p className="text-sm font-medium text-zinc-600">新規プロジェクト拡大アニメーション（プレビュー）</p>
      <p className="max-w-xs text-center text-xs text-zinc-500">
        本番ホームでは 3D キューブが起点です。ここはアニメ確認用の平面プロキシです。
      </p>
      <button
        ref={boxRef}
        type="button"
        aria-label="新規プロジェクト"
        className="relative flex h-36 w-36 items-center justify-center rounded-[1.65rem] text-white shadow-lg transition active:scale-90"
        style={{
          background: `radial-gradient(circle at 42% 32%, #ff8a63 0%, ${CREATE_CUBE_COLOR} 55%, #e04820 100%)`,
        }}
        onClick={() => {
          setOrigin(originFromElement(boxRef.current));
          setOpen(true);
        }}
      >
        <svg viewBox="0 0 100 100" className="h-[46%] w-[46%]" aria-hidden>
          <path
            d="M50 18v64M18 50h64"
            fill="none"
            stroke="currentColor"
            strokeWidth="11"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <p className="text-xs text-zinc-500">オレンジのプラスをタップ → 画面全体が作成ページへ</p>

      <CreateProjectExpandOverlay open={open} origin={origin} onClose={() => setOpen(false)}>
        <div className="space-y-2">
          <input
            className="w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-sm"
            placeholder="名前 *"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <p className="text-[11px] leading-relaxed text-zinc-500">
            プレビュー用フォームです。保存処理は走りません。
          </p>
        </div>
        <button
          type="button"
          disabled={!name.trim()}
          className="mt-4 w-full min-h-[44px] rounded-xl bg-zinc-900 text-sm font-semibold text-white disabled:opacity-50"
          onClick={() => setOpen(false)}
        >
          作成して開く（プレビュー）
        </button>
      </CreateProjectExpandOverlay>
    </div>
  );
}
