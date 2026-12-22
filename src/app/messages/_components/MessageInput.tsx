"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from "react";
import {
  Calendar,
  CheckCircle,
  Clock,
  ImageIcon,
  Paperclip,
  Plus,
  SendHorizontal,
  UserPlus,
} from "lucide-react";
import { CollabRequestModal } from "@/app/messages/_components/CollabRequestModal";
import { ScheduleSendModal } from "@/app/messages/_components/ScheduleSendModal";
import { TaskCreateModal } from "@/app/messages/_components/TaskCreateModal";
import { VoiceRecordButton } from "@/app/messages/_components/VoiceRecorder";
import { sendMessage } from "@/lib/messages/api";
import { createProjectTask, deleteProjectTask } from "@/lib/messages/projectTask";
import {
  cancelScheduled,
  fetchScheduledMessages,
  rescheduleMessage,
  scheduleMessage,
  sendScheduledNow,
  type ScheduledMessage,
} from "@/lib/messages/scheduled";
import {
  bindTypingChannel,
  broadcastTyping,
  clearTyping,
  unbindTypingChannel,
} from "@/lib/messages/typing";
import { uploadMessageFile, uploadMessageImage, uploadMessageVoice } from "@/lib/messages/upload";
import { formatDeadline } from "@/lib/messages/formatTime";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { supabase } from "@/lib/supabase";
import type { CollabRequestMetadata, Message, TaskCardMetadata } from "@/lib/types/messages";

type Props = {
  conversationId: string;
  senderId: string;
  senderName: string;
  replyTo: Message | null;
  projectId?: string | null;
  onSent: (message: Message) => void;
  onSendComplete: () => void;
  /** 予約をその場で送ったとき、会話を読み直す */
  onRefresh: () => void;
};

export function MessageInput({
  conversationId,
  senderId,
  senderName,
  replyTo,
  projectId,
  onSent,
  onSendComplete,
  onRefresh,
}: Props) {
  const { locale, tx } = useI18n();
  const [text, setText] = useState("");
  const [showExtras, setShowExtras] = useState(false);
  const [sending, setSending] = useState(false);
  const [showCollab, setShowCollab] = useState(false);
  const [showTask, setShowTask] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [scheduled, setScheduled] = useState<ScheduledMessage[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // 入力した行数に合わせて欄を伸ばす（上限は CSS の max-height）
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  useEffect(() => {
    if (!supabase) return;
    bindTypingChannel(supabase, conversationId, senderId, senderName);
    return () => unbindTypingChannel();
  }, [conversationId, senderId, senderName]);

  const loadScheduled = useCallback(async () => {
    if (!supabase) return;
    setScheduled(await fetchScheduledMessages(supabase, conversationId, senderId));
  }, [conversationId, senderId]);

  useEffect(() => {
    queueMicrotask(() => void loadScheduled());
  }, [loadScheduled]);

  // 次の予約時刻が来たら、予約中の表示を消して会話に出す
  const nextAt = scheduled[0]?.scheduledAt;
  useEffect(() => {
    if (!nextAt) return;
    const wait = new Date(nextAt).getTime() - Date.now() + 1000;
    // setTimeout は約24.8日を超えると即時発火する
    if (wait > 2 ** 31 - 1) return;
    const timer = window.setTimeout(() => {
      void loadScheduled();
      onRefresh();
    }, Math.max(wait, 1000));
    return () => window.clearTimeout(timer);
  }, [nextAt, loadScheduled, onRefresh]);

  const insert = async (
    params: Parameters<typeof sendMessage>[1],
  ): Promise<boolean> => {
    if (!supabase || sending) return false;
    setSending(true);
    clearTyping();
    const msg = await sendMessage(supabase, params);
    setSending(false);
    if (msg) {
      onSent(msg);
      onSendComplete();
    }
    return Boolean(msg);
  };

  const handleSend = async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    // 送信した瞬間に欄を空ける。失敗したら書いた内容を戻す
    setText("");
    const sent = await insert({ conversationId, senderId, content: trimmed, replyToId: replyTo?.id });
    if (!sent) {
      setText((current) => current || trimmed);
      alert(tx("送信に失敗しました", "Failed to send"));
    }
  };

  const sendTask = async (metadata: TaskCardMetadata): Promise<string | null> => {
    if (!supabase) return tx("送信に失敗しました", "Failed to send");
    let taskId: string | undefined;
    if (metadata.project_id) {
      const created = await createProjectTask(supabase, metadata.project_id, metadata);
      if (!created.ok) return tx("プロジェクトに登録できませんでした", "Could not add to the project");
      taskId = created.id;
    }
    const sent = await insert({
      conversationId,
      senderId,
      contentType: "task_card",
      metadata: { ...metadata, task_id: taskId },
      replyToId: replyTo?.id,
    });
    if (sent) {
      setShowTask(false);
      return null;
    }
    // カードが送れなかったのに、プロジェクトにだけ残るのを防ぐ
    if (taskId) await deleteProjectTask(supabase, taskId);
    return tx("送信に失敗しました", "Failed to send");
  };

  const schedule = async (content: string, iso: string, editingId: string | null): Promise<string | null> => {
    if (!supabase) return tx("予約に失敗しました", "Failed to schedule");
    const ok = editingId
      ? await rescheduleMessage(supabase, editingId, content, iso)
      : await scheduleMessage(supabase, {
          conversationId,
          senderId,
          content,
          replyToId: replyTo?.id,
          scheduledAt: iso,
        });
    await loadScheduled();
    if (!ok) return tx("予約に失敗しました", "Failed to schedule");
    if (!editingId) {
      setText("");
      onSendComplete();
    }
    return null;
  };

  const changeScheduled = async (change: typeof sendScheduledNow, id: string): Promise<string | null> => {
    const ok = supabase ? await change(supabase, id) : false;
    await loadScheduled();
    onRefresh();
    return ok ? null : tx("変更できませんでした。すでに送信された可能性があります", "Couldn't change it. It may already be sent");
  };

  const sendVoice = async (blob: Blob, duration: number, waveform: number[]) => {
    if (!supabase) return;
    try {
      const url = await uploadMessageVoice(supabase, senderId, conversationId, blob);
      await insert({
        conversationId,
        senderId,
        contentType: "voice",
        metadata: { url, duration_seconds: duration, waveform },
        replyToId: replyTo?.id,
      });
    } catch (e) {
      alert(e instanceof Error ? e.message : tx("送信に失敗しました", "Failed to send"));
    }
  };

  const onFilePicked = async (file: File | undefined) => {
    if (!file || !supabase) return;
    try {
      if (file.type.startsWith("image/")) {
        const { url, width, height } = await uploadMessageImage(
          supabase,
          senderId,
          conversationId,
          file,
        );
        await insert({
          conversationId,
          senderId,
          contentType: "image",
          metadata: { url, width, height },
          replyToId: replyTo?.id,
        });
        return;
      }
      const meta = await uploadMessageFile(supabase, senderId, conversationId, file);
      await insert({
        conversationId,
        senderId,
        content: meta.filename,
        contentType: "file",
        metadata: meta,
        replyToId: replyTo?.id,
      });
    } catch (e) {
      alert(e instanceof Error ? e.message : tx("ファイル送信に失敗", "Failed to send file"));
    }
  };

  const extras = [
    { id: "file", icon: Paperclip, label: tx("ファイル", "File") },
    { id: "collab", icon: UserPlus, label: tx("コラボ依頼", "Collab request") },
    { id: "task", icon: CheckCircle, label: tx("タスク", "Task") },
    { id: "schedule", icon: Calendar, label: tx("予定送信", "Schedule send") },
  ] as const;

  const runExtra = (id: (typeof extras)[number]["id"]) => {
    setShowExtras(false);
    if (id === "file") fileRef.current?.click();
    else if (id === "collab") setShowCollab(true);
    else if (id === "task") setShowTask(true);
    else setShowSchedule(true);
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = "";
    void onFilePicked(picked);
  };

  const iconButton =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-900 active:bg-zinc-100";

  return (
    <div className="shrink-0 border-t border-zinc-100 bg-white px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
      <input ref={fileRef} type="file" accept="image/*,*/*" className="hidden" onChange={onPick} />
      <input ref={imageRef} type="file" accept="image/*" className="hidden" onChange={onPick} />

      {scheduled.length > 0 ? (
        <button
          type="button"
          onClick={() => setShowSchedule(true)}
          className="mb-1 flex h-10 w-full items-center gap-2 rounded-xl px-2 text-left text-[13px] text-zinc-600 active:bg-zinc-100"
        >
          <Clock className="h-4 w-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            {tx(`予約中 ${scheduled.length}件`, `${scheduled.length} scheduled`)}
            {tx("・次は ", " · next ")}
            {formatDeadline(scheduled[0].scheduledAt, locale)}
          </span>
          <span className="shrink-0 font-semibold text-violet-600">{tx("見る", "View")}</span>
        </button>
      ) : null}

      <div className="flex items-end gap-0.5">
        <button
          type="button"
          onClick={() => setShowExtras((v) => !v)}
          className={iconButton}
          aria-label={tx("その他の機能", "More")}
          aria-expanded={showExtras}
        >
          <Plus className={`h-7 w-7 transition-transform ${showExtras ? "rotate-45" : ""}`} strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => imageRef.current?.click()}
          className={iconButton}
          aria-label={tx("写真を送る", "Send a photo")}
        >
          <ImageIcon className="h-6 w-6" strokeWidth={1.75} />
        </button>
        <textarea
          ref={textRef}
          value={text}
          onChange={(e) => {
            const next = e.target.value;
            setText(next);
            if (next.trim()) broadcastTyping(senderName);
            else clearTyping();
          }}
          onFocus={() => setShowExtras(false)}
          onBlur={() => clearTyping()}
          onKeyDown={(e) => {
            // 変換確定の Enter では送らない。スマホの Enter は改行にする
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
            if (window.matchMedia("(pointer: coarse)").matches) return;
            e.preventDefault();
            void handleSend();
          }}
          placeholder={tx("メッセージ", "Message")}
          aria-label={tx("メッセージを入力", "Type a message")}
          className="mx-1 block max-h-[136px] min-h-10 min-w-0 flex-1 resize-none overflow-y-auto rounded-[20px] bg-zinc-100 px-4 py-2 text-base leading-6 text-zinc-900 outline-none placeholder:text-zinc-400"
          rows={1}
        />
        {text.trim() ? (
          <button
            type="button"
            // フォーカスを奪わず、送信後もキーボードを開いたままにする
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => void handleSend()}
            disabled={sending}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-600 text-white active:bg-violet-700 disabled:opacity-50"
            aria-label={tx("送信", "Send")}
          >
            <SendHorizontal className="h-5 w-5" />
          </button>
        ) : (
          <VoiceRecordButton onStop={(blob, duration, waveform) => void sendVoice(blob, duration, waveform)} />
        )}
      </div>

      {showExtras ? (
        <div className="grid grid-cols-4 gap-y-4 px-1 pb-3 pt-5">
          {extras.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => runExtra(item.id)}
              className="flex flex-col items-center gap-1.5 active:opacity-60"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-100 text-zinc-900">
                <item.icon className="h-6 w-6" strokeWidth={1.75} />
              </span>
              <span className="text-xs text-zinc-600">{item.label}</span>
            </button>
          ))}
        </div>
      ) : null}

      {showCollab ? (
        <CollabRequestModal
          userId={senderId}
          onClose={() => setShowCollab(false)}
          onSubmit={(metadata: CollabRequestMetadata) => {
            setShowCollab(false);
            void insert({
              conversationId,
              senderId,
              contentType: "collab_request",
              metadata: metadata as unknown as Record<string, unknown>,
              replyToId: replyTo?.id,
            });
          }}
        />
      ) : null}
      {showTask ? (
        <TaskCreateModal
          conversationId={conversationId}
          userId={senderId}
          defaultProjectId={projectId}
          onClose={() => setShowTask(false)}
          onSubmit={sendTask}
        />
      ) : null}
      {showSchedule ? (
        <ScheduleSendModal
          draft={text}
          scheduled={scheduled}
          onClose={() => setShowSchedule(false)}
          onSchedule={schedule}
          onSendNow={(id) => changeScheduled(sendScheduledNow, id)}
          onCancel={(id) => changeScheduled(cancelScheduled, id)}
        />
      ) : null}
    </div>
  );
}
