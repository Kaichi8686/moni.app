/** ミッションを最後に開いた時刻（この端末だけで覚える）。「いまやってる」を最近開いた順に並べるのに使う */
export type MissionOpenTimes = Record<string, number>;

/** 覚えておく数。古いものから忘れる */
const MAX_REMEMBERED = 60;

const storageKey = (projectId: string) => `moni:mission-opened:${projectId}`;

export function readMissionOpenTimes(projectId: string): MissionOpenTimes {
  if (typeof window === "undefined") return {};
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(storageKey(projectId)) ?? "{}");
    if (!parsed || typeof parsed !== "object") return {};
    return Object.fromEntries(
      Object.entries(parsed).filter((entry): entry is [string, number] => typeof entry[1] === "number"),
    );
  } catch {
    return {};
  }
}

export function withMissionOpened(times: MissionOpenTimes, issueId: string, now = Date.now()): MissionOpenTimes {
  return Object.fromEntries(
    Object.entries({ ...times, [issueId]: now })
      .sort((a, b) => b[1] - a[1])
      .slice(0, MAX_REMEMBERED),
  );
}

export function saveMissionOpenTimes(projectId: string, times: MissionOpenTimes): void {
  try {
    window.localStorage.setItem(storageKey(projectId), JSON.stringify(times));
  } catch {
    // 保存できない設定でも、画面を開いているあいだは並び順に使える
  }
}

/** 最近開いた順。まだ開いていないものは、元の順のまま後ろに並べる */
export function sortByLastOpened<T extends { id: string }>(items: T[], times: MissionOpenTimes): T[] {
  return [...items].sort((a, b) => (times[b.id] ?? 0) - (times[a.id] ?? 0));
}
