import { parseStarterLog, type StarterLog } from "@/lib/projects/starterRoad";
import { inferUserSituationFromLegacyCategory, parseUserSituation, type UserSituation } from "@/lib/projects/userSituation";
import {
  parseGenreMemos,
  serializeGenreMemos,
  type GenreMemoEntry,
} from "@/lib/workspace/genreMemos";
import { parseCustomTaskGenres } from "@/lib/workspace/taskGenres";
import type { CustomTaskGenreDef } from "@/lib/workspace/types";
import { mergeFocusList, parseFocusList, type FocusMap } from "@/lib/projects/focusList";
import type { ProjectOverview } from "@/lib/projects/projectOverview";

export type { GenreMemoEntry };

/** Step 1: 業種テンプレ（studentRoadmapTemplates と同じキー） */
export type OnboardingBusinessCategoryKey = "food" | "retail" | "app" | "event" | "education" | "custom";

export type { UserSituation };

/** Step 2: いまの進み具合（ロードマップ初期状態に反映） */
export type OnboardingProgressStage = "idea" | "research" | "prototype" | "live";

/** Step 3: チーム規模 */
export type OnboardingTeamSize = "solo" | "small" | "large";

const CATEGORY_KEYS = new Set<string>(["food", "retail", "app", "event", "education", "custom"]);

export type CoachingContext = {
  /** 達成したいこと / プロジェクトのゴール（短文・任意） */
  dreamStatement?: string;
  /** どのようなことを解決したくてこのプロジェクトを思いついたか（任意） */
  problemMotivation?: string;
  /** 何をするのか（任意） */
  whatToDo?: string;
  /** ユーザーの今の状況（AI提案の文脈） */
  userSituation?: UserSituation;
  /** 何を作るかの概要。根っこは含めない */
  projectOverview?: ProjectOverview;
  /** 困っていること（任意） */
  stuckNow?: string;
  /** 期限の目安（例: 夏まで・3か月以内） */
  roughDeadline?: string;
  /** オンボーディングを済ませた日時 ISO */
  onboardingDoneAt?: string;
  /** オンボで選んだ業種テンプレ（ロードマップ生成に使用） */
  onboardingBusinessCategory?: OnboardingBusinessCategoryKey;
  /** オンボ Step2 */
  onboardingProgressStage?: OnboardingProgressStage;
  /** オンボ Step3 */
  onboardingTeamSize?: OnboardingTeamSize;
  /** チーム連続活動日（タスク／フェーズ完了などで更新） */
  teamActivityStreak?: number;
  /** teamActivityStreak の基準日（Asia/Tokyo の YYYY-MM-DD） */
  teamActivityLastDate?: string;
  /** 今週のタスク完了目標（1〜99）。未設定はフィールドなし */
  weeklyCompletionGoal?: number;
  /** プロジェクト課題タブのカスタムジャンル */
  customTaskGenres?: CustomTaskGenreDef[];
  /** 課題タブのメモファイル。キーは "project"。各ファイルの phaseId でロードマップごとに分ける */
  genreMemos?: Record<string, GenreMemoEntry>;
  /** 週のメモ（任意） */
  weeklyReview?: {
    done?: string;
    learned?: string;
    next?: string;
    updatedAt?: string;
  };
  /**
   * ロードマップの中間地点（到達状態）として扱う project_phases id。
   * ここに無い本線フェーズが、中間地点の間に並ぶステップになる。
   */
  roadmapWaypointIds?: string[];
  /** 中間地点 id → その中間地点に着くまでに終えたステップ id（中間地点を達成したときに記録） */
  waypointReachedSteps?: Record<string, string[]>;
  /** 中間地点 id → その中間地点に着いたあとに歩く予定のステップ id（先の区間に置いたステップ） */
  stepsAfterWaypoint?: Record<string, string[]>;
  /** 中間地点を書き直す前の文（新しい順・最大30） */
  waypointHistory?: WaypointHistoryEntry[];
  /** 最後に「中間地点に向かってる？」を聞いた時点の、達成済み本線ステップ数 */
  waypointCheckAtCompleted?: number;
  /** はじめの道で選んだ「誰に喜んでほしい？」。Why の書き出しに使う */
  starterWho?: string;
  /** はじめの道で「あとで決める」にしたマス */
  starterSkipped?: string[];
  /** はじめの道で答えた内容（ロードマップの「スタート」で見返す） */
  starterLog?: StarterLog;
  /** ロードマップの集大成として書いたドキュメント */
  roadmapSummaryDocumentId?: string;
  /** アプリについて自分でまとめるドキュメント */
  appNoteDocumentId?: string;
  /** 思いつき・大きな課題のメモ（「見通し」）。保存するときは変えたものだけ渡す。null は削除 */
  focusList?: FocusMap;
};

export type WaypointHistoryEntry = {
  waypointId: string;
  title: string;
  /** 書き直した日時 ISO */
  replacedAt: string;
};

const WAYPOINT_HISTORY_LIMIT = 30;

export function parseWaypointHistory(raw: unknown): WaypointHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: WaypointHistoryEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const waypointId = typeof o.waypointId === "string" ? o.waypointId.trim() : "";
    const title = typeof o.title === "string" ? o.title.trim().slice(0, 300) : "";
    const replacedAt = typeof o.replacedAt === "string" ? o.replacedAt : "";
    if (!waypointId || !title) continue;
    out.push({ waypointId, title, replacedAt });
    if (out.length >= WAYPOINT_HISTORY_LIMIT) break;
  }
  return out;
}

function parseCheckCount(raw: unknown): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) return undefined;
  return Math.floor(raw);
}

function parseBusinessCategory(raw: unknown): OnboardingBusinessCategoryKey | undefined {
  if (typeof raw !== "string" || !CATEGORY_KEYS.has(raw)) return undefined;
  return raw as OnboardingBusinessCategoryKey;
}

function parseProgressStage(raw: unknown): OnboardingProgressStage | undefined {
  if (raw === "idea" || raw === "research" || raw === "prototype" || raw === "live") return raw;
  return undefined;
}

function parseTeamSize(raw: unknown): OnboardingTeamSize | undefined {
  if (raw === "solo" || raw === "small" || raw === "large") return raw;
  return undefined;
}

function parseWaypointReachedSteps(raw: unknown): Record<string, string[]> | undefined {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const id = key.trim();
    if (!id || !Array.isArray(value)) continue;
    out[id] = Array.from(
      new Set(value.filter((v): v is string => typeof v === "string").map((v) => v.trim()).filter(Boolean)),
    ).slice(0, 200);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function parseCoachingContext(raw: unknown): CoachingContext {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) return {};
  const o = raw as Record<string, unknown>;
  const dreamStatement = typeof o.dreamStatement === "string" ? o.dreamStatement : undefined;
  const problemMotivation = typeof o.problemMotivation === "string" ? o.problemMotivation : undefined;
  const whatToDo = typeof o.whatToDo === "string" ? o.whatToDo : undefined;
  const stuckNow = typeof o.stuckNow === "string" ? o.stuckNow : undefined;
  const roughDeadline = typeof o.roughDeadline === "string" ? o.roughDeadline : undefined;
  const onboardingDoneAt = typeof o.onboardingDoneAt === "string" ? o.onboardingDoneAt : undefined;
  const onboardingBusinessCategory = parseBusinessCategory(o.onboardingBusinessCategory);
  const userSituation =
    parseUserSituation(o.userSituation) ?? inferUserSituationFromLegacyCategory(onboardingBusinessCategory);
  const onboardingProgressStage = parseProgressStage(o.onboardingProgressStage);
  const onboardingTeamSize = parseTeamSize(o.onboardingTeamSize);
  const teamActivityStreak =
    typeof o.teamActivityStreak === "number" && Number.isFinite(o.teamActivityStreak) && o.teamActivityStreak >= 0
      ? Math.floor(o.teamActivityStreak)
      : undefined;
  const teamActivityLastDateRaw =
    typeof o.teamActivityLastDate === "string" ? o.teamActivityLastDate.trim().slice(0, 10) : "";
  const teamActivityLastDate = /^\d{4}-\d{2}-\d{2}$/.test(teamActivityLastDateRaw)
    ? teamActivityLastDateRaw
    : undefined;

  let weeklyCompletionGoal: number | undefined;
  if (typeof o.weeklyCompletionGoal === "number" && Number.isFinite(o.weeklyCompletionGoal)) {
    const g = Math.floor(o.weeklyCompletionGoal);
    if (g >= 1 && g <= 99) weeklyCompletionGoal = g;
  }

  let weeklyReview: CoachingContext["weeklyReview"];
  const wr = o.weeklyReview;
  if (wr != null && typeof wr === "object" && !Array.isArray(wr)) {
    const w = wr as Record<string, unknown>;
    weeklyReview = {
      done: typeof w.done === "string" ? w.done : undefined,
      learned: typeof w.learned === "string" ? w.learned : undefined,
      next: typeof w.next === "string" ? w.next : undefined,
      updatedAt: typeof w.updatedAt === "string" ? w.updatedAt : undefined,
    };
  }

  const customTaskGenres = parseCustomTaskGenres(o.customTaskGenres);
  const customTaskGenresOut = customTaskGenres.length > 0 ? customTaskGenres : undefined;
  const genreMemosParsed = parseGenreMemos(o.genreMemos);
  const genreMemosOut = Object.keys(genreMemosParsed).length > 0 ? genreMemosParsed : undefined;

  let roadmapWaypointIds: string[] | undefined;
  if (Array.isArray(o.roadmapWaypointIds)) {
    const ids = o.roadmapWaypointIds
      .filter((id): id is string => typeof id === "string")
      .map((id) => id.trim())
      .filter(Boolean);
    if (ids.length > 0) roadmapWaypointIds = Array.from(new Set(ids));
  }

  const waypointHistoryParsed = parseWaypointHistory(o.waypointHistory);
  const waypointHistory = waypointHistoryParsed.length > 0 ? waypointHistoryParsed : undefined;
  const waypointCheckAtCompleted = parseCheckCount(o.waypointCheckAtCompleted);
  const waypointReachedSteps = parseWaypointReachedSteps(o.waypointReachedSteps);
  const stepsAfterWaypoint = parseWaypointReachedSteps(o.stepsAfterWaypoint);
  const projectOverview = parseStoredOverview(o.projectOverview);
  const starterWho = typeof o.starterWho === "string" ? o.starterWho : undefined;
  const roadmapSummaryDocumentId =
    typeof o.roadmapSummaryDocumentId === "string" && o.roadmapSummaryDocumentId.trim()
      ? o.roadmapSummaryDocumentId.trim()
      : undefined;
  const appNoteDocumentId =
    typeof o.appNoteDocumentId === "string" && o.appNoteDocumentId.trim() ? o.appNoteDocumentId.trim() : undefined;
  const starterSkipped = Array.isArray(o.starterSkipped)
    ? o.starterSkipped.filter((item): item is string => typeof item === "string")
    : undefined;

  return {
    dreamStatement,
    problemMotivation,
    whatToDo,
    userSituation,
    stuckNow,
    roughDeadline,
    onboardingDoneAt,
    onboardingBusinessCategory,
    onboardingProgressStage,
    onboardingTeamSize,
    teamActivityStreak,
    teamActivityLastDate,
    weeklyCompletionGoal,
    customTaskGenres: customTaskGenresOut,
    genreMemos: genreMemosOut,
    weeklyReview,
    roadmapWaypointIds,
    waypointHistory,
    waypointCheckAtCompleted,
    waypointReachedSteps,
    stepsAfterWaypoint,
    projectOverview,
    starterWho,
    starterSkipped,
    starterLog: parseStarterLog(o.starterLog),
    roadmapSummaryDocumentId,
    appNoteDocumentId,
    focusList: parseFocusList(o.focusList),
  };
}

function parseStoredOverview(raw: unknown): ProjectOverview | undefined {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const o = raw as Record<string, unknown>;
  const genre = o.genre;
  if (genre !== "app" && genre !== "hardware" && genre !== "service" && genre !== "other") return undefined;
  const fields =
    o.fields != null && typeof o.fields === "object" && !Array.isArray(o.fields)
      ? (o.fields as ProjectOverview["fields"])
      : {};
  return {
    projectId: typeof o.projectId === "string" ? o.projectId : "",
    genre,
    fields,
    updatedAt: typeof o.updatedAt === "string" ? o.updatedAt : "",
  };
}

/** weeklyReview などネストを潰さずマージ（タスクパネルからの部分更新用） */
export function mergeCoachingContext(prev: CoachingContext, patch: Partial<CoachingContext>): CoachingContext {
  const next: CoachingContext = { ...prev, ...patch };
  if (patch.weeklyReview !== undefined) {
    next.weeklyReview = { ...prev.weeklyReview, ...patch.weeklyReview };
  }
  if (patch.customTaskGenres !== undefined) {
    const parsed = parseCustomTaskGenres(patch.customTaskGenres);
    if (parsed.length > 0) next.customTaskGenres = parsed;
    else delete next.customTaskGenres;
  }
  if (patch.genreMemos !== undefined) {
    const parsed = serializeGenreMemos(parseGenreMemos(patch.genreMemos));
    if (Object.keys(parsed).length > 0) next.genreMemos = parsed;
    else delete next.genreMemos;
  }
  if (patch.weeklyCompletionGoal !== undefined) {
    const g = patch.weeklyCompletionGoal;
    if (!Number.isFinite(g) || g < 1 || g > 99) {
      delete next.weeklyCompletionGoal;
    } else {
      next.weeklyCompletionGoal = Math.floor(g);
    }
  }
  if (patch.roadmapWaypointIds !== undefined) {
    const ids = patch.roadmapWaypointIds
      .filter((id): id is string => typeof id === "string")
      .map((id) => id.trim())
      .filter(Boolean);
    if (ids.length > 0) next.roadmapWaypointIds = Array.from(new Set(ids));
    else delete next.roadmapWaypointIds;
  }
  if (patch.waypointHistory !== undefined) {
    const parsed = parseWaypointHistory(patch.waypointHistory);
    if (parsed.length > 0) next.waypointHistory = parsed;
    else delete next.waypointHistory;
  }
  if (patch.waypointReachedSteps !== undefined) {
    const parsed = parseWaypointReachedSteps(patch.waypointReachedSteps);
    if (parsed) next.waypointReachedSteps = parsed;
    else delete next.waypointReachedSteps;
  }
  if (patch.stepsAfterWaypoint !== undefined) {
    const parsed = parseWaypointReachedSteps(patch.stepsAfterWaypoint);
    if (parsed) next.stepsAfterWaypoint = parsed;
    else delete next.stepsAfterWaypoint;
  }
  if (patch.waypointCheckAtCompleted !== undefined) {
    const n = parseCheckCount(patch.waypointCheckAtCompleted);
    if (n === undefined) delete next.waypointCheckAtCompleted;
    else next.waypointCheckAtCompleted = n;
  }
  if (patch.starterLog !== undefined) {
    next.starterLog = { ...prev.starterLog, ...patch.starterLog };
  }
  if (patch.projectOverview !== undefined) {
    const parsed = parseStoredOverview(patch.projectOverview);
    if (parsed) next.projectOverview = parsed;
    else delete next.projectOverview;
  }
  if (patch.focusList !== undefined) {
    const merged = mergeFocusList(prev.focusList, patch.focusList);
    if (merged) next.focusList = merged;
    else delete next.focusList;
  }
  if (patch.roadmapSummaryDocumentId !== undefined) {
    const id = patch.roadmapSummaryDocumentId.trim();
    if (id) next.roadmapSummaryDocumentId = id;
    else delete next.roadmapSummaryDocumentId;
  }
  if (patch.appNoteDocumentId !== undefined) {
    const id = patch.appNoteDocumentId.trim();
    if (id) next.appNoteDocumentId = id;
    else delete next.appNoteDocumentId;
  }
  return next;
}

/** AI API に渡す状況（未設定時は legacy category から推定） */
export function resolveUserSituation(ctx: CoachingContext): UserSituation | undefined {
  return ctx.userSituation ?? inferUserSituationFromLegacyCategory(ctx.onboardingBusinessCategory);
}
