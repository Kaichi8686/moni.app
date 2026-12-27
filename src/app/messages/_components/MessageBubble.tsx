"use client";

import { useState } from "react";
import { differenceInMinutes, format, isSameDay, isSameMinute } from "date-fns";
import { Check, FileText, Trophy } from "lucide-react";
import { MemberAvatarBubble } from "@/components/MemberAvatarBubble";
import { ReadReceipt } from "@/components/messages/ReadReceipt";
import { useLongPress } from "@/hooks/useLongPress";
import { useSwipeReply } from "@/hooks/useSwipeReply";
import { MessageActionSheet } from "@/app/messages/_components/MessageActionSheet";
import { ReactionPicker } from "@/app/messages/_components/ReactionPicker";
import { CollabRequestCard } from "@/app/messages/_components/CollabRequestCard";
import { MissionCard } from "@/app/messages/_components/MissionCard";
import { LinkPreviewCard } from "@/app/messages/_components/LinkPreviewCard";
import { VoiceMessagePlayer } from "@/app/messages/_components/VoiceMessagePlayer";
import { isScheduledMessage, type CardAction } from "@/lib/messages/cardActions";
import { firstUrl, splitLinks } from "@/lib/messages/links";
import { messageSummary } from "@/lib/messages/messageSummary";
import { useI18n } from "@/lib/i18n/I18nProvider";
import type { CollabRequestMetadata, Message, TaskCardMetadata, VoiceMetadata } from "@/lib/types/messages";

type Reader = { id: string; displayName: string; avatarUrl?: string | null };

type Props = {
  message: Message;
  prevMessage?: Message;
  nextMessage?: Message;
  /** グループでは送信者名と既読人数を出す */
  isGroup?: boolean;
  currentUserId: string | null;
  readBy?: Reader[];
  onReply: () => void;
  onReact: (emoji: string) => void;
  onPin: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onTranslate?: () => void;
  onCardAction: (action: CardAction) => Promise<void>;
  onAddMission: () => void;
};

/** 同じ人が5分以内に続けて送ったものは、ひとかたまりに見せる */
function isSameRun(a: Message | undefined, b: Message | undefined): boolean {
  if (!a || !b || a.senderId !== b.senderId) return false;
  const at = new Date(a.createdAt);
  const bt = new Date(b.createdAt);
  return isSameDay(at, bt) && Math.abs(differenceInMinutes(bt, at)) <= 5;
}

/** 自前の枠を持つ中身。吹き出しの色と余白を付けない */
const UNFRAMED = new Set<Message["contentType"]>(["image", "collab_request", "task_card"]);

function ReactionDisplay({
  reactions,
  onToggle,
}: {
  reactions: Message["reactions"];
  onToggle: (emoji: string) => void;
}) {
  const grouped = reactions.reduce<Record<string, number>>((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="relative z-[1] -mt-2 flex flex-wrap gap-1 px-2">
      {Object.entries(grouped).map(([emoji, count]) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onToggle(emoji)}
          className="rounded-full border-2 border-white bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-600"
        >
          {emoji} {count > 1 ? count : ""}
        </button>
      ))}
    </div>
  );
}

export function MessageBubble({
  message,
  prevMessage,
  nextMessage,
  isGroup = false,
  currentUserId,
  readBy = [],
  onReply,
  onReact,
  onPin,
  onEdit,
  onDelete,
  onTranslate,
  onCardAction,
  onAddMission,
}: Props) {
  const { locale, tx } = useI18n();
  const isMine = message.senderId === currentUserId;
  const [showActions, setShowActions] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);

  const startsRun = !isSameRun(prevMessage, message);
  const endsRun = !isSameRun(message, nextMessage);
  // 同じ分に続いたメッセージは最後の1つにだけ時刻を出す
  const showMeta =
    endsRun ||
    !nextMessage ||
    !isSameMinute(new Date(message.createdAt), new Date(nextMessage.createdAt));

  const longPress = useLongPress(() => {
    setShowActions(true);
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(50);
  });

  const swipe = useSwipeReply(onReply);

  const voiceMeta = message.metadata as unknown as VoiceMetadata;
  const framed = message.isDeleted || !UNFRAMED.has(message.contentType);
  const corners = isMine
    ? `${startsRun ? "" : "rounded-tr-[6px]"} ${endsRun ? "" : "rounded-br-[6px]"}`
    : `${startsRun ? "" : "rounded-tl-[6px]"} ${endsRun ? "" : "rounded-bl-[6px]"}`;
  const tone = message.isDeleted
    ? "border border-zinc-200 text-zinc-400"
    : isMine
      ? "bg-[#FFE3BF] text-zinc-900"
      : "bg-zinc-100 text-zinc-900";
  const isSchedule =
    message.contentType === "text" && !message.isDeleted && isScheduledMessage(message.metadata, message.scheduledAt);
  const scheduleDone = message.metadata.done === true;
  const [savingDone, setSavingDone] = useState(false);
  const toggleDone = async () => {
    setSavingDone(true);
    await onCardAction({ type: "schedule_toggle" });
    setSavingDone(false);
  };
  const previewUrl = message.contentType === "text" && !message.isDeleted ? firstUrl(message.content ?? "") : null;
  const pressHandlers = message.isDeleted ? {} : longPress;
  const swipeHandlers = message.isDeleted ? {} : swipe;

  return (
    <div
      className={`flex items-end gap-2 ${startsRun || message.replyTo ? "mt-3" : framed ? "mt-0.5" : "mt-2"} ${isMine ? "flex-row-reverse" : "flex-row"}`}
      {...swipeHandlers}
    >
      {!isMine ? (
        <div className="h-8 w-8 shrink-0">
          {endsRun ? (
            <MemberAvatarBubble
              userId={message.sender.id}
              name={message.sender.displayName}
              avatarUrl={message.sender.avatarUrl}
              size="sm"
              className="!h-8 !w-8 !text-xs !shadow-none !ring-0"
            />
          ) : null}
        </div>
      ) : null}

      <div className={`flex min-w-0 flex-1 flex-col ${isMine ? "items-end" : "items-start"}`}>
        {isGroup && startsRun && !isMine ? (
          <span className="mb-1 max-w-full truncate pl-3 text-xs text-zinc-500">{message.sender.displayName}</span>
        ) : null}

        {message.replyTo && !message.isDeleted ? (
          <div
            className={`mb-1 max-w-[75%] text-xs text-zinc-500 ${
              isMine ? "border-r-2 pr-2.5 text-right" : "ml-1 border-l-2 pl-2.5"
            } border-zinc-300`}
          >
            <p className="truncate font-medium">{message.replyTo.sender?.displayName}</p>
            <p className="truncate">{messageSummary(message.replyTo, locale)}</p>
          </div>
        ) : null}

        <div className={`flex max-w-full items-end gap-1.5 ${isMine ? "flex-row-reverse" : "flex-row"}`}>
          <div
            {...pressHandlers}
            className={`min-w-0 max-w-[17rem] select-none overflow-hidden rounded-[20px] sm:max-w-[21rem] ${corners} ${
              framed ? `px-3.5 py-2 ${tone}` : ""
            }`}
          >
            {message.isDeleted ? (
              <p className="text-sm">{tx("メッセージを取り消しました", "Message unsent")}</p>
            ) : (
              <>
                {message.contentType === "text" ? (
                  <p className="whitespace-pre-wrap text-[15px] leading-[1.45] [overflow-wrap:anywhere]">
                    {splitLinks(message.content ?? "").map((part, i) =>
                      part.href ? (
                        <a
                          key={i}
                          href={part.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline underline-offset-2"
                        >
                          {part.text}
                        </a>
                      ) : (
                        part.text
                      ),
                    )}
                  </p>
                ) : null}
                {message.contentType === "image" && typeof message.metadata.url === "string" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={message.metadata.url} alt={tx("写真", "Photo")} className="block max-h-80 max-w-full object-cover" />
                ) : null}
                {message.contentType === "voice" && typeof voiceMeta.url === "string" ? (
                  <VoiceMessagePlayer
                    url={voiceMeta.url}
                    duration={voiceMeta.duration_seconds ?? 0}
                    waveform={voiceMeta.waveform ?? []}
                    isMine={isMine}
                  />
                ) : null}
                {message.contentType === "file" && typeof message.metadata.url === "string" ? (
                  <a
                    href={message.metadata.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 py-0.5 text-[15px]"
                  >
                    <FileText className="h-5 w-5 shrink-0" aria-hidden />
                    <span className="min-w-0 truncate">
                      {(message.metadata.filename as string) || tx("ファイル", "File")}
                    </span>
                  </a>
                ) : null}
                {message.contentType === "collab_request" ? (
                  <CollabRequestCard
                    metadata={message.metadata as unknown as CollabRequestMetadata}
                    isMine={isMine}
                    isGroup={isGroup}
                    currentUserId={currentUserId}
                    onAction={onCardAction}
                    onAsk={onReply}
                  />
                ) : null}
                {message.contentType === "task_card" ? (
                  <MissionCard
                    metadata={message.metadata as unknown as TaskCardMetadata}
                    onAction={onCardAction}
                    onAddToProject={onAddMission}
                  />
                ) : null}
                {message.contentType === "milestone_share" ? (
                  <p className="flex items-center gap-2 text-[15px]">
                    <Trophy className="h-5 w-5 shrink-0" aria-hidden />
                    {(message.metadata.title as string) || tx("実績をシェア", "Share a milestone")}
                  </p>
                ) : null}
              </>
            )}
          </div>

          {showMeta || message.isEdited ? (
            <div
              className={`flex shrink-0 flex-col pb-0.5 text-[11px] leading-[1.3] tabular-nums text-zinc-400 ${
                isMine ? "items-end" : "items-start"
              }`}
            >
              {message.isEdited && !message.isDeleted ? <span>{tx("編集済み", "Edited")}</span> : null}
              {showMeta ? (
                <>
                  {isMine && !message.isDeleted ? <ReadReceipt readers={readBy} showCount={isGroup} /> : null}
                  <span>{format(new Date(message.createdAt), "H:mm")}</span>
                </>
              ) : null}
            </div>
          ) : null}
        </div>

        {previewUrl ? <LinkPreviewCard key={previewUrl} url={previewUrl} pressHandlers={pressHandlers} /> : null}

        {message.reactions.length > 0 && !message.isDeleted ? (
          <ReactionDisplay reactions={message.reactions} onToggle={onReact} />
        ) : null}

        {isSchedule ? (
          <button
            type="button"
            role="checkbox"
            aria-checked={scheduleDone}
            aria-label={tx("予定を完了にする", "Mark this plan as done")}
            disabled={savingDone}
            onClick={() => void toggleDone()}
            className="flex min-h-11 max-w-full items-center gap-2 px-2 text-[13px] font-semibold active:opacity-60"
          >
            <span
              aria-hidden
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                scheduleDone ? "border-[#FF9600] bg-[#FF9600] text-zinc-950" : "border-zinc-300 bg-white"
              }`}
            >
              {scheduleDone ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
            </span>
            <span className={`truncate ${scheduleDone ? "text-emerald-700" : "text-[#B85C00]"}`}>
              {scheduleDone
                ? typeof message.metadata.done_by_name === "string"
                  ? tx(`${message.metadata.done_by_name}が完了しました`, `Done by ${message.metadata.done_by_name}`)
                  : tx("完了しました", "Done")
                : tx("完了にする", "Mark as done")}
            </span>
          </button>
        ) : null}
      </div>

      {showActions ? (
        <MessageActionSheet
          message={message}
          isMine={isMine}
          onReply={onReply}
          onReact={onReact}
          onMoreReactions={() => {
            setShowActions(false);
            setShowReactionPicker(true);
          }}
          onPin={onPin}
          onEdit={onEdit}
          onDelete={onDelete}
          onTranslate={onTranslate}
          onClose={() => setShowActions(false)}
        />
      ) : null}

      {showReactionPicker ? (
        <ReactionPicker
          onSelect={(emoji) => {
            onReact(emoji);
            setShowReactionPicker(false);
          }}
          onClose={() => setShowReactionPicker(false)}
        />
      ) : null}
    </div>
  );
}
