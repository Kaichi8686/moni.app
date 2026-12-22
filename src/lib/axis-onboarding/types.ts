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

export type WhyStatus = "draft" | "pending" | "confirmed";

export type RootYearsAhead = 5 | 10 | 30;

export type RootScreen = "place" | "keep" | "write" | "speak" | "sign" | "sealed";

export type RootItem = {
  id: string;
  text: string;
  isCustom: boolean;
  /** キャンバス内の相対座標。0〜1 */
  x: number;
  y: number;
};

export type RootCanvasState = {
  yearsAhead: RootYearsAhead;
  items: RootItem[];
  keptIds: string[];
  draftText: string;
  checks: { face: boolean; noProduct: boolean };
  nickname: string;
  updatedAt: string | null;
};

export type AxisWhyStatement = AxisWhyFields & {
  /** 根っこの一文。旧データでは空で、contribution / impact から組み立てる */
  text: string;
  nickname: string;
  status: WhyStatus;
  /** @deprecated status に統合。互換のため残す */
  isDraft: boolean;
  pendingFrom: string | null;
  confirmedAt: string | null;
  version: number;
  /** 確定後の本文変更履歴は持たない */
  history: AxisWhyHistoryEntry[];
  rereadAt: string | null;
  rereadResponse: "yes" | "different" | null;
  rereadNote: string;
};

export type WhyScene1 = {
  wordIds: string[];
  note: string;
  skipped: boolean;
  retryHintId: string | null;
};

export type WhyScene2 = {
  whoOptionId: string | null;
  whoOther: string;
  contributionId: string | null;
  changeWordId: string | null;
};

export type WhyScene3 = {
  forgiveOptionId: string | null;
  changeWordId: string | null;
  note: string;
  skipped: boolean;
  retryHintId: string | null;
};

export type WhyDraft = {
  contribution: string;
  impact: string;
  who: string;
  avoid: string;
  updatedAt: string | null;
};

export type WhyReview = {
  checkedAt: string;
  answer: "yes" | "different";
  note: string;
};

export type WhyArchiveEntry = {
  whyId: string;
  text: string;
  contribution: string;
  impact: string;
  who: string;
  avoid: string;
  confirmedAt: string;
  archivedAt: string;
};

export type WhyBoard = {
  scene1: WhyScene1;
  scene2: WhyScene2;
  scene3: WhyScene3;
  extraScene: WhyScene1 | null;
  extraUsed: boolean;
  draft: WhyDraft;
  overlapPrompt: boolean;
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
  version: 2;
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
  board: WhyBoard;
  root: RootCanvasState;
  why: AxisWhyStatement | null;
  whyReview: WhyReview | null;
  whyArchive: WhyArchiveEntry[];
  whyNotifyTomorrow: boolean;
  rebuildRequestedAt: string | null;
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
  { id: 1, title: "根っこをつくる", minutes: "約5分" },
  { id: 2, title: "情報収集", minutes: "約15分" },
  { id: 3, title: "Whatを決める", minutes: "約5分" },
  { id: 4, title: "Howを決める", minutes: "約5分" },
];

export type WhySlotId = "who" | "scene1" | "scene2" | "scene3" | "overlap" | "draft";
