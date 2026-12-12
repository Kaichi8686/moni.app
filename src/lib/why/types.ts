/** Why設定モード — 型定義（固定質問・セッション・確定文） */

export type WhyInputType = "multi" | "single" | "pair" | "text";

export type WhyOption = {
  id: string;
  label: string;
  /** 選択肢の下に添える情景（任意） */
  scene?: string;
};

export type WhyFact = {
  id: string;
  text: string;
  source: string;
  retrievedAt: string | null;
  dummy?: boolean;
  valueTodo?: boolean;
  scope: "domestic" | "global" | "local";
};

export type WhyAnswer = {
  questionId: string;
  selectedOptionIds: string[];
  freeText?: string;
  updatedAt: string;
};

export type WhyStatementFields = {
  who: string;
  change: string;
  reason: string;
  success: string;
  boundaries: string;
};

export type WhyStatementField = keyof WhyStatementFields;

export type WhyHistoryEntry = {
  id: string;
  field: WhyStatementField;
  before: string;
  after: string;
  changedAt: string;
};

export type WhyStatement = WhyStatementFields & {
  confirmedAt: string | null;
  version: number;
  history: WhyHistoryEntry[];
  rereadAt: string | null;
  rereadResponse: "yes" | "somewhat" | "rewrite" | null;
};

export type WhySessionPhase = "in_progress" | "paused" | "complete";

export type WhyPersistedState = {
  version: 2;
  sessionId: string;
  startedAt: string;
  completedAt: string | null;
  currentStepId: string;
  /** ひと休み直前のステップ（再開用） */
  resumeStepId: string | null;
  phase: WhySessionPhase;
  answers: Record<string, WhyAnswer>;
  statement: WhyStatement | null;
  beneficiaries: {
    optionIds: string[];
    otherText: string;
  };
};

export const WHY_WRITE_FIELDS: Array<{
  id: WhyStatementField;
  questionId: string;
  title: string;
  prompt: string;
}> = [
  {
    id: "who",
    questionId: "write_who",
    title: "誰の",
    prompt: "あなたは、誰のための何かをつくろうとしていますか？",
  },
  {
    id: "change",
    questionId: "write_change",
    title: "何を変えたい",
    prompt: "その人たちの世界で、何がどう変わってほしいですか？",
  },
  {
    id: "reason",
    questionId: "write_reason",
    title: "なぜ自分が",
    prompt: "ほかの人ではなく、なぜあなたが関わるのですか？",
  },
  {
    id: "success",
    questionId: "write_success",
    title: "成功の姿",
    prompt: "うまくいったとき、目の前にはどんな景色がありますか？",
  },
  {
    id: "boundaries",
    questionId: "write_boundaries",
    title: "やらないこと",
    prompt: "あなたが、あえてやらないと決めることは何ですか？",
  },
];
