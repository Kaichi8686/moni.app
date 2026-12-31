import { createHash } from "node:crypto";

/**
 * ミッションのチームチャットの会話ID。ミッションのIDから必ず同じ値になるので、
 * 結びつきを保存する列がなくても見つけられ、同時に押されても2つできない。
 */
export function missionTeamConversationId(issueId: string): string {
  const hex = createHash("sha256").update(`moni:mission-team:${issueId.toLowerCase()}`).digest("hex");
  // UUID の形（version 8 = 独自の作り方）にそろえる
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/**
 * チャットに足す人。まだ入っていない「やる人」を入れる。
 * 自分で抜けた人は勝手に戻さない（本人がボタンを押したときだけ戻る）。
 */
export function missionTeamToAdd(input: {
  callerId: string;
  peopleIds: string[];
  currentIds: string[];
  leftIds: string[];
}): string[] {
  const current = new Set(input.currentIds);
  const left = new Set(input.leftIds);
  return [...new Set([input.callerId, ...input.peopleIds])].filter(
    (id) => !current.has(id) && (id === input.callerId || !left.has(id)),
  );
}
