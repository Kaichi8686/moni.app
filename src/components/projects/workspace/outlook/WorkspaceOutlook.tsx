"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { FocusBucketList, FocusCheckbox } from "@/components/projects/workspace/outlook/FocusBucketList";
import { FOCUS_TONE, useFocusBuckets, useFocusList } from "@/components/projects/workspace/outlook/useFocusList";
import { WorkspacePageSkeleton } from "@/components/ui/Skeleton";
import { useI18n } from "@/lib/i18n/I18nProvider";

const CARD = "mt-3 rounded-[20px] border px-4 pb-1 pt-3.5";

/** 見通し。いまやる・これから・課題を、ロードマップやミッションとは別に、サッと書いて消すリスト */
export default function WorkspaceOutlook() {
  const { tx } = useI18n();
  const { project, projectId, loading, canEdit } = useProjectWorkspace();
  const focus = useFocusList();
  const buckets = useFocusBuckets();
  const [doneOpen, setDoneOpen] = useState(false);
  const { groups, error } = focus;

  if (loading && project?.id !== projectId) return <WorkspacePageSkeleton className="p-6" />;
  if (!project) {
    return <p className="p-6 text-sm text-[#5f6368]">{tx("プロジェクトがありません。", "No project found.")}</p>;
  }

  return (
    <div className="min-h-[100dvh] bg-[#FAFAFA]">
      <div className="mx-auto w-full max-w-xl px-4 pb-6 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <header>
          <p className="truncate text-[12px] font-semibold text-[#5f6368]">{project.name}</p>
          <h1 className="text-[22px] font-black leading-snug text-[#202124]">{tx("見通し", "Outlook")}</h1>
        </header>
        {error ? (
          <p className="pt-3 text-[13px] font-bold text-[#d93025]" role="alert">
            {error}
          </p>
        ) : null}

        {buckets.map(({ id, label }) => (
          <section key={id} className={`${CARD} ${FOCUS_TONE[id].card}`} aria-label={label}>
            <h2 className={`mb-1 text-[16px] font-extrabold ${FOCUS_TONE[id].title}`}>
              {label}
              {groups[id].length > 0 ? (
                <span className="ml-2 text-[13px] font-semibold tabular-nums text-[#5f6368]">{groups[id].length}</span>
              ) : null}
            </h2>
            <FocusBucketList bucket={id} focus={focus} lineClass={FOCUS_TONE[id].line} />
          </section>
        ))}

        {groups.done.length > 0 ? (
          <section className={`${CARD} border-[#e8eaed] bg-white`}>
            <button
              type="button"
              onClick={() => setDoneOpen((open) => !open)}
              aria-expanded={doneOpen}
              className="-mt-2.5 flex min-h-12 w-full items-center justify-between gap-2 text-left text-[13px] font-medium text-[#5f6368]"
            >
              {tx(`おわった ${groups.done.length}つ`, `${groups.done.length} done`)}
              <ChevronDown
                className={`h-[18px] w-[18px] text-[#80868b] transition-transform ${doneOpen ? "rotate-180" : ""}`}
                strokeWidth={2}
                aria-hidden
              />
            </button>
            {doneOpen ? (
              <ul>
                {groups.done.map((item) => (
                  <li key={item.id} className="flex items-center border-t border-[#eceef0]">
                    <FocusCheckbox item={item} focus={focus} />
                    <span className="min-w-0 flex-1 break-words py-2.5 text-[14.5px] leading-snug text-[#5f6368] line-through">
                      {item.text}
                    </span>
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => void focus.commit({ [item.id]: null })}
                        className="ml-2 min-h-11 shrink-0 px-1 text-[13px] font-semibold text-[#5f6368] active:opacity-60"
                        aria-label={tx(`「${item.text}」を消す`, `Delete “${item.text}”`)}
                      >
                        {tx("消す", "Delete")}
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
