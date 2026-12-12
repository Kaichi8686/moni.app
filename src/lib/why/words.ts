/**
 * 貢献語・変化語の定義（ラベルとタグIDを分離）。
 * テーマ抽出はこのタグIDの一致を数えるだけ（AIなし）。
 */

export type WordKind = "contribution" | "change";

export type AxisWord = {
  id: string;
  kind: WordKind;
  label: string;
};

/** 貢献語 8種 */
export const CONTRIBUTION_WORDS: AxisWord[] = [
  { id: "teach", kind: "contribution", label: "教える" },
  { id: "make", kind: "contribution", label: "作る" },
  { id: "connect", kind: "contribution", label: "つなぐ" },
  { id: "arrange", kind: "contribution", label: "整える" },
  { id: "research", kind: "contribution", label: "調べる" },
  { id: "listen", kind: "contribution", label: "聴く" },
  { id: "convey", kind: "contribution", label: "伝える" },
  { id: "draw", kind: "contribution", label: "描く" },
];

/** 変化語（物語・未来問い・許せなかったことの逆側で共有） */
export const CHANGE_WORDS: AxisWord[] = [
  { id: "ease", kind: "change", label: "楽になる" },
  { id: "advance", kind: "change", label: "前に進む" },
  { id: "discover", kind: "change", label: "新しい世界を知る" },
  { id: "smile", kind: "change", label: "笑顔になる" },
  { id: "bond", kind: "change", label: "つながる" },
  { id: "confidence", kind: "change", label: "自信を持つ" },
  { id: "respect", kind: "change", label: "尊重される" },
  { id: "rewarded", kind: "change", label: "報われる" },
  { id: "opportunity", kind: "change", label: "機会が届く" },
  { id: "time_back", kind: "change", label: "時間が戻る" },
  { id: "protected", kind: "change", label: "守られる" },
];

export const CONTRIBUTION_BY_ID = Object.fromEntries(
  CONTRIBUTION_WORDS.map((w) => [w.id, w]),
) as Record<string, AxisWord>;

export const CHANGE_BY_ID = Object.fromEntries(
  CHANGE_WORDS.map((w) => [w.id, w]),
) as Record<string, AxisWord>;

export function wordLabel(kind: WordKind, id: string): string {
  if (kind === "contribution") return CONTRIBUTION_BY_ID[id]?.label ?? id;
  return CHANGE_BY_ID[id]?.label ?? id;
}

/**
 * 変化語 → 事例の domain タグ（一致がなければ selectExamples が generic に落ちる）
 */
export const CHANGE_TO_DOMAIN: Record<string, string[]> = {
  ease: ["health", "nearby"],
  advance: ["education", "work"],
  discover: ["education"],
  smile: ["isolation", "nearby"],
  bond: ["isolation", "local"],
  confidence: ["education", "work"],
  respect: ["isolation", "nearby"],
  rewarded: ["work", "poverty"],
  opportunity: ["education", "poverty"],
  time_back: ["work", "nearby"],
  protected: ["health", "poverty"],
};
