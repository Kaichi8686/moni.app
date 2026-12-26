"use client";

import {
  CRAFT_DIRECTION_LABEL,
  type CraftOption,
  type CraftSelection,
} from "@/lib/demo/craft/types";

type Props = {
  options: CraftOption[];
  selection?: CraftSelection;
  onSelect: (optionId: string) => void;
};

export function CraftOptionList({ options, selection, onSelect }: Props) {
  if (options.length === 0) {
    return <p className="text-sm text-zinc-500">選択肢を読み込み中…</p>;
  }

  return (
    <ul className="space-y-2.5">
      {options.map((opt) => {
        const selected = selection?.optionId === opt.id;
        return (
          <li key={opt.id}>
            <button
              type="button"
              onClick={() => onSelect(opt.id)}
              className={`w-full rounded-2xl border px-3.5 py-3 text-left transition ${
                selected
                  ? "border-[#E85D04] bg-[#FFF4EC] shadow-sm"
                  : "border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50"
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14px] font-bold leading-snug text-zinc-900">{opt.title}</span>
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold text-zinc-600">
                  {CRAFT_DIRECTION_LABEL[opt.direction]}
                </span>
                {selected ? (
                  <span className="rounded-full bg-[#E85D04] px-2 py-0.5 text-[10px] font-bold text-white">
                    今やること
                  </span>
                ) : null}
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-zinc-600">
                <div>
                  <dt className="inline text-zinc-400">時間 </dt>
                  <dd className="inline font-medium text-zinc-800">{opt.duration}</dd>
                </div>
                <div>
                  <dt className="inline text-zinc-400">難しさ </dt>
                  <dd className="inline font-medium text-zinc-800">{opt.difficulty}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="inline text-zinc-400">必要なもの </dt>
                  <dd className="inline font-medium text-zinc-800">{opt.requirements}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="inline text-zinc-400">費用 </dt>
                  <dd className="inline font-medium text-zinc-800">{opt.cost}</dd>
                </div>
              </dl>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
