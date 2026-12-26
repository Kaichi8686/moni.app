"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ChevronDown, Lock } from "lucide-react";
import { ProjectOverviewSheet } from "@/components/projects/workspace/ProjectOverviewSheet";
import {
  countRequiredProgress,
  daysUntilDue,
  dueDateOf,
  emptyOverviewFields,
  parseProjectOverview,
  type OverviewFieldValue,
  type OverviewGenre,
  type ProjectOverview,
} from "@/lib/projects/projectOverview";
import type { ConfirmedProjectRoot } from "@/lib/projects/projectOverviewRoot";

const STORAGE_KEY = "moni:dev:projectOverviewPreview";
const GENRES: Array<{ id: OverviewGenre; label: string }> = [
  { id: "app", label: "アプリ" },
  { id: "hardware", label: "ハードウェア" },
  { id: "service", label: "サービス" },
  { id: "other", label: "その他" },
];

function readStored(): { genre?: OverviewGenre; overview?: ProjectOverview } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as { genre?: OverviewGenre; overview?: ProjectOverview };
  } catch {
    return null;
  }
}

const CONFIRMED: ConfirmedProjectRoot = {
  confirmed: true,
  text: "忙しく働く人が、相談できる相手をすぐに見つけられるようにする",
  confirmedAt: "2026-12-01T03:00:00.000Z",
  who: "忙しく働く人",
};

export function ProjectOverviewPreviewClient() {
  const clientReady = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [genre, setGenre] = useState<OverviewGenre>("app");
  const [draftReady, setDraftReady] = useState(false);
  const [rootMissing, setRootMissing] = useState(false);
  const [failSave, setFailSave] = useState(false);
  const [compact, setCompact] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState("");
  const [overview, setOverview] = useState<ProjectOverview>(() =>
    parseProjectOverview("preview", "app", null),
  );

  if (clientReady && !draftReady) {
    setDraftReady(true);
    const stored = readStored();
    if (stored) {
      const nextGenre = stored.genre ?? "app";
      setGenre(nextGenre);
      setOverview(parseProjectOverview("preview", nextGenre, stored.overview ?? null));
    }
  }

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y - last > 6 && y > 24) setCompact(true);
      else if (y - last < -6) setCompact(false);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const root = rootMissing
    ? { confirmed: false, text: "", confirmedAt: null, who: "" }
    : CONFIRMED;
  const progress = countRequiredProgress(genre, overview.fields);
  const due = dueDateOf(overview.fields);
  const dueDays = due ? daysUntilDue(due) : null;
  const incomplete = progress.filled < progress.required;
  let status = "概要";
  let warn = false;
  if (incomplete) status = `概要 ${progress.filled}/${progress.required}`;
  else if (dueDays != null) {
    if (dueDays < 0) {
      status = `${Math.abs(dueDays)}日超過`;
      warn = true;
    } else status = `あと${dueDays}日`;
  }

  const headerNote = useMemo(() => "シミュレーション（本番データには保存しません）", []);

  function switchGenre(next: OverviewGenre) {
    setGenre(next);
    setOverview({
      projectId: "preview",
      genre: next,
      fields: emptyOverviewFields(next),
      updatedAt: new Date().toISOString(),
    });
    setSheetOpen(false);
    setSaveState("idle");
    setSaveError("");
  }

  function handleChange(fields: Record<string, OverviewFieldValue>) {
    const next = { projectId: "preview", genre, fields, updatedAt: new Date().toISOString() };
    setOverview(next);
    setSaveState("saving");
    setSaveError("");
    window.setTimeout(() => {
      if (failSave) {
        setSaveState("error");
        setSaveError("保存に失敗しました");
        return;
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ genre, overview: next }));
      setSaveState("saved");
    }, 800);
  }

  return (
    <div className="min-h-[180dvh] bg-white text-zinc-900">
      <header className="sticky top-0 z-[100] border-b border-zinc-200 bg-white px-3 py-2">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <p className="truncate text-sm font-semibold">プロジェクト名</p>
          <p className="text-[11px] text-zinc-500">通知 ・ メニュー</p>
        </div>
      </header>

      <div className="sticky top-[37px] z-20">
        <button
          type="button"
          className={`flex w-full items-center gap-2 border-b border-zinc-200 bg-white px-4 text-left ${compact ? "h-8" : "h-11"}`}
          onClick={() => {
            if (!root.confirmed) {
              window.location.href = "/idea?spark=axis";
              return;
            }
            setSheetOpen(true);
          }}
        >
          {root.confirmed ? <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden /> : null}
          <span className="min-w-0 flex-1 truncate text-[13px] text-zinc-800">
            {root.confirmed ? root.text : "根っこが未設定です"}
          </span>
          {compact ? null : (
            <span className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-zinc-500">
              <span className={warn ? "text-rose-700" : undefined}>{status}</span>
              <ChevronDown className="h-4 w-4" aria-hidden />
            </span>
          )}
        </button>
      </div>

      <main className="mx-auto max-w-3xl space-y-4 px-4 py-4">
        <p className="text-[12px] text-zinc-500">{headerNote}</p>
        <div className="flex flex-wrap gap-2">
          {GENRES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`rounded-full border px-3 py-1 text-[12px] ${
                genre === item.id ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white text-zinc-700"
              }`}
              onClick={() => switchGenre(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input type="checkbox" checked={rootMissing} onChange={(event) => setRootMissing(event.target.checked)} />
          根っこ未設定
        </label>
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input type="checkbox" checked={failSave} onChange={(event) => setFailSave(event.target.checked)} />
          保存を失敗させる
        </label>
        <section className="space-y-3 pt-2">
          <h1 className="text-lg font-semibold">ロードマップ</h1>
          {Array.from({ length: 12 }).map((_, index) => (
            <div key={index} className="rounded-2xl border border-zinc-200 px-4 py-6 text-sm text-zinc-600">
              ステップ {index + 1}
            </div>
          ))}
        </section>
      </main>

      <ProjectOverviewSheet
        open={sheetOpen && root.confirmed}
        onClose={() => setSheetOpen(false)}
        genre={genre}
        overview={overview}
        root={root}
        canEdit
        saveState={saveState}
        saveError={saveError}
        onChange={handleChange}
      />
    </div>
  );
}
