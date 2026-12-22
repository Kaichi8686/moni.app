"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent } from "react";
import {
  Calendar,
  CheckCircle,
  ImageIcon,
  Paperclip,
  Plus,
  SendHorizontal,
  Sparkles,
  Trophy,
  UserPlus,
} from "lucide-react";
import { AIAssistSheet } from "@/app/messages/_components/AIAssistSheet";
import { CollabRequestModal } from "@/app/messages/_components/CollabRequestModal";
import { ScheduleSendModal } from "@/app/messages/_components/ScheduleSendModal";
import { TaskCreateModal } from "@/app/messages/_components/TaskCreateModal";
import { VoiceRecordButton } from "@/app/messages/_components/VoiceRecorder";
import { sendMessage } from "@/lib/messages/api";
import {
  bindTypingChannel,
  broadcastTyping,
  clearTyping,
  unbindTypingChannel,
} from "@/lib/messages/typing";
import { uploadMessageFile, uploadMessageImage, uploadMessageVoice } from "@/lib/messages/upload";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { supabase } from "@/lib/supabase";
import type { CollabRequestMetadata, Message, TaskCardMetadata } from "@/lib/types/messages";

type Props = {
  conversationId: string;
  senderId: string;
  senderName: string;
  replyTo: Message | null;
  chatContext?: string;
  onSent: (message: Message) => void;
  onSendComplete: () => void;
  onScheduled?: () => void;
};

export function MessageInput({
  conversationId,
  senderId,
  senderName,
  replyTo,
  chatContext,
  onSent,
  onSendComplete,
  onScheduled,
}: Props) {
  const { tx } = useI18n();
  const [text, setText] = useState("");
  const [showExtras, setShowExtras] = useState(false);
  const [sending, setSending] = useState(false);
  const [showCollab, setShowCollab] = useState(false);
  const [showTask, setShowTask] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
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

  const insert = async (
    params: Parameters<typeof sendMessage>[1],
    opts?: { scheduled?: boolean },
  ): Promise<boolean> => {
    if (!supabase || sending) return false;
    setSending(true);
    clearTyping();
    const msg = await sendMessage(supabase, params);
    setSending(false);
    if (msg) {
      onSent(msg);
      onSendComplete();
    } else if (opts?.scheduled) {
      onScheduled?.();
      onSendComplete();
    }
    return Boolean(msg);
  };

  const handleSend = async (scheduledAt?: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    // 送信した瞬間に欄を空ける。失敗したら書いた内容を戻す
    if (!scheduledAt) setText("");
    const sent = await insert(
      {
        conversationId,
        senderId,
        content: trimmed,
        replyToId: replyTo?.id,
        scheduledAt,
      },
      { scheduled: Boolean(scheduledAt) },
    );
    if (!scheduledAt && !sent) {
      setText((current) => current || trimmed);
      alert(tx("送信に失敗しました", "Failed to send"));
    }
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

  const shareMilestone = () =>
    void insert({
      conversationId,
      senderId,
      contentType: "milestone_share",
      metadata: {
        title: tx("マイルストーン達成！", "Milestone achieved!"),
        type: "badge",
        milestone_id: "local",
        achieved_at: new Date().toISOString(),
      },
      replyToId: replyTo?.id,
    });

  const extras = [
    { id: "file", icon: Paperclip, label: tx("ファイル", "File") },
    { id: "collab", icon: UserPlus, label: tx("コラボ依頼", "Collab request") },
    { id: "task", icon: CheckCircle, label: tx("タスク作成", "Create task") },
    { id: "milestone", icon: Trophy, label: tx("実績シェア", "Share milestone") },
    { id: "schedule", icon: Calendar, label: tx("予定送信", "Schedule send") },
    { id: "ai", icon: Sparkles, label: tx("AI文章補助", "AI writing help") },
  ] as const;

  const runExtra = (id: (typeof extras)[number]["id"]) => {
    setShowExtras(false);
    if (id === "file") fileRef.current?.click();
    else if (id === "collab") setShowCollab(true);
    else if (id === "task") setShowTask(true);
    else if (id === "milestone") shareMilestone();
    else if (id === "schedule") setShowSchedule(true);
    else setShowAi(true);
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
          onClose={() => setShowTask(false)}
          onSubmit={(metadata: TaskCardMetadata) => {
            setShowTask(false);
            void insert({
              conversationId,
              senderId,
              contentType: "task_card",
              metadata: metadata as unknown as Record<string, unknown>,
              replyToId: replyTo?.id,
            });
          }}
        />
      ) : null}
      {showAi ? (
        <AIAssistSheet
          draft={text}
          context={chatContext}
          onClose={() => setShowAi(false)}
          onApply={(t) => setText(t)}
        />
      ) : null}
      {showSchedule ? (
        <ScheduleSendModal
          onClose={() => setShowSchedule(false)}
          onSchedule={(iso) => {
            setShowSchedule(false);
            void handleSend(iso);
          }}
        />
      ) : null}
    </div>
  );
}
