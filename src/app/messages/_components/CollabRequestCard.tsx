"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, UserPlus } from "lucide-react";
import { collabResponseOf, parseDeadline, type CardAction } from "@/lib/messages/cardActions";
import { formatDeadline } from "@/lib/messages/formatTime";
import type { CollabRequestMetadata } from "@/lib/types/messages";
import { useI18n } from "@/lib/i18n/I18nProvider";

type Props = {
  metadata: CollabRequestMetadata;
  isMine: boolean;
  isGroup: boolean;
  currentUserId: string | null;
  onAction: (action: CardAction) => Promise<void>;
  onAsk: () => void;
};

export function CollabRequestCard({ metadata, isMine, isGroup, currentUserId, onAction, onAsk }: Props) {
  const { locale, tx } = useI18n();
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => new Date());
  const act = async (action: CardAction) => {
    if (busy) return;
    setBusy(true);
    await onAction(action);
    setBusy(false);
  };

  const mine = isMine ? null : collabResponseOf(metadata, currentUserId, !isGroup);
  const withdrawn = metadata.status === "withdrawn";
  const deadline = parseDeadline(metadata.reply_by);
  const expired = Boolean(deadline && deadline < now);
  const answers = Object.values(metadata.responses ?? {});
  const accepted = answers.filter((a) => a === "accepted").length;

  const rows = [
    [tx("プロジェクト", "Project"), metadata.project_name],
    [tx("役割", "Role"), metadata.skill_needed],
    [tx("期間", "Duration"), [metadata.duration, metadata.weekly_time].filter(Boolean).join(" / ")],
    [tx("お礼", "In return"), metadata.compensation],
    [tx("返事の期限", "Reply by"), metadata.reply_by ? formatDeadline(metadata.reply_by, locale) : ""],
  ].filter(([, value]) => value);

  const status = (() => {
    if (withdrawn) return tx("依頼は取り下げられました", "Request withdrawn");
    if (mine === "accepted") return tx("承諾しました", "You accepted");
    if (mine === "declined") return tx("お断りしました", "You declined");
    if (isMine && isGroup && answers.length)
      return tx(`承諾 ${accepted}人・辞退 ${answers.length - accepted}人`, `${accepted} accepted, ${answers.length - accepted} declined`);
    if (isMine && metadata.status === "accepted") return tx("承諾されました", "Accepted");
    if (isMine && metadata.status === "declined") return tx("今回は見送りになりました", "Declined");
    if (expired) return tx("返事の期限が過ぎました", "Reply deadline passed");
    return isMine ? tx("返事を待っています", "Waiting for a reply") : null;
  })();
  const good = !withdrawn && (mine === "accepted" || (isMine && (metadata.status === "accepted" || accepted > 0)));
  const canRespond = !isMine && !withdrawn && !mine && !expired;
  const canWithdraw = isMine && !withdrawn && metadata.status === "pending";

  return (
    <div className="w-[17rem] max-w-full overflow-hidden rounded-[20px] border border-zinc-200 bg-white text-zinc-900">
      <div className="px-4 pb-3 pt-3.5">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-violet-600">
          <UserPlus className="h-4 w-4" aria-hidden />
          {tx("コラボ依頼", "Collab request")}
        </p>
        <p className="mt-1.5 text-base font-bold leading-snug [overflow-wrap:anywhere]">{metadata.title}</p>
        {metadata.message ? (
          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-zinc-600 [overflow-wrap:anywhere]">
            {metadata.message}
          </p>
        ) : null}
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[13px]">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-zinc-400">{label}</dt>
              <dd className="[overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
        {status ? (
          <p className={`mt-3 flex items-center gap-1 text-sm font-semibold ${good ? "text-emerald-700" : "text-zinc-500"}`}>
            {good ? <Check className="h-4 w-4" aria-hidden /> : null}
            {status}
          </p>
        ) : null}
        {canRespond && metadata.project_id && metadata.project_name ? (
          <p className="mt-3 text-xs text-zinc-500">
            {tx("承諾するとプロジェクトに参加します", "Accepting adds you to the project")}
          </p>
        ) : null}
      </div>
      {canRespond ? (
        <div className="px-3 pb-2">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void act({ type: "collab_respond", status: "declined" })}
              className="h-11 flex-1 rounded-xl bg-zinc-100 text-sm font-semibold active:bg-zinc-200 disabled:opacity-50"
            >
              {tx("断る", "Decline")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void act({ type: "collab_respond", status: "accepted" })}
              className="h-11 flex-1 rounded-xl bg-violet-600 text-sm font-semibold text-white active:bg-violet-700 disabled:opacity-50"
            >
              {tx("承諾する", "Accept")}
            </button>
          </div>
          <button type="button" onClick={onAsk} className="h-10 w-full text-sm font-medium text-zinc-600">
            {tx("返事の前に質問する", "Ask a question first")}
          </button>
        </div>
      ) : null}
      {canWithdraw ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (window.confirm(tx("この依頼を取り下げますか？", "Withdraw this request?"))) void act({ type: "collab_withdraw" });
          }}
          className="h-11 w-full border-t border-zinc-100 text-sm font-medium text-zinc-600 active:bg-zinc-50 disabled:opacity-50"
        >
          {tx("依頼を取り下げる", "Withdraw request")}
        </button>
      ) : null}
      {good && metadata.project_id ? (
        <Link
          href={`/projects/${metadata.project_id}/overview`}
          className="flex h-11 items-center justify-center border-t border-zinc-100 text-sm font-semibold text-violet-600 active:bg-zinc-50"
        >
          {tx("プロジェクトを開く", "Open project")}
        </Link>
      ) : null}
    </div>
  );
}
