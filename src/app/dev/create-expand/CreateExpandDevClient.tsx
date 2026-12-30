"use client";

import { useRef, useState } from "react";
import { CreateProjectExpandOverlay } from "@/components/projects/CreateProjectExpandOverlay";
import {
  CreateProjectForm,
  EMPTY_CREATE_PROJECT_FORM,
  type CreateProjectFormValue,
} from "@/components/projects/CreateProjectForm";
import { ProjectBuildOverlay } from "@/components/projects/ProjectBuildOverlay";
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
  const [form, setForm] = useState<CreateProjectFormValue>(EMPTY_CREATE_PROJECT_FORM);
  const [building, setBuilding] = useState(false);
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
          setBuilding(false);
          window.setTimeout(() => setProjectBurst(false), 350);
        }}
      />

      <CreateProjectExpandOverlay open={createOpen} onClose={() => setCreateOpen(false)}>
        <CreateProjectForm value={form} onChange={setForm} onSubmit={() => setBuilding(true)} />
      </CreateProjectExpandOverlay>

      {building ? (
        <ProjectBuildOverlay
          projectName={form.name}
          isFirst
          neighbors={[{ id: "create", level: null }]}
          ready
          onCovered={() => setCreateOpen(false)}
          onEnter={() => setProjectBurst(true)}
        />
      ) : null}
    </div>
  );
}
