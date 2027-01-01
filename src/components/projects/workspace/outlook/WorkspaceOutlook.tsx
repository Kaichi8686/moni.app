"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Check, ChevronDown, Plus } from "lucide-react";
import { useProjectWorkspace } from "@/components/projects/workspace/ProjectWorkspaceContext";
import { FocusItemSheet } from "@/components/projects/workspace/outlook/FocusItemSheet";
import { useFocusList } from "@/components/projects/workspace/outlook/useFocusList";
import { WorkspacePageSkeleton } from "@/components/ui/Skeleton";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { FOCUS_LIMIT, FOCUS_TEXT_MAX, type FocusBucket, type FocusItem, type FocusMap } from "@/lib/projects/focusList";
import { closeWorkspacePanel } from "@/lib/workspace/closeWorkspacePanel";

/** 見通し。いまやる・これから・課題を、ロードマップやミッションとは別に、サッと書いて消すリスト */
export default function WorkspaceOutlook() {
  const { tx } = useI18n();
  const router = useRouter();
  const { project, projectId, loading, canEdit } = useProjectWorkspace();
  const { groups, total, save } = useFocusList();
  const [drafts, setDrafts] = useState<Record<FocusBucket, string>>({ now: "", next: "", issue: "" });
  const [editing, setEditing] = useState<FocusItem | null>(null);
  const [doneOpen, setDoneOpen] = useState(false);
  const [error, setError] = useState("");

  if (loading && project?.id !== projectId) return <WorkspacePageSkeleton className="p-6" />;
  if (!project) {
    return <p className="p-6 text-sm text-[#5f6368]">{tx("プロジェクトがありません。", "No project found.")}</p>;
  }

  const buckets: { id: FocusBucket; label: string; placeholder: string }[] = [
    { id: "now", label: tx("いまやる", "Now"), placeholder: tx("いまやることを書く", "Add something to do now") },
    { id: "next", label: tx("これから", "Next"), placeholder: tx("今後やることを書く", "Add something for later") },
    { id: "issue", label: tx("課題", "Problems"), placeholder: tx("いま困っていることを書く", "Add a problem") },
  ];

  async function commit(patch: FocusMap): Promise<boolean> {
    setError("");
    try {
      await save(patch);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("保存できませんでした", "Couldn’t save"));
      return false;
    }
  }

  async function add(bucket: FocusBucket) {
    const text = drafts[bucket].trim();
    if (!text) return;
    if (total >= FOCUS_LIMIT) {
      setError(tx("いっぱいです。おわったものを消してね", "The list is full. Clear finished items first"));
      return;
    }
    const at = new Date().toISOString();
    const id = crypto.randomUUID();
    setDrafts((prev) => ({ ...prev, [bucket]: "" }));
    const ok = await commit({ [id]: { id, text, bucket, createdAt: at, placedAt: at } });
    // 保存できなかったら、書いたものを入力欄に戻す
    if (!ok) setDrafts((prev) => (prev[bucket] ? prev : { ...prev, [bucket]: text }));
  }

  function place(item: FocusItem, bucket: FocusBucket, text = item.text) {
    const placedAt = bucket === item.bucket ? item.placedAt : new Date().toISOString();
    void commit({ [item.id]: { ...item, text, bucket, placedAt } });
  }

  function goBack() {
    if (new URLSearchParams(window.location.search).get("from") === "issues") {
      router.replace(`/projects/${projectId}/issues`);
      return;
    }
    closeWorkspacePanel(router, projectId);
  }

  const checkbox = (item: FocusItem) => (
    <button
      type="button"
      role="checkbox"
      aria-checked={Boolean(item.doneAt)}
      aria-label={tx(`「${item.text}」をおわりにする`, `Mark “${item.text}” done`)}
      disabled={!canEdit}
      onClick={() =>
        void commit({ [item.id]: { ...item, doneAt: item.doneAt ? undefined : new Date().toISOString() } })
      }
      className="-ml-2.5 inline-flex h-11 w-11 shrink-0 items-center justify-center"
    >
      <span
        className={`inline-flex h-6 w-6 items-center justify-center rounded-[8px] border-2 ${
          item.doneAt ? "border-[#FF9600] bg-[#FF9600] text-white" : "border-[#c4c8cc] bg-white"
        }`}
      >
        {item.doneAt ? <Check className="h-3.5 w-3.5" strokeWidth={3.4} aria-hidden /> : null}
      </span>
    </button>
  );

  return (
    <>
      <div className="mx-auto w-full max-w-xl px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        <header className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={goBack}
            className="-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#202124] hover:bg-[#f1f3f4] active:scale-95"
            aria-label={tx("戻る", "Back")}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </button>
          <div className="min-w-0">
            <h1 className="text-[19px] font-black leading-snug text-[#202124]">{tx("見通し", "Outlook")}</h1>
            <p className="truncate text-[12px] text-[#5f6368]">{project.name}</p>
          </div>
        </header>
        {error ? (
          <p className="pt-3 text-[13px] font-bold text-[#d93025]" role="alert">
            {error}
          </p>
        ) : null}

        {buckets.map(({ id, label, placeholder }) => (
          <section key={id} className="mt-6" aria-label={label}>
            <h2 className="text-[16px] font-extrabold text-[#202124]">
              {label}
              {groups[id].length > 0 ? (
                <span className="ml-2 text-[13px] font-semibold tabular-nums text-[#5f6368]">{groups[id].length}</span>
              ) : null}
            </h2>
            <ul className="mt-1">
              {groups[id].map((item) => (
                <li key={item.id} className="flex items-center border-b border-[#eceef0]">
                  {checkbox(item)}
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => setEditing(item)}
                    className="min-h-12 min-w-0 flex-1 break-words py-2.5 text-left text-[15px] font-semibold leading-snug text-[#202124] enabled:active:opacity-60"
                  >
                    {item.text}
                  </button>
                  {canEdit && id !== "now" ? (
                    <button
                      type="button"
                      onClick={() => place(item, "now")}
                      className="ml-2 min-h-11 shrink-0 px-1 text-[13px] font-bold text-[#C76F00] active:opacity-60"
                      aria-label={tx(`「${item.text}」をいまやるに移す`, `Move “${item.text}” to now`)}
                    >
                      {tx("いまやる", "Do now")}
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
            {canEdit ? (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void add(id);
                }}
                className="flex items-center gap-2 border-b border-[#eceef0] focus-within:border-[#FF9600]"
              >
                <Plus className="h-5 w-5 shrink-0 text-[#80868b]" strokeWidth={2.4} aria-hidden />
                <input
                  value={drafts[id]}
                  onChange={(event) => setDrafts((prev) => ({ ...prev, [id]: event.target.value }))}
                  onKeyDown={(event) => {
                    // 日本語の変換を決める Enter では足さない
                    if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault();
                  }}
                  maxLength={FOCUS_TEXT_MAX}
                  enterKeyHint="done"
                  placeholder={placeholder}
                  aria-label={placeholder}
                  className="min-h-12 min-w-0 flex-1 bg-transparent text-[16px] text-[#202124] caret-[#FF9600] outline-none placeholder:text-[#80868b]"
                />
                {drafts[id].trim() ? (
                  <button type="submit" className="min-h-11 shrink-0 px-1 text-[14px] font-bold text-[#C76F00] active:opacity-60">
                    {tx("追加", "Add")}
                  </button>
                ) : null}
              </form>
            ) : groups[id].length === 0 ? (
              <p className="py-2 text-[13px] text-[#5f6368]">{tx("まだありません", "Nothing yet")}</p>
            ) : null}
          </section>
        ))}

        {groups.done.length > 0 ? (
          <section className="mt-5">
            <button
              type="button"
              onClick={() => setDoneOpen((open) => !open)}
              aria-expanded={doneOpen}
              className="flex min-h-12 w-full items-center justify-between gap-2 text-left text-[13px] font-medium text-[#5f6368]"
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
                  <li key={item.id} className="flex items-center border-b border-[#eceef0]">
                    {checkbox(item)}
                    <span className="min-w-0 flex-1 break-words py-2.5 text-[14.5px] leading-snug text-[#5f6368] line-through">
                      {item.text}
                    </span>
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => void commit({ [item.id]: null })}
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

      {editing ? (
        <FocusItemSheet
          key={editing.id}
          item={editing}
          buckets={buckets}
          onClose={() => setEditing(null)}
          onSave={(text, bucket) => {
            place(editing, bucket, text);
            setEditing(null);
          }}
          onDelete={() => {
            void commit({ [editing.id]: null });
            setEditing(null);
          }}
        />
      ) : null}
    </>
  );
}
