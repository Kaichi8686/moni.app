import type { TaskGenre } from "@/lib/workspace/types";

export type MessageContentType =
  | "text"
  | "image"
  | "video"
  | "voice"
  | "file"
  | "collab_request"
  | "task_card"
  | "milestone_share"
  | "system";

export type ConversationType = "direct" | "group" | "project";

export interface ImageMetadata {
  url: string;
  width: number;
  height: number;
  thumbnail_url?: string;
}

export interface VoiceMetadata {
  url: string;
  duration_seconds: number;
  waveform: number[];
}

export interface FileMetadata {
  url: string;
  filename: string;
  size_bytes: number;
  mime_type: string;
}

export interface CollabRequestMetadata {
  title: string;
  message?: string;
  project_name: string;
  /** 空ならプロジェクトなしの依頼 */
  project_id: string;
  skill_needed: string;
  duration: string;
  weekly_time?: string;
  compensation: string;
  /** 返事の期限 YYYY-MM-DD */
  reply_by?: string;
  status: "pending" | "accepted" | "declined" | "withdrawn";
  /** 返事した人ごとの結果（グループでは複数人が返事する） */
  responses?: Record<string, "accepted" | "declined">;
}

/** チャットで送るミッション（content_type は互換のため task_card のまま） */
export interface TaskCardMetadata {
  /** ミッションタブに登録したときの project_issues.id */
  task_id?: string;
  project_id?: string;
  project_name?: string;
  phase_id?: string;
  title: string;
  description?: string;
  genre?: TaskGenre;
  /** 自分で追加したジャンルは id だけでは名前がわからないので、送ったときの名前を残す */
  genre_name?: string;
  /** 大きさ（日数） */
  size?: number;
  /** YYYY-MM-DD */
  begin_at?: string;
  assignees?: Array<{ id: string; name: string }>;
  /** YYYY-MM-DD（前の版は時刻つきの ISO もある） */
  due_date?: string;
  priority?: "high" | "medium" | "low";
  checklist?: Array<{ id: string; text: string; done: boolean }>;
  status: "pending_create" | "created" | "done";
  done_by_name?: string;
}

export interface MilestoneShareMetadata {
  milestone_id: string;
  title: string;
  type: string;
  achieved_at: string;
}

export type MessageMetadata = Record<string, unknown>;

export type MessageReaction = {
  messageId: string;
  userId: string;
  emoji: string;
  createdAt: string;
};

export type MessageSender = {
  id: string;
  displayName: string;
  avatarUrl?: string | null;
};

export type Message = {
  id: string;
  conversationId: string;
  senderId: string;
  content?: string;
  contentType: MessageContentType;
  metadata: MessageMetadata;
  replyToId?: string;
  replyTo?: Message;
  isEdited: boolean;
  isDeleted: boolean;
  pinnedAt?: string;
  scheduledAt?: string;
  createdAt: string;
  reactions: MessageReaction[];
  sender: MessageSender;
};

export type InboxConversation = {
  id: string;
  type: ConversationType;
  name: string | null;
  iconEmoji: string;
  projectId: string | null;
  /** プロジェクト会話: projects.thumbnail_url（無いときは null） */
  thumbnailUrl?: string | null;
  lastMessageAt: string;
  unreadCount: number;
  isPinned: boolean;
  otherUser?: MessageSender;
  memberCount?: number;
  /** 自分以外のメンバーの id */
  otherMemberIds: string[];
  lastMessage?: {
    content?: string;
    contentType: MessageContentType;
    isDeleted: boolean;
    senderId: string;
  };
};
