import type { CollabRequestMetadata, TaskCardMetadata } from "@/lib/types/messages";

type Meta = Record<string, unknown>;

/** 予定送信で送ったメッセージか。「今すぐ送る」は scheduled_at が消えるので metadata も見る */
export function isScheduledMessage(metadata: Meta, scheduledAt: string | null | undefined): boolean {
  return metadata.scheduled === true || Boolean(scheduledAt);
}

export type CardAction =
  /** 予定送信で届いた予定を、済んだことにする（もう一度押すと戻る） */
  | { type: "schedule_toggle" }
  | { type: "collab_respond"; status: "accepted" | "declined" }
  | { type: "collab_withdraw" }
  | { type: "task_toggle" }
  | { type: "task_check"; itemId: string }
  | { type: "task_claim" }
  /** ミッションタブに登録した project_issues と結びつける。中身はサーバーが登録先から読む */
  | { type: "task_link"; taskId: string; mission?: Meta };

export type CardContext = {
  userId: string;
  userName: string;
  senderId: string;
  /** 1対1なら、相手の返事がそのまま依頼全体の結果になる */
  isDirect: boolean;
  isScheduled?: boolean;
  now?: Date;
};

export type CardResult = { ok: true; metadata: Meta } | { ok: false; error: string };

/** "2026-12-24"（日付のみ）は、その日の終わり（日本時間）までを期限とみなす */
export function parseDeadline(value: string | undefined): Date | null {
  if (!value) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T23:59:59+09:00`) : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function collabResponseOf(meta: CollabRequestMetadata, userId: string | null, isDirect: boolean) {
  const own = userId ? meta.responses?.[userId] : undefined;
  if (own) return own;
  return isDirect && (meta.status === "accepted" || meta.status === "declined") ? meta.status : null;
}

const fail = (error: string): CardResult => ({ ok: false, error });

/** カード操作の規則。画面の先行反映とサーバーの両方がこれを使う */
export function applyCardAction(
  contentType: string,
  metadata: Meta,
  action: CardAction,
  ctx: CardContext,
): CardResult {
  if (action.type === "collab_respond" || action.type === "collab_withdraw") {
    if (contentType !== "collab_request") return fail("コラボ依頼ではありません");
    const meta = metadata as unknown as CollabRequestMetadata;
    if (meta.status === "withdrawn") return fail("この依頼は取り下げられました");
    if (action.type === "collab_withdraw") {
      if (ctx.userId !== ctx.senderId) return fail("依頼した人だけが取り下げられます");
      if (ctx.isDirect && meta.status !== "pending") return fail("すでに返事が届いています");
      return { ok: true, metadata: { ...metadata, status: "withdrawn" } };
    }
    if (ctx.userId === ctx.senderId) return fail("自分の依頼には返事できません");
    if (collabResponseOf(meta, ctx.userId, ctx.isDirect)) return fail("すでに返事をしています");
    const deadline = parseDeadline(meta.reply_by);
    if (deadline && deadline < (ctx.now ?? new Date())) return fail("返事の期限を過ぎています");
    return {
      ok: true,
      metadata: {
        ...metadata,
        responses: { ...meta.responses, [ctx.userId]: action.status },
        ...(ctx.isDirect ? { status: action.status } : {}),
      },
    };
  }

  if (action.type === "schedule_toggle") {
    if (contentType !== "text" || !ctx.isScheduled) return fail("予定送信のメッセージではありません");
    const done = metadata.done !== true;
    return { ok: true, metadata: { ...metadata, done, done_by_name: done ? ctx.userName : undefined } };
  }

  if (contentType !== "task_card") return fail("ミッションではありません");
  const meta = metadata as unknown as TaskCardMetadata;
  if (action.type === "task_link") {
    if (meta.task_id) return fail("すでにミッションタブに追加されています");
    return {
      ok: true,
      metadata: { ...metadata, checklist: undefined, ...action.mission, task_id: action.taskId },
    };
  }
  if (action.type === "task_toggle") {
    const done = meta.status !== "done";
    return {
      ok: true,
      metadata: { ...metadata, status: done ? "done" : "created", done_by_name: done ? ctx.userName : undefined },
    };
  }
  if (action.type === "task_check") {
    if (!meta.checklist?.some((c) => c.id === action.itemId)) return fail("項目が見つかりません");
    return {
      ok: true,
      metadata: {
        ...metadata,
        checklist: meta.checklist.map((c) => (c.id === action.itemId ? { ...c, done: !c.done } : c)),
      },
    };
  }
  if (meta.assignees?.length) return fail("すでに担当者がいます");
  return { ok: true, metadata: { ...metadata, assignees: [{ id: ctx.userId, name: ctx.userName }] } };
}
