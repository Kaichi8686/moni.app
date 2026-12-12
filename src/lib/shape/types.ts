/** 「かたちを考える」— 型（固定事例・反応・種） */

export type ShapeForm = "app" | "object" | "place" | "system" | "unknown";

export type ShapeExample = {
  id: string;
  name: string;
  /** 1〜2文。出典に書かれている内容のみ */
  summary: string;
  /** 誰のどんな困りごとに向き合っているか（1文） */
  problem: string;
  form: Exclude<ShapeForm, "unknown">;
  tags: {
    /** 問い0の選択肢 ID */
    audience: string[];
    /** 問い7分野の選択肢 ID */
    domain: string[];
  };
  sourceUrl: string;
  sourceTitle: string;
  retrievedAt: string | null;
  /** 未確認。本番では出さない */
  dummy: boolean;
  /** 汎用セット候補 */
  generic?: boolean;
};

export type ShapeReactionKind = "like" | "dislike" | "neutral";

export type ShapeExampleReaction = {
  exampleId: string;
  reaction: ShapeReactionKind;
  reasons: string[];
  reactedAt: string;
};

export type ShapeSeedHistoryEntry = {
  id: string;
  before: string;
  after: string;
  changedAt: string;
};

export type ShapeSeed = {
  text: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  history: ShapeSeedHistoryEntry[];
};

export type ShapeSessionPhase = "in_progress" | "paused" | "complete" | "deferred";

export type ShapePersistedState = {
  version: 1;
  sessionId: string;
  startedAt: string;
  completedAt: string | null;
  currentStepId: string;
  resumeStepId: string | null;
  phase: ShapeSessionPhase;
  /** このセッションで提示した事例 ID（順序固定） */
  exampleIds: string[];
  reactions: Record<string, ShapeExampleReaction>;
  strengths: string[];
  strengthNote: string;
  form: ShapeForm | null;
  seed: ShapeSeed | null;
  /** 「まだ書けない」で閉じた */
  deferredAt: string | null;
};
