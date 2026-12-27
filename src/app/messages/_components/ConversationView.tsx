"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { isSameDay } from "date-fns";
import { ConversationAvatar } from "@/app/messages/_components/ConversationAvatar";
import { ConversationHeader } from "@/app/messages/_components/ConversationHeader";
import { DmSharedSpacePanel } from "@/app/messages/_components/DmSharedSpacePanel";
import { MessageBubble } from "@/app/messages/_components/MessageBubble";
import { MessageInput } from "@/app/messages/_components/MessageInput";
import { PinnedMessages } from "@/app/messages/_components/PinnedMessages";
import { ReplyPreview } from "@/app/messages/_components/ReplyPreview";
import { TypingIndicator } from "@/components/messages/TypingIndicator";
import { GroupInfoPanel } from "@/app/messages/_components/GroupInfoPanel";
import {
  editMessageText,
  fetchConversationHeader,
  fetchConversationMessages,
  fetchMemberReadMap,
  fetchPinnedMessages,
  markConversationRead,
  pinMessage,
  softDeleteMessage,
  toggleReaction,
} from "@/lib/messages/api";
import { applyCardAction, isScheduledMessage, type CardAction } from "@/lib/messages/cardActions";
import { addMissionToProject, removeProjectMission } from "@/lib/messages/chatMission";
import { MissionModal } from "@/app/messages/_components/MissionModal";
import { runCardAction } from "@/lib/messages/runCardAction";
import { formatDayDivider } from "@/lib/messages/formatTime";
import { profileToSender } from "@/lib/messages/mappers";
import { ensureRealtimeAuth } from "@/lib/messages/ensureRealtimeAuth";
import { clearMailProjectScope, isProjectId, writeMailProjectScope } from "@/lib/messages/mailScope";
import { markDirectConversationOpened } from "@/lib/messages/openedDirectConversations";
import { closeProjectCluster, openProjectCluster } from "@/lib/navigation/projectCluster";
import { supabase } from "@/lib/supabase";
import { useI18n } from "@/lib/i18n/I18nProvider";
import { ConversationSkeleton } from "@/components/ui/Skeleton";
import type { Message, MessageSender, TaskCardMetadata } from "@/lib/types/messages";

type Props = { conversationId: string };

export function ConversationView({ conversationId }: Props) {
  const { locale, tx } = useI18n();
  const searchParams = useSearchParams();
  const projectParam = searchParams.get("project");
  const scopeProjectId = isProjectId(projectParam) ? projectParam : null;

  useEffect(() => {
    if (isProjectId(projectParam)) {
      writeMailProjectScope(projectParam);
      openProjectCluster();
      return;
    }
    // URL に project が無い会話はプロフィール側。古い session scope を残さない
    clearMailProjectScope();
    closeProjectCluster();
  }, [projectParam]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [pinnedMessages, setPinnedMessages] = useState<Message[]>([]);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [myDisplayName, setMyDisplayName] = useState("");
  const [header, setHeader] = useState<{
    title: string;
    subtitle?: string;
    type?: string;
    id?: string;
    otherUser?: MessageSender;
    projectId?: string | null;
    iconEmoji?: string | null;
    thumbnailUrl?: string | null;
    chrome?: "messages" | "login" | "chat";
  } | null>(null);
  const [readMap, setReadMap] = useState<Map<string, string>>(new Map());
  const [readerProfiles, setReaderProfiles] = useState<
    Map<string, { id: string; displayName: string; avatarUrl?: string | null }>
  >(new Map());
  const [showGroupInfo, setShowGroupInfo] = useState(false);
  const [showDmSpace, setShowDmSpace] = useState(false);
  /** ミッションタブに入れようとしているカード */
  const [missionTarget, setMissionTarget] = useState<Message | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, []);

  // 入力欄やメニューで表示域が縮んでも、リンクの写真があとから出て伸びても、最下部を見ていたなら最新を見せ続ける
  const atBottomRef = useRef(true);
  const lastTopRef = useRef(0);
  const threadReady = Boolean(header && userId);
  useEffect(() => {
    const el = scrollRef.current;
    if (!threadReady || !el) return;
    const observer = new ResizeObserver(() => {
      if (atBottomRef.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    if (threadRef.current) observer.observe(threadRef.current);
    return () => observer.disconnect();
  }, [threadReady]);

  const lastMessageIdRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase) {
      setHeader({ title: "", chrome: "messages" });
      return;
    }
    try {
      const { data: session } = await supabase.auth.getSession();
      const uid = session.session?.user.id ?? null;
      setUserId(uid);
      if (!uid) {
        setHeader({ title: "", chrome: "login" });
        return;
      }

      const { data: myProfile } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .eq("id", uid)
        .maybeSingle();
      if (myProfile) {
        setMyDisplayName(profileToSender(myProfile).displayName);
      }

      // 未読のプロジェクト会話などで membership が薄い場合に再参加を試みる
      try {
        await supabase
          .from("conversation_members")
          .upsert(
            { conversation_id: conversationId, user_id: uid, role: "member" },
            { onConflict: "conversation_id,user_id", ignoreDuplicates: true },
          );
      } catch (joinErr) {
        console.warn("ConversationView ensure membership", joinErr);
      }

      const [msgs, pinned, head] = await Promise.all([
        fetchConversationMessages(supabase, conversationId),
        fetchPinnedMessages(supabase, conversationId),
        fetchConversationHeader(supabase, conversationId, uid),
      ]);
      setMessages(msgs);
      setPinnedMessages(pinned);
      if (!head) {
        // ヘッダー取得失敗でも会話自体は開けるようにする
        setHeader({
          title: tx("グループチャット", "Group chat"),
          type: "project",
          id: conversationId,
        });
      } else {
        setHeader(head);
        if (head.type === "direct") {
          markDirectConversationOpened(conversationId);
        }
      }
      try {
        const reads = await fetchMemberReadMap(supabase, conversationId);
        setReadMap(reads);
        const readerIds = [...reads.keys()].filter((id) => id !== uid);
        if (readerIds.length) {
          const { data: profs } = await supabase
            .from("profiles")
            .select("id, display_name, avatar_url")
            .in("id", readerIds);
          setReaderProfiles(
            new Map(
              (profs ?? []).map((p) => {
                const s = profileToSender(p);
                return [s.id, s];
              }),
            ),
          );
        }
      } catch (readErr) {
        console.warn("ConversationView read map", readErr);
      }
      try {
        await markConversationRead(supabase, conversationId, uid);
      } catch (markErr) {
        console.warn("ConversationView mark read", markErr);
      }
      const newest = msgs.at(-1)?.id ?? null;
      if (newest !== lastMessageIdRef.current) {
        lastMessageIdRef.current = newest;
        scrollToBottom();
      }
    } catch (e) {
      console.error("ConversationView load", e);
      setHeader({ title: tx("チャット", "Chat"), id: conversationId });
    }
  }, [conversationId, scrollToBottom, tx]);

  const refresh = useCallback(() => void load(), [load]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let cancelled = false;

    const channel = client
      .channel(`messages:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        () => {
          if (!cancelled) void load();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          const row = payload.new as { conversation_id?: string } | null;
          if (row?.conversation_id === conversationId && !cancelled) void load();
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "message_reactions",
        },
        () => {
          if (!cancelled) void load();
        },
      )
      .subscribe();

    void ensureRealtimeAuth(client);

    // Realtime covers message/reaction changes; slow backup poll only.
    const poll = window.setInterval(() => {
      if (!cancelled && document.visibilityState === "visible") void load();
    }, 20000);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
      void client.removeChannel(channel);
    };
  }, [conversationId, load]);

  const handleReact = async (messageId: string, emoji: string) => {
    if (!supabase || !userId) return;
    await toggleReaction(supabase, messageId, userId, emoji);
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId) return m;
        const has = m.reactions.some((r) => r.userId === userId && r.emoji === emoji);
        const reactions = has
          ? m.reactions.filter((r) => !(r.userId === userId && r.emoji === emoji))
          : [
              ...m.reactions,
              {
                messageId,
                userId,
                emoji,
                createdAt: new Date().toISOString(),
              },
            ];
        return { ...m, reactions };
      }),
    );
  };

  const handlePin = async (messageId: string) => {
    if (!supabase || !userId) return;
    const ok = await pinMessage(supabase, messageId, userId, conversationId);
    if (ok) {
      const pinned = await fetchPinnedMessages(supabase, conversationId);
      setPinnedMessages(pinned);
    }
  };

  const handleEdit = async (message: Message) => {
    if (!supabase) return;
    const next = window.prompt(tx("メッセージを編集", "Edit message"), message.content ?? "");
    if (next === null) return;
    const ok = await editMessageText(supabase, message.id, next.trim());
    if (ok) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === message.id ? { ...m, content: next.trim(), isEdited: true } : m,
        ),
      );
    }
  };

  const handleDelete = async (messageId: string) => {
    if (!supabase) return;
    const ok = await softDeleteMessage(supabase, messageId);
    if (ok) {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, isDeleted: true, content: undefined } : m)),
      );
    }
  };

  const jumpToMessage = (id: string) => {
    document.getElementById(`msg-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const getReadBy = (message: Message) => {
    const readers: Array<{ id: string; displayName: string; avatarUrl?: string | null }> = [];
    readMap.forEach((lastRead, uid) => {
      if (uid === message.senderId) return;
      if (new Date(lastRead) >= new Date(message.createdAt)) {
        const p = readerProfiles.get(uid);
        if (p) readers.push(p);
      }
    });
    return readers;
  };

  const handleTranslate = async (message: Message) => {
    if (!message.content?.trim()) return;
    const res = await fetch("/api/messages/ai-assist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: message.content, mode: "translate" }),
    });
    const json = (await res.json()) as { result?: string };
    if (json.result) window.alert(json.result);
  };

  const handleCardAction = async (message: Message, action: CardAction) => {
    if (!userId) return;
    const setMetadata = (metadata: Message["metadata"]) =>
      setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, metadata } : m)));
    const preview = applyCardAction(message.contentType, message.metadata, action, {
      userId,
      userName: myDisplayName || tx("ユーザー", "User"),
      senderId: message.senderId,
      isDirect: header?.type === "direct",
      isScheduled: isScheduledMessage(message.metadata, message.scheduledAt),
    });
    if (!preview.ok) {
      alert(preview.error);
      return;
    }
    setMetadata(preview.metadata);
    const saved = await runCardAction(message.id, action);
    setMetadata(saved.ok ? saved.metadata : message.metadata);
    if (!saved.ok) alert(saved.error);
  };

  const addMission = async (message: Message, metadata: TaskCardMetadata): Promise<string | null> => {
    const failed = tx("ミッションタブに追加できませんでした", "Could not add to Missions");
    const taskId = supabase ? await addMissionToProject(supabase, metadata) : null;
    if (!supabase || !taskId) return failed;
    const saved = await runCardAction(message.id, { type: "task_link", taskId });
    if (!saved.ok) {
      // カードと結びつかなかったら、ミッションタブにだけ残さない
      await removeProjectMission(supabase, taskId);
      return saved.error;
    }
    setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, metadata: saved.metadata } : m)));
    setMissionTarget(null);
    return null;
  };

  if (!header) {
    return <ConversationSkeleton className="!bg-white" />;
  }

  const headerTitle =
    header.chrome === "messages"
      ? tx("メッセージ", "Messages")
      : header.chrome === "login"
        ? tx("ログインが必要です", "Sign in required")
        : header.chrome === "chat"
          ? tx("チャット", "Chat")
          : header.title;

  if (!userId) {
    return (
      <div className="flex h-full min-h-0 flex-1 flex-col bg-[#ffffff]">
        <ConversationHeader title={headerTitle} />
        <p className="flex flex-1 items-center justify-center px-4 text-center text-sm text-zinc-500">
          <a href="/login" className="font-medium text-[#B85C00] underline">
            {tx("ログイン", "Log in")}
          </a>
          {tx("するとチャットが使えます", " to use chat")}
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-[#ffffff]">
      <ConversationHeader
        title={headerTitle}
        subtitle={header.subtitle}
        avatar={
          <ConversationAvatar
            type={header.type}
            user={header.otherUser}
            thumbnailUrl={header.thumbnailUrl}
            iconEmoji={header.iconEmoji}
            size="sm"
          />
        }
        onTitleClick={
          header.type === "group" || header.type === "project"
            ? () => setShowGroupInfo(true)
            : undefined
        }
        onMenuClick={
          header.type === "direct" && userId ? () => setShowDmSpace(true) : undefined
        }
        menuAriaLabel={tx("共有スペース", "Shared space")}
      />

      <PinnedMessages messages={pinnedMessages} onJump={jumpToMessage} />

      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          // カードが後から伸びて下に離れただけなら、いちばん下のまま扱う。上へ動かしたときだけ外す
          if (el.scrollHeight - el.scrollTop - el.clientHeight < 48) atBottomRef.current = true;
          else if (el.scrollTop < lastTopRef.current) atBottomRef.current = false;
          lastTopRef.current = el.scrollTop;
        }}
        className="flex flex-1 flex-col overflow-y-auto overscroll-contain px-3 pb-3 pt-2"
      >
        <div ref={threadRef} className="flex flex-[1_0_auto] flex-col">
        {messages.length === 0 ? (
          <div className="m-auto flex flex-col items-center px-6 py-10 text-center">
            <ConversationAvatar
              type={header.type}
              user={header.otherUser}
              thumbnailUrl={header.thumbnailUrl}
              iconEmoji={header.iconEmoji}
              size="lg"
            />
            <p className="mt-4 text-lg font-semibold text-zinc-900">{headerTitle}</p>
            <p className="mt-1 text-sm text-zinc-500">
              {tx("最初のメッセージを送ってみましょう", "Send the first message")}
            </p>
          </div>
        ) : null}
        {messages.map((message, i) => {
          const prev = messages[i - 1];
          const newDay = !prev || !isSameDay(new Date(prev.createdAt), new Date(message.createdAt));
          return (
          <Fragment key={message.id}>
          {newDay ? (
            <p className="pb-2 pt-5 text-center text-xs font-medium text-zinc-400">
              {formatDayDivider(message.createdAt, locale)}
            </p>
          ) : null}
          <div id={`msg-${message.id}`}>
            <MessageBubble
              message={message}
              prevMessage={prev}
              nextMessage={messages[i + 1]}
              isGroup={header.type !== "direct"}
              currentUserId={userId}
              readBy={getReadBy(message)}
              onReply={() => setReplyTo(message)}
              onReact={(emoji) => void handleReact(message.id, emoji)}
              onPin={() => void handlePin(message.id)}
              onEdit={() => void handleEdit(message)}
              onDelete={() => void handleDelete(message.id)}
              onTranslate={() => void handleTranslate(message)}
              onCardAction={(action) => handleCardAction(message, action)}
              onAddMission={() => setMissionTarget(message)}
            />
          </div>
          </Fragment>
          );
        })}
        <TypingIndicator conversationId={conversationId} currentUserId={userId} />
        </div>
      </div>

      {missionTarget ? (
        <MissionModal
          key={missionTarget.id}
          conversationId={conversationId}
          userId={userId}
          defaultProjectId={header.projectId}
          scopeProjectId={scopeProjectId}
          existing={missionTarget.metadata as unknown as TaskCardMetadata}
          onClose={() => setMissionTarget(null)}
          onSubmit={(metadata) => addMission(missionTarget, metadata)}
        />
      ) : null}

      {replyTo ? <ReplyPreview message={replyTo} onCancel={() => setReplyTo(null)} /> : null}

      {userId ? (
        <MessageInput
          conversationId={conversationId}
          senderId={userId}
          senderName={
            myDisplayName ||
            messages.find((m) => m.senderId === userId)?.sender.displayName ||
            tx("ユーザー", "User")
          }
          replyTo={replyTo}
          projectId={header.projectId}
          scopeProjectId={scopeProjectId}
          onSent={(msg) => {
            setMessages((prev) => {
              if (prev.some((m) => m.id === msg.id)) return prev;
              return [...prev, msg];
            });
            scrollToBottom();
          }}
          onSendComplete={() => setReplyTo(null)}
          onRefresh={refresh}
        />
      ) : null}

      {showGroupInfo ? (
        <GroupInfoPanel
          conversationId={conversationId}
          title={header.title}
          canLeave={header.type === "group"}
          onClose={() => setShowGroupInfo(false)}
        />
      ) : null}

      {showDmSpace && userId ? (
        <DmSharedSpacePanel
          conversationId={conversationId}
          peerName={header.title || tx("相手", "Peer")}
          uid={userId}
          onClose={() => setShowDmSpace(false)}
        />
      ) : null}
    </div>
  );
}
