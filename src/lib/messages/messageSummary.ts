import type { Message } from "@/lib/types/messages";

type Summarizable = Pick<Message, "content" | "contentType" | "isDeleted">;

/** 一覧・返信・ピン留めで使う、メッセージの1行要約 */
export function messageSummary(m: Summarizable, locale: "ja" | "en"): string {
  const en = locale === "en";
  if (m.isDeleted) return en ? "Message unsent" : "メッセージを取り消しました";
  switch (m.contentType) {
    case "voice":
      return en ? "Voice message" : "ボイスメッセージ";
    case "image":
      return en ? "Photo" : "写真";
    case "collab_request":
      return en ? "Collab request" : "コラボ依頼";
    case "task_card":
      return en ? "Mission" : "ミッション";
    case "milestone_share":
      return en ? "Shared a milestone" : "実績をシェアしました";
    case "file":
      return m.content?.trim() || (en ? "File" : "ファイル");
    default:
      return m.content?.trim() || "";
  }
}
