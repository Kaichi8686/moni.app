"use client";

import { Code2, HeartHandshake, Wrench, type LucideIcon } from "lucide-react";
import { PROJECT_LINE_META } from "@/lib/projects/roadmapTemplates";

const LINES = ["software", "maker", "social"] as const;
const LINE_ICONS: Record<(typeof LINES)[number], LucideIcon> = {
  software: Code2,
  maker: Wrench,
  social: HeartHandshake,
};

const VISIBILITIES = [
  { value: "public", label: "公開" },
  { value: "private", label: "非公開" },
] as const;

export type CreateProjectFormValue = {
  name: string;
  business_type: (typeof LINES)[number];
  visibility: (typeof VISIBILITIES)[number]["value"];
};

export const EMPTY_CREATE_PROJECT_FORM: CreateProjectFormValue = {
  name: "",
  business_type: "software",
  visibility: "public",
};

type Props = {
  value: CreateProjectFormValue;
  onChange: (next: CreateProjectFormValue) => void;
  busy?: boolean;
  error?: string;
  onSubmit: () => void;
};

/** 新規プロジェクトの入力。見出し「なにを始める？」（#create-project-title）の下に置く */
export function CreateProjectForm({ value, onChange, busy = false, error, onSubmit }: Props) {
  const canSubmit = !busy && Boolean(value.name.trim());
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit();
      }}
    >
      <input
        className="h-14 w-full border-b-2 border-zinc-200 bg-transparent px-0.5 text-2xl font-bold text-zinc-900 caret-[#ff5c35] outline-none placeholder:text-zinc-400 focus:border-[#ff5c35]"
        aria-labelledby="create-project-title"
        placeholder="文化祭でカフェをやる"
        autoComplete="off"
        enterKeyHint="done"
        value={value.name}
        onChange={(e) => onChange({ ...value, name: e.target.value })}
      />

      <p id="create-project-line" className="mb-2 mt-6 text-[13px] font-semibold text-zinc-700">
        プロジェクトの系統
      </p>
      <div className="grid gap-2" role="group" aria-labelledby="create-project-line">
        {LINES.map((line) => {
          const meta = PROJECT_LINE_META[line];
          const selected = value.business_type === line;
          const Icon = LINE_ICONS[line];
          return (
            <button
              key={line}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange({ ...value, business_type: line })}
              className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                selected
                  ? "border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500"
                  : "border-zinc-200 bg-white hover:border-zinc-300"
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  selected ? "bg-indigo-500 text-white" : "bg-zinc-100 text-zinc-600"
                }`}
                aria-hidden
              >
                <Icon className="h-4 w-4" strokeWidth={2.25} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-zinc-900">{meta.shortLabel}</span>
                <span className="mt-0.5 block text-balance text-xs leading-snug text-zinc-500">{meta.description}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <span id="create-project-visibility" className="text-[13px] font-semibold text-zinc-700">
          見られる人
        </span>
        <div className="flex rounded-xl bg-zinc-100 p-[3px]" role="group" aria-labelledby="create-project-visibility">
          {VISIBILITIES.map((v) => {
            const selected = value.visibility === v.value;
            return (
              <button
                key={v.value}
                type="button"
                aria-pressed={selected}
                onClick={() => onChange({ ...value, visibility: v.value })}
                className={`min-h-[44px] w-[84px] rounded-[9px] text-[13px] font-semibold text-zinc-900 transition ${
                  selected ? "bg-white shadow-sm" : ""
                }`}
              >
                {v.label}
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <p className="mt-4 text-sm text-rose-600" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={!canSubmit}
        className="mt-5 min-h-[52px] w-full rounded-xl bg-zinc-900 text-[15px] font-semibold text-white disabled:opacity-50"
      >
        {busy ? "作成中…" : "オフィスを建てる"}
      </button>
    </form>
  );
}
