/** Why設定モード — 型定義（固定質問・セッション・確定文） */

export type WhyQuestionType = "single" | "multi" | "text" | "multi_with_other";

export type WhyOption = {
  id: string;
  label: string;
};

export type WhyFact = {
  id: string;
  /** 画面に出す本文。数値は創作禁止。未確認は TODO と valueTodo:true */
  text: string;
  source: string;
  /** ISO date YYYY-MM-DD。未確認なら null */
  retrievedAt: string | null;
  /** 仮データ明示。ビルド時に警告 */
  dummy?: boolean;
  /** 数値未確認。ビルド時に警告 */
  valueTodo?: boolean;
  scope: "domestic" | "global" | "local";
};

export type WhyCase = {
  id: string;
  title: string;
  summary: string;
  source: string;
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
  /** 確定から3日後の読み返しを促す日時 */
  rereadAt: string | null;
  rereadResponse: "yes" | "somewhat" | "rewrite" | null;
};

export type WhySessionPhase = "session1" | "session2" | "complete";

export type WhyPersistedState = {
  version: 1;
  sessionId: string;
  startedAt: string;
  completedAt: string | null;
  currentStepId: string;
  phase: WhySessionPhase;
  answers: Record<string, WhyAnswer>;
  statement: WhyStatement | null;
  /** オープニングで選んだ「誰のため」オプションIDと任意一文 */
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
