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
 * 作るときに入れる人。選べるのはミッションの「やる人」だけで、作る本人は必ず入る。
 * 選んだ人が送られてこなければ、やる人全員にする。
 */
export function missionTeamMembers(callerId: string, peopleIds: string[], chosen: unknown): string[] {
  const picked = Array.isArray(chosen) ? peopleIds.filter((id) => chosen.includes(id)) : peopleIds;
  return [...new Set([callerId, ...picked])];
}
