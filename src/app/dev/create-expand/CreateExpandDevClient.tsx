"use client";

import { useRef, useState } from "react";
import { CreateProjectExpandOverlay } from "@/components/projects/CreateProjectExpandOverlay";
import { CubeCenterExpandBurst } from "@/components/projects/CubeCenterExpandBurst";
import { CREATE_CUBE_COLOR, CUBE_PRESS_REBOUND_MS } from "@/lib/projects/cubeExpand";

/**
 * Local UI preview for cube expand transitions (no auth / DB writes).
 * Simulates: press shrink → rebound → center burst (no flat plus graphic).
 */
export function CreateExpandDevClient() {
  const boxRef = useRef<HTMLButtonElement>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [projectBurst, setProjectBurst] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [name, setName] = useState("");
  const lockRef = useRef(false);

  function playPressThen(run: () => void) {
    if (lockRef.current) return;
    lockRef.current = true;
    setPressed(true);
    window.setTimeout(() => setPressed(false), 90);
    window.setTimeout(() => {
      run();
      lockRef.current = false;
    }, CUBE_PRESS_REBOUND_MS);
  }

  return (
    <div className="projects-soft-lilac-bg flex min-h-[100dvh] flex-col items-center justify-center gap-6 p-6">
      <p className="text-sm font-medium text-zinc-600">キューブ拡大アニメ（プレビュー）</p>
      <p className="max-w-xs text-center text-xs text-zinc-500">
        押し込み → 元サイズ → 画面中央から拡大。平面プラス絵は出しません。本番ホームは 3D キューブ起点です。
      </p>

      <div className="flex gap-4">
        <button
          ref={boxRef}
          type="button"
          aria-label="新規プロジェクト"
          className="relative flex h-36 w-36 items-center justify-center rounded-[1.65rem] text-white shadow-lg transition-transform duration-150"
          style={{
            background: `radial-gradient(circle at 42% 32%, #ff8a63 0%, ${CREATE_CUBE_COLOR} 55%, #e04820 100%)`,
            transform: pressed ? "scale(0.86)" : "scale(1)",
          }}
          onClick={() => playPressThen(() => setCreateOpen(true))}
        >
          <span className="text-sm font-bold">Create</span>
        </button>

        <button
          type="button"
          aria-label="既存プロジェクトを開く"
          className="relative flex h-36 w-36 items-center justify-center rounded-[1.65rem] bg-sky-500 text-white shadow-lg transition-transform duration-150"
          style={{ transform: pressed ? "scale(0.86)" : "scale(1)" }}
          onClick={() => playPressThen(() => setProjectBurst(true))}
        >
          <span className="text-sm font-bold">Open</span>
        </button>
      </div>

      <p className="text-xs text-zinc-500">左: 新規作成 / 右: 既存プロジェクトを開く演出</p>

      <CubeCenterExpandBurst
        open={projectBurst}
        color="#0ea5e9"
        onCovered={() => {
          window.setTimeout(() => setProjectBurst(false), 350);
        }}
      />

      <CreateProjectExpandOverlay open={createOpen} onClose={() => setCreateOpen(false)}>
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
          onClick={() => setCreateOpen(false)}
        >
          作成して開く（プレビュー）
        </button>
      </CreateProjectExpandOverlay>
    </div>
  );
}
