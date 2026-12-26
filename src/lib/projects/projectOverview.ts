import type { ProjectRow } from "@/lib/projects/types";

/** 概要シートのジャンル。プロジェクト作成時の系統から決める。 */
export type OverviewGenre = "app" | "hardware" | "service" | "other";

export type OverviewFieldType = "text" | "lines";

export type OverviewFieldDef = {
  id: string;
  label: string;
  type: OverviewFieldType;
  required?: boolean;
  maxLength?: number;
  itemMaxLength?: number;
  maxItems?: number;
  genres: OverviewGenre[];
  /** ラベル横の小さな補足。入力例の本文は出さない */
  hint?: string;
  /** 日付として読む欄。入力自体は手書きの文字 */
  date?: boolean;
  /** ターゲット欄の下に、根っこの「誰の」を参考表示する */
  showRootWho?: boolean;
};

export type OverviewFieldValue = string;

export type ProjectOverview = {
  projectId: string;
  genre: OverviewGenre;
  fields: Record<string, OverviewFieldValue>;
  updatedAt: string;
};

const ALL_GENRES: OverviewGenre[] = ["app", "hardware", "service", "other"];

/**
 * 固定の項目定義。ジャンルごとに表示を切り替える。
 * アプリで明示された文字数は、同じ役割の項目にも揃える。
 */
export const OVERVIEW_FIELDS: OverviewFieldDef[] = [
  {
    id: "name",
    label: "アプリ名",
    type: "text",
    required: true,
    maxLength: 30,
    genres: ["app"],
  },
  {
    id: "name",
    label: "製品名",
    type: "text",
    required: true,
    maxLength: 30,
    genres: ["hardware"],
  },
  {
    id: "name",
    label: "サービス名",
    type: "text",
    required: true,
    maxLength: 30,
    genres: ["service"],
  },
  {
    id: "name",
    label: "名前",
    type: "text",
    required: true,
    maxLength: 30,
    genres: ["other"],
  },
  {
    id: "oneLiner",
    label: "一言で言うと",
    type: "text",
    maxLength: 50,
    genres: ALL_GENRES,
  },
  {
    id: "features",
    label: "主な機能",
    type: "lines",
    maxItems: 5,
    itemMaxLength: 40,
    genres: ["app"],
  },
  {
    id: "features",
    label: "主な機能・仕様",
    type: "lines",
    maxItems: 5,
    itemMaxLength: 40,
    genres: ["hardware"],
  },
  {
    id: "features",
    label: "提供内容",
    type: "lines",
    maxItems: 5,
    itemMaxLength: 40,
    genres: ["service", "other"],
  },
  {
    id: "target",
    label: "ターゲット",
    type: "text",
    required: true,
    maxLength: 60,
    genres: ALL_GENRES,
    showRootWho: true,
  },
  {
    id: "goal",
    label: "目標",
    type: "text",
    required: true,
    maxLength: 60,
    genres: ALL_GENRES,
  },
  {
    id: "monetization",
    label: "収益化タイプ",
    type: "text",
    maxLength: 40,
    genres: ["app"],
  },
  {
    id: "revenueModel",
    label: "収益モデル",
    type: "text",
    maxLength: 40,
    genres: ["hardware"],
  },
  {
    id: "revenueModel",
    label: "収益モデル",
    type: "text",
    maxLength: 40,
    genres: ["service", "other"],
  },
  {
    id: "price",
    label: "想定価格",
    type: "text",
    maxLength: 20,
    genres: ["hardware"],
  },
  {
    id: "price",
    label: "価格",
    type: "text",
    maxLength: 20,
    genres: ["service", "other"],
  },
  {
    id: "buildMethods",
    label: "作り方",
    type: "text",
    maxLength: 60,
    genres: ["hardware"],
  },
  {
    id: "complianceNote",
    label: "認証・法規メモ",
    type: "text",
    maxLength: 100,
    hint: "例: 技適、PSE。要確認",
    genres: ["hardware"],
  },
  {
    id: "platforms",
    label: "対応環境",
    type: "text",
    maxLength: 40,
    genres: ["app"],
  },
  {
    id: "delivery",
    label: "提供方法",
    type: "text",
    maxLength: 40,
    genres: ["service", "other"],
  },
  {
    id: "firstCustomers",
    label: "最初の顧客の人数",
    type: "text",
    maxLength: 20,
    genres: ["service", "other"],
  },
  {
    id: "prototypeDate",
    label: "試作期日",
    type: "text",
    date: true,
    maxLength: 20,
    genres: ["hardware"],
  },
  {
    id: "dueDate",
    label: "公開期日",
    type: "text",
    date: true,
    required: true,
    maxLength: 20,
    genres: ["app"],
  },
  {
    id: "dueDate",
    label: "発売期日",
    type: "text",
    date: true,
    required: true,
    maxLength: 20,
    genres: ["hardware"],
  },
  {
    id: "dueDate",
    label: "開始期日",
    type: "text",
    date: true,
    required: true,
    maxLength: 20,
    genres: ["service", "other"],
  },
];

export function overviewGenreFromBusinessType(
  businessType: ProjectRow["business_type"] | string | null | undefined,
): OverviewGenre {
  if (businessType === "software") return "app";
  if (businessType === "maker") return "hardware";
  if (businessType === "social") return "service";
  return "other";
}

const FIELD_ORDER: Record<OverviewGenre, string[]> = {
  app: ["name", "oneLiner", "features", "target", "goal", "monetization", "dueDate", "platforms"],
  hardware: [
    "name",
    "oneLiner",
    "features",
    "target",
    "goal",
    "revenueModel",
    "price",
    "buildMethods",
    "complianceNote",
    "prototypeDate",
    "dueDate",
  ],
  service: [
    "name",
    "oneLiner",
    "features",
    "target",
    "goal",
    "revenueModel",
    "price",
    "delivery",
    "firstCustomers",
    "dueDate",
  ],
  other: [
    "name",
    "oneLiner",
    "features",
    "target",
    "goal",
    "revenueModel",
    "price",
    "delivery",
    "firstCustomers",
    "dueDate",
  ],
};

export function fieldsForGenre(genre: OverviewGenre): OverviewFieldDef[] {
  const byId = new Map(
    OVERVIEW_FIELDS.filter((field) => field.genres.includes(genre)).map((field) => [field.id, field]),
  );
  return FIELD_ORDER[genre].map((id) => byId.get(id)).filter((field): field is OverviewFieldDef => Boolean(field));
}

export function requiredFieldsForGenre(genre: OverviewGenre): OverviewFieldDef[] {
  return fieldsForGenre(genre).filter((field) => field.required);
}

export function clipOverviewText(text: string, max: number): string {
  return Array.from(text).slice(0, max).join("");
}

function asString(value: OverviewFieldValue | undefined): string {
  return typeof value === "string" ? value : "";
}

/** 以前の配列・数値保存も、手書きの文字として読む */
export function textFromStoredValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

export function isOverviewFieldFilled(_field: OverviewFieldDef, value: OverviewFieldValue | undefined): boolean {
  return asString(value).trim().length > 0;
}

export function countRequiredProgress(
  genre: OverviewGenre,
  fields: Record<string, OverviewFieldValue>,
  featureCount?: number,
): { filled: number; required: number } {
  const required = requiredFieldsForGenre(genre);
  const filled = required.filter((field) => isOverviewFieldFilled(field, fields[field.id])).length;
  if (featureCount == null) return { filled, required: required.length };
  return {
    filled: filled + (featureCount > 0 ? 1 : 0),
    required: required.length + 1,
  };
}

/** 手書きの期日を YYYY-MM-DD にする。読めなければ空。 */
export function parseHandwrittenDate(raw: string): string {
  const text = raw.trim();
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const slash = text.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  const ja = text.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日$/);
  const match = iso ?? slash ?? ja;
  if (!match) return "";
  const year = match[1];
  const month = match[2].padStart(2, "0");
  const day = match[3].padStart(2, "0");
  const stamp = `${year}-${month}-${day}`;
  const parsed = Date.parse(`${stamp}T00:00:00+09:00`);
  if (Number.isNaN(parsed)) return "";
  const check = new Date(parsed);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(check);
  return parts === stamp ? stamp : "";
}

/** 東京の暦日で、期日までの日数。当日は 0。過ぎていれば負。 */
export function daysUntilDue(isoDate: string, now = new Date()): number | null {
  const normalized = parseHandwrittenDate(isoDate) || isoDate;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) return null;
  isoDate = normalized;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const today = Date.parse(`${parts}T00:00:00+09:00`);
  const due = Date.parse(`${isoDate}T00:00:00+09:00`);
  if (Number.isNaN(today) || Number.isNaN(due)) return null;
  return Math.round((due - today) / 86_400_000);
}

export function dueDateOf(fields: Record<string, OverviewFieldValue>): string {
  return parseHandwrittenDate(asString(fields.dueDate));
}

export function emptyOverviewFields(genre: OverviewGenre): Record<string, OverviewFieldValue> {
  const fields: Record<string, OverviewFieldValue> = {};
  for (const field of fieldsForGenre(genre)) fields[field.id] = "";
  return fields;
}

export function clipLines(text: string, maxItems: number, itemMaxLength: number): string {
  return text
    .split("\n")
    .slice(0, maxItems)
    .map((line) => clipOverviewText(line, itemMaxLength))
    .join("\n");
}

export function parseProjectOverview(
  projectId: string,
  genre: OverviewGenre,
  raw: unknown,
): ProjectOverview {
  const base = emptyOverviewFields(genre);
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    return { projectId, genre, fields: base, updatedAt: "" };
  }
  const o = raw as Record<string, unknown>;
  const source =
    o.fields != null && typeof o.fields === "object" && !Array.isArray(o.fields)
      ? (o.fields as Record<string, unknown>)
      : {};
  const fields = { ...base };
  for (const field of fieldsForGenre(genre)) {
    const text = textFromStoredValue(source[field.id]);
    if (field.type === "lines") {
      fields[field.id] = clipLines(text, field.maxItems ?? 5, field.itemMaxLength ?? 40);
    } else {
      fields[field.id] = field.maxLength ? clipOverviewText(text, field.maxLength) : text;
    }
  }
  return {
    projectId,
    genre,
    fields,
    updatedAt: typeof o.updatedAt === "string" ? o.updatedAt : "",
  };
}

export function serializeProjectOverview(overview: ProjectOverview): ProjectOverview {
  return {
    projectId: overview.projectId,
    genre: overview.genre,
    fields: overview.fields,
    updatedAt: overview.updatedAt,
  };
}

const DRAFT_PREFIX = "moni:projectOverviewDraft:";

export function overviewDraftKey(projectId: string): string {
  return `${DRAFT_PREFIX}${projectId}`;
}

export function readOverviewDraft(projectId: string): ProjectOverview | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(overviewDraftKey(projectId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ProjectOverview;
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeOverviewDraft(overview: ProjectOverview): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(overviewDraftKey(overview.projectId), JSON.stringify(overview));
}

export function clearOverviewDraft(projectId: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(overviewDraftKey(projectId));
}
