"use client";

import { DOCUMENT_TEMPLATES, templatePreviewLines, type DocumentTemplate } from "@/lib/projects/documentTemplates";

type Props = {
  /** empty = 空白ページ上、sheet = 挿入メニューから開く重ね表示 */
  variant: "empty" | "sheet";
  onPick: (template: DocumentTemplate) => void;
  onBlank: () => void;
  onClose?: () => void;
};

function FormatCards({ onPick }: { onPick: (template: DocumentTemplate) => void }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {DOCUMENT_TEMPLATES.map((template) => (
        <button
          key={template.id}
          type="button"
          onClick={() => onPick(template)}
          className="rounded-2xl border border-[#e3e6ea] bg-white px-3.5 py-3 text-left shadow-[0_1px_2px_rgba(60,64,67,0.08)] transition hover:border-[#c5d7f7] hover:bg-[#f8fbff] active:bg-[#eef3fc]"
        >
          <span className="block text-[15px] font-semibold text-[#202124]">{template.label}</span>
          <span className="mt-0.5 block text-[12px] leading-5 text-[#5f6368]">{template.description}</span>
          <span className="mt-2 block rounded-lg bg-[#f8f9fa] px-2.5 py-2" aria-hidden>
            {templatePreviewLines(template).map((line, index) => (
              <span key={`${template.id}-${index}`} className="mb-1.5 block last:mb-0">
                <span className={`block truncate text-[#3c4043] ${index === 0 ? "text-[11px] font-semibold" : "text-[10px] font-medium"}`}>
                  {line}
                </span>
                <span className="mt-1 block h-1.5 w-[78%] rounded-full bg-[#e3e6ea]" />
              </span>
            ))}
          </span>
        </button>
      ))}
    </div>
  );
}

export function DocumentFormatPicker({ variant, onPick, onBlank, onClose }: Props) {
  if (variant === "sheet") {
    return (
      <div className="absolute inset-0 z-40 flex items-end justify-center bg-[rgba(32,33,36,0.28)] sm:items-center sm:p-6">
        <button type="button" className="absolute inset-0" aria-label="テンプレート選択を閉じる" onClick={onClose} />
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="doc-format-sheet-title"
          className="relative z-10 flex max-h-[min(86%,640px)] w-full max-w-[560px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-[0_-8px_28px_rgba(60,64,67,0.18)] sm:rounded-3xl"
        >
          <div className="flex items-start justify-between gap-3 border-b border-[#e8eaed] px-4 py-3">
            <div>
              <h2 id="doc-format-sheet-title" className="text-[16px] font-semibold text-[#202124]">
                テンプレート
              </h2>
              <p className="mt-0.5 text-[12px] leading-5 text-[#5f6368]">見出しの下に、そのまま続けて書けます。</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-semibold text-[#1a73e8] hover:bg-[#e8f0fe]"
            >
              閉じる
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
            <button
              type="button"
              onClick={onBlank}
              className="mb-3 w-full rounded-2xl border border-dashed border-[#dadce0] px-3.5 py-3 text-left text-[14px] font-semibold text-[#3c4043] hover:bg-[#f8f9fa]"
            >
              白紙のまま書く
              <span className="mt-0.5 block text-[12px] font-normal text-[#5f6368]">何も置かず、すぐに書き始めます。</span>
            </button>
            <FormatCards onPick={onPick} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative z-20 px-[clamp(1.25rem,6vw,4.5rem)] pb-28 pt-2"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <p className="text-[18px] font-semibold text-[#202124]">テンプレートから始める</p>
      <p className="mt-1 text-[13px] leading-5 text-[#5f6368]">
        見出しの下は空いたままなので、Google ドキュメントと同じように続けて書けます。
      </p>
      <div className="mt-4">
        <FormatCards onPick={onPick} />
      </div>
      <button
        type="button"
        onClick={onBlank}
        className="mt-3 w-full rounded-2xl border border-dashed border-[#dadce0] px-3.5 py-3 text-left text-[14px] font-semibold text-[#3c4043] hover:bg-[#f8f9fa]"
      >
        白紙のまま書く
        <span className="mt-0.5 block text-[12px] font-normal text-[#5f6368]">何も置かず、すぐに書き始めます。</span>
      </button>
    </div>
  );
}
