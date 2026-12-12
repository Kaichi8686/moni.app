/** 軸づくり（Why → How → What）— Whyセッションの型 */

export type WhyOption = {
  id: string;
  label: string;
  /** 選択肢の下に添える情景（任意） */
  scene?: string;
};

/** 旧・事実画面用（check:why-facts 互換。フローでは未使用） */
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

export type StoryId = "1" | "2" | "3";

/** 1物語分の回答（段階式・任意の一言付き） */
export type StoryRecord = {
  storyId: StoryId;
  /** positive: action / regret: forgive */
  primaryOptionId: string | null;
  note: string;
  /** positive: outcome / regret: want */
  secondaryOptionId: string | null;
  feelingOptionId: string | null;
  /** 「思い出せない」から選んだきっかけ */
  retryHintId: string | null;
  /** この物語はスキップ（思い出せず進めた） */
  skipped: boolean;
  updatedAt: string;
};

export type ThemeSelection = {
  contributionWordId: string | null;
  changeWordId: string | null;
  /** 重なりなしで全語から選んだ */
  fellBack: boolean;
};

/** 軸の一文: 「〇〇することで、△△になってほしい」 */
export type WhyStatementFields = {
  contribution: string;
  impact: string;
  who: string;
  avoid: string;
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
  version: 3;
  sessionId: string;
  startedAt: string;
  completedAt: string | null;
  currentStepId: string;
  /** ひと休み直前のステップ（再開用） */
  resumeStepId: string | null;
  phase: WhySessionPhase;
  answers: Record<string, WhyAnswer>;
  stories: Record<StoryId, StoryRecord>;
  theme: ThemeSelection;
  statement: WhyStatement | null;
  beneficiaries: {
    optionIds: string[];
    otherText: string;
  };
};

export const AXIS_WRITE_FIELDS: Array<{
  id: WhyStatementField;
  title: string;
}> = [
  { id: "contribution", title: "貢献" },
  { id: "impact", title: "変化" },
  { id: "who", title: "誰のために" },
  { id: "avoid", title: "やらないこと" },
];

/** @deprecated 旧5欄。互換参照用に残す */
export const WHY_WRITE_FIELDS = AXIS_WRITE_FIELDS;

export function emptyStory(storyId: StoryId): StoryRecord {
  return {
    storyId,
    primaryOptionId: null,
    note: "",
    secondaryOptionId: null,
    feelingOptionId: null,
    retryHintId: null,
    skipped: false,
    updatedAt: new Date().toISOString(),
  };
}
