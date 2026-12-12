/** 軸づくりロードマップ（必須導線）— Why → 情報収集 → What → How */

export type AxisMasuId = 1 | 2 | 3 | 4;

export type AxisMasuStatus = "locked" | "available" | "in_progress" | "cleared";

export type AxisOption = {
  id: string;
  label: string;
  scene?: string;
  tags?: string[];
};

export type AxisStoryId = "1" | "2" | "3";

export type AxisStoryRecord = {
  storyId: AxisStoryId;
  primaryOptionId: string | null;
  secondaryOptionId: string | null;
  note: string;
  retryHintId: string | null;
  skipped: boolean;
  updatedAt: string;
};

export type AxisThemeSelection = {
  contributionWordId: string | null;
  changeWordId: string | null;
  fellBack: boolean;
};

export type AxisWhyFields = {
  contribution: string;
  impact: string;
  who: string;
  avoid: string;
};

export type AxisWhyHistoryEntry = {
  id: string;
  field: keyof AxisWhyFields;
  before: string;
  after: string;
  changedAt: string;
};

export type AxisWhyStatement = AxisWhyFields & {
  isDraft: boolean;
  confirmedAt: string | null;
  version: number;
  history: AxisWhyHistoryEntry[];
  rereadAt: string | null;
  rereadResponse: "yes" | "somewhat" | "rewrite" | null;
};

export type AxisTarget = {
  sentence: string;
  attributeIds: string[];
  isDraft: boolean;
};

export type AxisResearchRecord = {
  id: string;
  methodId: string;
  learned: string;
  surprised: string;
  unknown: string;
  categories: string[];
  createdAt: string;
};

export type AxisResearchSource = {
  id: string;
  title: string;
  url: string;
  note: string;
  retrievedAt: string;
  needsReview: boolean;
};

export type AxisPainPoint = {
  categoryId: string;
  count: number;
  selected: boolean;
};

export type AxisWhatForm = "app" | "object" | "place" | "system";

export type AxisWhatCandidate = {
  id: string;
  form: AxisWhatForm;
  name: string;
  summary: string;
  exampleName: string;
  exampleUrl: string;
  needsReview: boolean;
  source: "ai" | "fixed";
};

export type AxisWhatSeed = {
  form: AxisWhatForm;
  name: string;
  text: string;
  baseCandidateId: string | null;
  isDraft: boolean;
};

export type AxisHowChoice = {
  stageId: string;
  optionId: string;
  label: string;
  steps: string[];
  isDraft: boolean;
};

export type AxisMasuProgress = {
  status: AxisMasuStatus;
  stepId: string;
  clearedAt: string | null;
  /** クリア演出でマスに刻む短い言葉 */
  markLabel: string | null;
};

export type AxisOnboardingState = {
  version: 1;
  sessionId: string;
  startedAt: string;
  completedAt: string | null;
  /** 初回の全体マップを見せたか */
  overviewSeen: boolean;
  currentMasu: AxisMasuId;
  /** クリア演出中のマス（null=通常） */
  clearingMasu: AxisMasuId | null;
  masu: Record<AxisMasuId, AxisMasuProgress>;
  beneficiaries: { optionIds: string[]; otherText: string };
  stories: Record<AxisStoryId, AxisStoryRecord>;
  theme: AxisThemeSelection;
  why: AxisWhyStatement | null;
  target: AxisTarget | null;
  researchMethods: string[];
  researchRecords: AxisResearchRecord[];
  researchSources: AxisResearchSource[];
  painPoints: AxisPainPoint[];
  whatCandidates: AxisWhatCandidate[];
  whatRejectRounds: number;
  what: AxisWhatSeed | null;
  how: AxisHowChoice | null;
  phase: "in_progress" | "paused" | "complete";
  resumeMasu: AxisMasuId | null;
  resumeStepId: string | null;
};

export const AXIS_MASU_META: Array<{
  id: AxisMasuId;
  title: string;
  minutes: string;
}> = [
  { id: 1, title: "Whyを決める", minutes: "約7分" },
  { id: 2, title: "情報収集", minutes: "約15分" },
  { id: 3, title: "Whatを決める", minutes: "約5分" },
  { id: 4, title: "Howを決める", minutes: "約5分" },
];
