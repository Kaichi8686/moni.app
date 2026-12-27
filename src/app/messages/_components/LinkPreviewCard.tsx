"use client";

import { useEffect, useState, type HTMLAttributes } from "react";
import type { LinkPreview } from "@/lib/linkPreview/types";
import { supabase } from "@/lib/supabase";

const loaded = new Map<string, Promise<LinkPreview | null>>();

function fetchPreview(url: string): Promise<LinkPreview | null> {
  const known = loaded.get(url);
  if (known) return known;
  const task = (async () => {
    const { data } = (await supabase?.auth.getSession()) ?? { data: null };
    const token = data?.session?.access_token;
    if (!token) return null;
    const res = await fetch(`/api/link-preview?url=${encodeURIComponent(url)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.ok ? ((await res.json()) as { preview: LinkPreview | null }).preview : null;
  })().catch(() => null);
  loaded.set(url, task);
  // 一時的な失敗を覚え続けない
  void task.then((preview) => {
    if (!preview) loaded.delete(url);
  });
  return task;
}

type Props = { url: string; pressHandlers: HTMLAttributes<HTMLElement> };

/** リンクの下に出す、写真とタイトル。読めないページでは何も出さない */
export function LinkPreviewCard({ url, pressHandlers }: Props) {
  const [preview, setPreview] = useState<LinkPreview | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchPreview(url).then((result) => {
      if (!cancelled) setPreview(result);
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (!preview) return null;
  return (
    <a
      {...pressHandlers}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-1 block w-[17rem] max-w-full select-none overflow-hidden rounded-[20px] border border-zinc-200 bg-white text-zinc-900 active:bg-zinc-50"
    >
      {preview.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview.image} alt="" className="block aspect-[1.91/1] w-full bg-zinc-100 object-cover" />
      ) : null}
      <span className="block px-3.5 py-2.5">
        <span className="line-clamp-2 text-sm font-semibold leading-snug [overflow-wrap:anywhere]">{preview.title}</span>
        <span className="mt-0.5 block truncate text-xs text-zinc-500">{preview.siteName}</span>
      </span>
    </a>
  );
}
