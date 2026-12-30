"use client";

import { useRef } from "react";
import { ArrowLeft, ImagePlus } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { IssueWorkFileItem } from "@/lib/workspace/issueWorkFiles";

/** 写真のアップロード状況。done は終わった枚数 */
export type PhotoUploadProgress = { done: number; total: number };

type Props = {
  title: string;
  required: boolean;
  items: IssueWorkFileItem[];
  canAdd: boolean;
  /** アップロード中だけ入る */
  progress: PhotoUploadProgress | null;
  error: string;
  onBack: () => void;
  onOpen: (itemId: string) => void;
  onAdd: (files: FileList | null) => Promise<void>;
};

/** 写真依頼の中。写真を3列で並べ、追加ボタンはいつも下に置く */
export function IssuePhotoSlotView({
  title,
  required,
  items,
  canAdd,
  progress,
  error,
  onBack,
  onOpen,
  onAdd,
}: Props) {
  const { tx } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  // 写真は全部終わってからまとめて並ぶので、それまで選んだ枚数ぶんの枠を出しておく
  const pending = progress?.total ?? 0;

  return (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b border-[#eceef0] px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#202124] hover:bg-zinc-100"
          aria-label={tx("戻る", "Back")}
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[16px] font-extrabold text-[#202124]">{title}</h2>
          <p className="text-[12.5px] text-[#5f6368]">
            {required ? <span className="font-bold text-[#C76F00]">{tx("必須", "Required")} · </span> : null}
            {items.length > 0
              ? tx(`写真 ${items.length}枚`, `${items.length} ${items.length === 1 ? "photo" : "photos"}`)
              : tx("写真依頼", "Photo request")}
          </p>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto h-full w-full max-w-3xl p-4">
          {items.length === 0 && !progress ? (
            <div className="flex h-full flex-col items-center justify-center pb-8 text-center">
              <span className="flex h-20 w-20 items-center justify-center rounded-[24px] bg-[#E8F5E9] text-[#2E7D32]">
                <ImagePlus className="h-10 w-10" strokeWidth={1.8} aria-hidden />
              </span>
              <p className="mt-4 text-[16px] font-extrabold text-[#202124]">
                {tx("まだ写真がありません", "No photos yet")}
              </p>
              {canAdd ? (
                <p className="mt-1 text-[13px] text-[#5f6368]">
                  {tx("まとめて何枚でも選べます（1枚5MBまで）", "Pick as many as you like (up to 5MB each)")}
                </p>
              ) : null}
            </div>
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {items.map((item, index) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(item.id)}
                    className="block aspect-square w-full overflow-hidden rounded-xl bg-[#f1f3f4] transition active:opacity-70"
                    aria-label={tx(`写真${index + 1}を大きく見る`, `Open photo ${index + 1}`)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- slot photo */}
                    <img src={item.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </button>
                </li>
              ))}
              {Array.from({ length: pending }, (_, i) => (
                <li key={`pending-${i}`} aria-hidden className="aspect-square animate-pulse rounded-xl bg-[#eceef0]" />
              ))}
            </ul>
          )}
        </div>
      </div>

      {canAdd || error ? (
        <div className="shrink-0 border-t border-[#eceef0] bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto w-full max-w-3xl">
            {error ? (
              <p role="alert" className="mb-2 text-center text-[13px] font-semibold text-[#c5221f]">
                {error}
              </p>
            ) : null}
            {canAdd ? (
              <>
                <DuoButton fullWidth disabled={Boolean(progress)} onClick={() => inputRef.current?.click()}>
                  <span aria-live="polite" className="inline-flex items-center gap-2">
                    <ImagePlus className="h-5 w-5" strokeWidth={2.4} aria-hidden />
                    {progress
                      ? tx(`アップロード中 ${progress.done}/${progress.total}`, `Uploading ${progress.done}/${progress.total}`)
                      : tx("写真を追加", "Add photos")}
                  </span>
                </DuoButton>
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(event) => {
                    const input = event.currentTarget;
                    // 同じ写真をもう一度選んでも反応するように、終わったら空にする
                    void onAdd(input.files).finally(() => {
                      input.value = "";
                    });
                  }}
                />
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
