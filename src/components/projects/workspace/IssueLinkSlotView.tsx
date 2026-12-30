"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ClipboardPaste, ExternalLink, Link2, Plus, Trash2, X } from "lucide-react";
import { DuoButton } from "@/components/idea-garden/DuoButton";
import { SheetConfirm } from "@/components/projects/workspace/SheetConfirm";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { linkDisplay, normalizeExternalUrl, type IssueWorkFileItem } from "@/lib/workspace/issueWorkFiles";

type Props = {
  title: string;
  required: boolean;
  items: IssueWorkFileItem[];
  /** 追加と削除ができるか */
  canAdd: boolean;
  memberName: (id: string) => string | undefined;
  onBack: () => void;
  /** 失敗したら throw する */
  onAdd: (url: string, title: string) => Promise<void>;
  onDelete: (itemId: string) => Promise<void>;
};

const sheetClass =
  "relative z-10 w-full max-w-lg rounded-t-[24px] bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 shadow-xl sm:mx-4 sm:rounded-[24px]";
const inputClass =
  "mt-1.5 min-h-[48px] w-full rounded-2xl border border-[#dadce0] px-4 text-[16px] text-[#202124] outline-none focus:border-[#FF9600]";

/** リンク依頼の中。押すと開くカードを並べ、追加ボタンはいつも下に置く */
export function IssueLinkSlotView({ title, required, items, canAdd, memberName, onBack, onAdd, onDelete }: Props) {
  const { tx } = useI18n();
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<IssueWorkFileItem | null>(null);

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
              ? tx(`リンク ${items.length}件`, `${items.length} ${items.length === 1 ? "link" : "links"}`)
              : tx("リンク依頼", "Link request")}
          </p>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto h-full w-full max-w-3xl p-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center pb-8 text-center">
              <span className="flex h-20 w-20 items-center justify-center rounded-[24px] bg-[#E3F2FD] text-[#1565C0]">
                <Link2 className="h-10 w-10" strokeWidth={1.8} aria-hidden />
              </span>
              <p className="mt-4 text-[16px] font-extrabold text-[#202124]">
                {tx("まだリンクがありません", "No links yet")}
              </p>
              {canAdd ? (
                <p className="mt-1 text-[13px] text-[#5f6368]">
                  {tx("参考サイトや資料のURLを、ここに集めよう", "Collect useful sites and documents here")}
                </p>
              ) : null}
            </div>
          ) : (
            <ul className="space-y-2.5">
              {items.map((item) => {
                const { name, site } = linkDisplay(item);
                const by = item.addedBy ? memberName(item.addedBy) : undefined;
                return (
                  <li key={item.id} className="flex items-stretch overflow-hidden rounded-2xl border border-[#e4e7ea] bg-white">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-3 pr-2 transition hover:bg-zinc-50 active:bg-zinc-100"
                    >
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E3F2FD] text-[#1565C0]"
                        aria-hidden
                      >
                        <Link2 className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 break-words text-[15px] font-bold leading-snug text-[#202124]">
                          {name}
                        </span>
                        <span className="mt-0.5 block truncate text-[12.5px] text-[#5f6368]">
                          {[site, by].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <ExternalLink className="h-4 w-4 shrink-0 text-[#80868b]" aria-label={tx("新しい画面で開く", "Opens in a new tab")} />
                    </a>
                    {canAdd ? (
                      <button
                        type="button"
                        onClick={() => setDeleting(item)}
                        aria-label={tx(`「${name}」を削除`, `Delete “${name}”`)}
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
        </div>
      </div>

      {canAdd ? (
        <div className="shrink-0 border-t border-[#eceef0] bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto w-full max-w-3xl">
            <DuoButton fullWidth onClick={() => setAdding(true)}>
              <span className="inline-flex items-center gap-2">
                <Plus className="h-5 w-5" strokeWidth={2.6} aria-hidden />
                {tx("リンクを追加", "Add a link")}
              </span>
            </DuoButton>
          </div>
        </div>
      ) : null}

      {adding ? <AddLinkSheet onClose={() => setAdding(false)} onAdd={onAdd} /> : null}
      {deleting ? (
        <DeleteLinkSheet item={deleting} onClose={() => setDeleting(null)} onDelete={() => onDelete(deleting.id)} />
      ) : null}
    </>
  );
}

function useEscape(run: () => void) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") run();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [run]);
}

/** 下は保存ボタンだけ。バツで閉じると、入力は保存しない */
function AddLinkSheet({ onClose, onAdd }: { onClose: () => void; onAdd: Props["onAdd"] }) {
  const { tx } = useI18n();
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const urlRef = useRef<HTMLInputElement>(null);
  const close = () => {
    if (!saving) onClose();
  };
  useEscape(close);

  async function paste() {
    setError("");
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) setUrl(text);
    } catch {
      // 貼り付けが許可されないときは、手で貼れるように入力欄へ移す
    }
    urlRef.current?.focus();
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving || !url.trim()) return;
    const normalized = normalizeExternalUrl(url);
    if (!normalized) {
      setError(tx("URLを確認してください（例：https://example.com）", "Check the URL (e.g. https://example.com)"));
      urlRef.current?.focus();
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onAdd(normalized, name.trim());
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("リンクを保存できませんでした", "Couldn’t save the link"));
      setSaving(false);
    }
  }

  return (
    <div className="absolute inset-0 z-[250] flex items-end justify-center bg-black/40 sm:items-center">
      <button
        type="button"
        tabIndex={-1}
        className="absolute inset-0"
        aria-label={tx("閉じる", "Close")}
        // 書きかけのときは、外側に触れただけで消えないようにする
        onClick={() => {
          if (!url.trim() && !name.trim()) close();
        }}
      />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="link-add-title"
        noValidate
        onSubmit={(event) => void save(event)}
        className={sheetClass}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 id="link-add-title" className="text-[17px] font-extrabold text-[#202124]">
            {tx("リンクを追加", "Add a link")}
          </h3>
          <button
            type="button"
            onClick={close}
            disabled={saving}
            aria-label={tx("閉じる", "Close")}
            className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-[#5f6368] hover:bg-zinc-100"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <div className="mt-2 flex items-end gap-2">
          <label className="min-w-0 flex-1 text-[13px] font-bold text-[#3c4043]">
            {tx("URL", "URL")}
            <input
              ref={urlRef}
              autoFocus
              type="text"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setError("");
              }}
              placeholder="https://"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "link-add-error" : undefined}
              className={inputClass}
            />
          </label>
          <button
            type="button"
            onClick={() => void paste()}
            className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-2xl bg-[#f1f3f4] px-3.5 text-[13.5px] font-bold text-[#3c4043] hover:bg-[#e8eaed]"
          >
            <ClipboardPaste className="h-4 w-4" aria-hidden />
            {tx("貼り付け", "Paste")}
          </button>
        </div>
        {error ? (
          <p id="link-add-error" role="alert" className="mt-2 text-[13px] font-semibold text-[#c5221f]">
            {error}
          </p>
        ) : null}

        <label className="mt-4 block text-[13px] font-bold text-[#3c4043]">
          {tx("名前", "Name")} <span className="font-medium text-[#5f6368]">{tx("任意", "Optional")}</span>
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={tx("例：参考にしたサイト", "e.g. Reference site")}
            className={inputClass}
          />
        </label>

        <div className="mt-5">
          <DuoButton type="submit" fullWidth disabled={saving || !url.trim()}>
            {saving ? tx("保存中…", "Saving…") : tx("保存する", "Save")}
          </DuoButton>
        </div>
      </form>
    </div>
  );
}

function DeleteLinkSheet({
  item,
  onClose,
  onDelete,
}: {
  item: IssueWorkFileItem;
  onClose: () => void;
  onDelete: () => Promise<void>;
}) {
  const { tx } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const close = () => {
    if (!busy) onClose();
  };
  useEscape(close);

  async function run() {
    setBusy(true);
    setError("");
    try {
      await onDelete();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : tx("リンクを削除できませんでした", "Couldn’t delete the link"));
      setBusy(false);
    }
  }

  const { name } = linkDisplay(item);
  return (
    <div className="absolute inset-0 z-[250] flex items-end justify-center bg-black/40 sm:items-center">
      <button type="button" tabIndex={-1} className="absolute inset-0" aria-label={tx("閉じる", "Close")} onClick={close} />
      <div className={`${sheetClass} break-words`}>
        {error ? (
          <p role="alert" className="mb-3 text-[13px] font-semibold text-[#c5221f]">
            {error}
          </p>
        ) : null}
        <SheetConfirm
          message={tx(`「${name}」を削除する？`, `Delete “${name}”?`)}
          note={tx("この操作は取り消せません。", "This can’t be undone.")}
          busy={busy}
          confirmLabel={busy ? tx("削除中…", "Deleting…") : tx("削除する", "Delete")}
          cancelLabel={tx("やめる", "Cancel")}
          onConfirm={() => void run()}
          onCancel={close}
        />
      </div>
    </div>
  );
}
