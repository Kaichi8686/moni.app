/** デモ版「作り方ロードマップ」専用型（既存プロジェクトDBとは独立） */

export type CraftGenre = "app" | "hardware" | "service" | "other";

export type StageStatus = "todo" | "doing" | "done";

export type OptionDirection = "diy" | "tool" | "hire" | "ready_made";

export type CraftGoal = {
  id: string;
  title: string;
  genre: CraftGenre;
};

export type CraftStage = {
  id: string;
  goalId: string;
  name: string;
  order: number;
  status: StageStatus;
  /** false のとき「もや」表示（詳細未確定） */
  isDetailed: boolean;
  /** 工程の一言ゴール（詳細化後） */
  goalLine: string;
};

export type CraftOption = {
  id: string;
  stageId: string;
  title: string;
  duration: string;
  difficulty: string;
  requirements: string;
  cost: string;
  direction: OptionDirection;
  /** 選んだあとに出す手順 */
  steps: string[];
  /** 必要な知識 */
  knowledge: string[];
};

export type CraftSelection = {
  stageId: string;
  optionId: string;
  status: "active" | "done";
};

export type CraftRecord = {
  stageId: string;
  learned: string;
  next: string;
};

export type CraftDemoState = {
  version: 1;
  goal: CraftGoal | null;
  stages: CraftStage[];
  optionsByStage: Record<string, CraftOption[]>;
  selections: Record<string, CraftSelection>;
  records: Record<string, CraftRecord>;
  /** デモ内タブ: town | roadmap | rank */
  tab: "town" | "roadmap" | "rank";
};

export const CRAFT_GENRE_LABEL: Record<CraftGenre, string> = {
  app: "アプリ",
  hardware: "ハードウェア",
  service: "サービス",
  other: "その他",
};

export const CRAFT_DIRECTION_LABEL: Record<OptionDirection, string> = {
  diy: "自分でやる",
  tool: "ツールを使う",
  hire: "人に頼む",
  ready_made: "既製品で代用",
};

export const EMPTY_CRAFT_STATE: CraftDemoState = {
  version: 1,
  goal: null,
  stages: [],
  optionsByStage: {},
  selections: {},
  records: {},
  tab: "roadmap",
};

export function newId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
