"use client";

import { DuoButton } from "@/components/idea-garden/DuoButton";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  exists: boolean;
  busy: boolean;
  error: string;
  canEdit: boolean;
  onOpen: () => void;
};

/** ロードマップの最後。こなした課題をドキュメントにまとめる */
export function RoadmapSummaryCard({ exists, busy, error, canEdit, onOpen }: Props) {
  const { tx } = useI18n();
  return (
    <div className="rounded-[20px] border border-[#e8eaed] bg-white px-4 pb-4 pt-4">
      <p className="text-[12px] font-bold text-[#C76F00]">{tx("ロードマップのまとめ", "Roadmap summary")}</p>
      <p className="mt-0.5 text-[16px] font-extrabold leading-[1.45] text-[#202124]">
        {exists
          ? tx("ここまでのまとめを見返す", "Look back at the summary")
          : tx("ここまでをドキュメントにまとめる", "Write up what you did")}
      </p>
      <p className="mt-1 text-[13px] leading-relaxed text-[#5f6368]">
        {tx(
          "クリアしたミッションを並べて、わかったことを自分の言葉で残そう",
          "Line up the missions you cleared, then write what you learned",
        )}
      </p>
      {canEdit || exists ? (
        <DuoButton fullWidth className="mt-3" disabled={busy} onClick={onOpen}>
          {busy
            ? tx("用意しています…", "Getting it ready…")
            : exists
              ? tx("まとめを開く", "Open the summary")
              : tx("まとめる", "Write the summary")}
        </DuoButton>
      ) : null}
      {error ? <p className="mt-2 text-[12px] text-[#c5221f]">{error}</p> : null}
    </div>
  );
}
