/** はじめの道：プロジェクトを作った直後に、順番に押していく4マス */
export const STARTER_SQUARES = ["idea", "goal", "who", "step"] as const;
export type StarterSquare = (typeof STARTER_SQUARES)[number];

export type StarterInput = {
  idea: string;
  goal: string;
  why: string;
  who: string;
  skipped: readonly string[];
  phaseCount: number;
  issueCount: number;
};

/**
 * まだ何も始めていないプロジェクトにだけ出す。
 * ステップやミッションがある、または影響とゴールを両方決めてあるプロジェクトは、いつもの概要のまま。
 */
export function shouldShowStarterRoad(input: StarterInput): boolean {
  if (input.phaseCount > 0 || input.issueCount > 0) return false;
  return !(input.goal.trim() && input.why.trim());
}

export type StarterSquareState = "done" | "skipped" | "current" | "todo";

/** 各マスの状態。いまのマスは、終えても飛ばしてもいない先頭（最後のマスは飛ばせない） */
export function starterStates(input: StarterInput): Record<StarterSquare, StarterSquareState> {
  const filled: Record<StarterSquare, boolean> = {
    idea: Boolean(input.idea.trim()),
    goal: Boolean(input.goal.trim()),
    who: Boolean(input.who.trim() || input.why.trim()),
    step: input.phaseCount > 0,
  };
  const out = {} as Record<StarterSquare, StarterSquareState>;
  let currentFound = false;
  for (const square of STARTER_SQUARES) {
    if (filled[square]) out[square] = "done";
    else if (square !== "step" && input.skipped.includes(square)) out[square] = "skipped";
    else if (!currentFound) {
      out[square] = "current";
      currentFound = true;
    } else out[square] = "todo";
  }
  return out;
}

/** はじめの道で答えた内容と日時。あとでゴールなどを書き直しても、はじめの答えはここに残る */
export type StarterLog = Partial<Record<StarterSquare, { text: string; at: string }>>;

export function parseStarterLog(raw: unknown): StarterLog | undefined {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: StarterLog = {};
  for (const square of STARTER_SQUARES) {
    const entry = (raw as Record<string, unknown>)[square];
    if (entry == null || typeof entry !== "object") continue;
    const { text, at } = entry as Record<string, unknown>;
    if (typeof text !== "string" || !text.trim()) continue;
    out[square] = { text: text.trim(), at: typeof at === "string" ? at : "" };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export type StartEntry = { square: StarterSquare; text: string; at: string | null };

/**
 * ロードマップの「スタート」で見せる、はじめにやったこと。
 * 記録がないマス（記録を始める前のプロジェクト）は、いまの内容を日付なしで出す。
 * 「あとで決める」にしたマスは、あとで書いた内容を「はじめに」とは見せない。
 */
export function buildStartEntries(input: {
  log: StarterLog | undefined;
  skipped: readonly string[];
  current: Record<StarterSquare, string>;
}): StartEntry[] {
  const entries: StartEntry[] = [];
  for (const square of STARTER_SQUARES) {
    const logged = input.log?.[square];
    if (logged) {
      entries.push({ square, text: logged.text, at: logged.at || null });
      continue;
    }
    const text = input.current[square].trim();
    if (text && !input.skipped.includes(square)) entries.push({ square, text, at: null });
  }
  return entries;
}
