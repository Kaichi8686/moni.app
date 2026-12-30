"use client";

import { useMemo, useState, type ComponentType } from "react";
import { FileText, Plus, Search, Trash2, X } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { RoadmapDeleteDialog } from "@/components/projects/workspace/roadmap/RoadmapDeleteDialog";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { docExcerpt, type ProjectDocumentRow } from "@/lib/projects/documents";

function DocIcon() {
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E8F0FE] text-[#1a73e8]" aria-hidden>
      <FileText className="h-5 w-5" strokeWidth={2.25} />
    </span>
  );
}

type Props = {
  documents: Array<Pick<ProjectDocumentRow, "id" | "title" | "updated_at"> & Partial<ProjectDocumentRow>>;
  canEdit: boolean;
  docCreating: boolean;
  /** 最後に直した人の名前を出すとき */
  memberNames?: Readonly<Record<string, string>>;
  onOpen: (id: string) => void;
  onCreate: () => void;
  /** 失敗したら throw すると、確認の中に理由を出す */
  onDelete?: (id: string) => Promise<void> | void;
  heading?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  untitledLabel?: string;
  noun?: string;
  fabLabel?: string;
  icon?: ComponentType;
  /** library: 新規作成を見出し横に出す */
  variant?: "docs" | "library";
};

export function DocumentsHomeList({
  documents,
  canEdit,
  docCreating,
  memberNames,
  onOpen,
  onCreate,
  onDelete,
  heading,
  searchPlaceholder,
  emptyLabel,
  untitledLabel,
  noun,
  fabLabel,
  icon: Icon = DocIcon,
  variant = "docs",
}: Props) {
  const { tx, locale } = useI18n();
  const [query, setQuery] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const untitled = untitledLabel ?? tx("無題のドキュメント", "Untitled document");
  const createLabel = fabLabel ?? tx("新しいドキュメント", "New document");
  const nounLabel = noun ?? tx("ドキュメント", "documents");
  const searchLabel = searchPlaceholder ?? tx("題名や中身でさがす", "Search titles and text");

  const rows = useMemo(
    () =>
      [...documents].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((doc) => {
        const title = doc.title?.trim() || untitled;
        return { ...doc, title, excerpt: doc.content === undefined ? null : docExcerpt(doc.content, title), all: docExcerpt(doc.content ?? "", "", Infinity) };
      }),
    [documents, untitled],
  );
  const q = query.trim().toLowerCase();
  const filtered = q ? rows.filter((row) => `${row.title}\n${row.all}`.toLowerCase().includes(q)) : rows;
  const deleting = rows.find((row) => row.id === deletingId);

  /** 今日は時刻、きのう、今年は月日、それより前は年から */
  function updatedLabel(iso: string): string {
    const date = new Date(iso);
    const now = new Date();
    const lang = locale === "en" ? "en-US" : "ja-JP";
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (date.toDateString() === now.toDateString()) {
      const time = date.toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" });
      return tx(`今日 ${time}`, `Today ${time}`);
    }
    if (date.toDateString() === yesterday.toDateString()) return tx("きのう", "Yesterday");
    return date.toLocaleDateString(lang, {
      year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
      month: "short",
      day: "numeric",
    });
  }

  return (
    <div className={`relative flex min-h-[min(72dvh,720px)] flex-col ${variant === "library" ? "mt-6" : ""}`}>
      <div className="flex min-h-[44px] items-center justify-between gap-3">
        <h2 className="text-[22px] font-extrabold text-[#202124]">{heading ?? tx("ドキュメント", "Documents")}</h2>
        {variant === "library" && canEdit ? (
          <button
            type="button"
            disabled={docCreating}
            onClick={onCreate}
            aria-label={createLabel}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FF9600] text-white transition hover:bg-[#F08900] disabled:opacity-50"
          >
            <Plus className="h-6 w-6" strokeWidth={2.5} aria-hidden />
          </button>
        ) : null}
      </div>

      {rows.length > 0 ? (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[#f1f3f4] pl-4 pr-1 focus-within:ring-2 focus-within:ring-[#FF9600]">
          <Search className="h-5 w-5 shrink-0 text-[#5f6368]" aria-hidden />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchLabel}
            aria-label={searchLabel}
            className="h-12 min-w-0 flex-1 bg-transparent text-[16px] text-[#202124] outline-none placeholder:text-[#5f6368]"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={tx("検索を消す", "Clear search")}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#5f6368] hover:bg-[#e8eaed]"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          ) : null}
        </div>
      ) : null}

      {rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-4 pb-24 text-center">
          <Icon />
          <p className="mt-4 text-[16px] font-extrabold text-[#202124]">
            {emptyLabel ?? tx("まだドキュメントがありません", "No documents yet")}
          </p>
          {variant === "docs" && canEdit ? (
            <>
              <p className="mt-1 text-[13px] leading-relaxed text-[#5f6368]">
                {tx("調べたことや会議のメモを、みんなで書いて残せます", "Write up research and meeting notes together")}
              </p>
              <DuoButton className="mt-5" disabled={docCreating} onClick={onCreate}>
                {docCreating ? tx("作成中…", "Creating…") : tx("はじめの1枚を書く", "Write the first one")}
              </DuoButton>
            </>
          ) : null}
        </div>
      ) : filtered.length === 0 ? (
        <p className="px-4 py-16 text-center text-[14px] text-[#5f6368]">
          {tx(`「${query.trim()}」に合う${nounLabel}はありません`, `No ${nounLabel} match “${query.trim()}”`)}
        </p>
      ) : (
        <ul className="mt-4 space-y-2.5 pb-28">
          {filtered.map((row, index) => {
            const by = row.updated_by ? memberNames?.[row.updated_by] : undefined;
            return (
              <li
                key={row.id}
                style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
                className="moni-rise-in flex items-stretch overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.05),0_4px_16px_rgba(0,0,0,0.05)] ring-1 ring-black/5 transition-transform duration-200 has-[button:active]:scale-[0.985]"
              >
                <button
                  type="button"
                  onClick={() => onOpen(row.id)}
                  className="flex min-w-0 flex-1 items-start gap-3 py-3 pl-3 pr-2 text-left transition hover:bg-zinc-50 active:bg-zinc-100"
                >
                  <Icon />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 break-words text-[15px] font-bold leading-snug text-[#202124]">{row.title}</span>
                    {row.excerpt !== null ? (
                      <span className="mt-0.5 line-clamp-2 break-words text-[13px] leading-relaxed text-[#5f6368]">
                        {row.excerpt || tx("まだ何も書かれていません", "Nothing written yet")}
                      </span>
                    ) : null}
                    <span className="mt-1 block truncate text-[12px] text-[#5f6368]">
                      {[updatedLabel(row.updated_at), by].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </button>
                {canEdit && onDelete ? (
                  <button
                    type="button"
                    onClick={() => setDeletingId(row.id)}
                    aria-label={tx(`「${row.title}」を削除`, `Delete “${row.title}”`)}
                    className="flex w-12 shrink-0 items-center justify-center border-l border-[#f1f3f4] text-[#80868b] transition hover:bg-[#FCE8E6] hover:text-[#c5221f]"
                  >
                    <Trash2 className="h-5 w-5" aria-hidden />
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {canEdit && variant === "docs" && rows.length > 0 ? (
        <button
          type="button"
          disabled={docCreating}
          onClick={onCreate}
          aria-label={createLabel}
          className="moni-rise-in fixed bottom-[calc(var(--bottom-nav-clearance)+0.75rem)] right-4 z-30 inline-flex h-14 items-center gap-1.5 rounded-2xl bg-[#FF9600] pl-4 pr-5 text-[15px] font-bold text-white shadow-[0_4px_14px_rgba(0,0,0,0.2)] transition hover:bg-[#F08900] active:scale-95 disabled:opacity-50 md:bottom-8"
        >
          <Plus className="h-5 w-5" strokeWidth={2.6} aria-hidden />
          {docCreating ? tx("作成中…", "Creating…") : tx("新しく書く", "New")}
        </button>
      ) : null}

      {deleting ? (
        <RoadmapDeleteDialog
          title={deleting.title}
          note={tx("この操作は取り消せません。", "This can’t be undone.")}
          onClose={() => setDeletingId(null)}
          onDelete={async () => {
            await onDelete?.(deleting.id);
          }}
        />
      ) : null}
    </div>
  );
}
