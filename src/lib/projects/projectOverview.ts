import type { ProjectRow } from "@/lib/projects/types";

/** 概要シートのジャンル。プロジェクト作成時の系統から決める。 */
export type OverviewGenre = "app" | "hardware" | "service" | "other";

export type OverviewFieldType = "text" | "list" | "chip-single" | "chip-multi" | "number" | "date";

export type OverviewFieldDef = {
  id: string;
  label: string;
  type: OverviewFieldType;
  required?: boolean;
  maxLength?: number;
  itemMaxLength?: number;
  maxItems?: number;
  options?: string[];
  genres: OverviewGenre[];
  /** ラベル横の小さな補足。入力例の本文は出さない */
  hint?: string;
  unit?: string;
  /** ターゲット欄の下に、根っこの「誰の」を参考表示する */
  showRootWho?: boolean;
};

export type OverviewFieldValue = string | string[] | number | null;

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
    type: "list",
    maxItems: 5,
    itemMaxLength: 40,
    genres: ["app"],
  },
  {
    id: "features",
    label: "主な機能・仕様",
    type: "list",
    maxItems: 5,
    itemMaxLength: 40,
    genres: ["hardware"],
  },
  {
    id: "features",
    label: "提供内容",
    type: "list",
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
    type: "chip-single",
    options: ["無料（収益化なし）", "広告", "サブスク", "買い切り", "アプリ内課金", "手数料", "まだ決めない"],
    genres: ["app"],
  },
  {
    id: "revenueModel",
    label: "収益モデル",
    type: "chip-single",
    options: ["製品販売", "販売+サブスク", "受託・カスタム", "クラウドファンディング", "まだ決めない"],
    genres: ["hardware"],
  },
  {
    id: "revenueModel",
    label: "収益モデル",
    type: "chip-single",
    options: ["月額", "都度課金", "手数料", "広告", "寄付・補助金", "まだ決めない"],
    genres: ["service", "other"],
  },
  {
    id: "price",
    label: "想定価格",
    type: "number",
    unit: "円",
    genres: ["hardware"],
  },
  {
    id: "price",
    label: "価格",
    type: "number",
    unit: "円",
    genres: ["service", "other"],
  },
  {
    id: "buildMethods",
    label: "作り方",
    type: "chip-multi",
    options: ["自作", "外注", "既製品・モジュールの組み合わせ"],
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
    type: "chip-multi",
    options: ["iOS", "Android", "Web"],
    genres: ["app"],
  },
  {
    id: "delivery",
    label: "提供方法",
    type: "chip-single",
    options: ["対面", "オンライン", "併用"],
    genres: ["service", "other"],
  },
  {
    id: "firstCustomers",
    label: "最初の顧客の人数",
    type: "number",
    unit: "人",
    genres: ["service", "other"],
  },
  {
    id: "prototypeDate",
    label: "試作期日",
    type: "date",
    genres: ["hardware"],
  },
  {
    id: "dueDate",
    label: "公開期日",
    type: "date",
    required: true,
    genres: ["app"],
  },
  {
    id: "dueDate",
    label: "発売期日",
    type: "date",
    required: true,
    genres: ["hardware"],
  },
  {
    id: "dueDate",
    label: "開始期日",
    type: "date",
    required: true,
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

function asList(value: OverviewFieldValue | undefined): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export function isOverviewFieldFilled(field: OverviewFieldDef, value: OverviewFieldValue | undefined): boolean {
  if (field.type === "list" || field.type === "chip-multi") {
    return asList(value).some((item) => item.trim().length > 0);
  }
  if (field.type === "number") {
    return typeof value === "number" && Number.isFinite(value);
  }
  return asString(value).trim().length > 0;
}

export function countRequiredProgress(
  genre: OverviewGenre,
  fields: Record<string, OverviewFieldValue>,
): { filled: number; required: number } {
  const required = requiredFieldsForGenre(genre);
  const filled = required.filter((field) => isOverviewFieldFilled(field, fields[field.id])).length;
  return { filled, required: required.length };
}

/** 東京の暦日で、期日までの日数。当日は 0。過ぎていれば負。 */
export function daysUntilDue(isoDate: string, now = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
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
  const value = fields.dueDate;
  return typeof value === "string" ? value : "";
}

export function emptyOverviewFields(genre: OverviewGenre): Record<string, OverviewFieldValue> {
  const fields: Record<string, OverviewFieldValue> = {};
  for (const field of fieldsForGenre(genre)) {
    if (field.type === "list") fields[field.id] = [""];
    else if (field.type === "chip-multi") fields[field.id] = [];
    else if (field.type === "number") fields[field.id] = null;
    else fields[field.id] = "";
  }
  return fields;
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
    const value = source[field.id];
    if (field.type === "list") {
      const items = Array.isArray(value)
        ? value
            .filter((item): item is string => typeof item === "string")
            .map((item) => clipOverviewText(item, field.itemMaxLength ?? 40))
            .slice(0, field.maxItems ?? 5)
        : [];
      fields[field.id] = items.length > 0 ? items : [""];
    } else if (field.type === "chip-multi") {
      const allowed = new Set(field.options ?? []);
      fields[field.id] = Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string" && allowed.has(item))
        : [];
    } else if (field.type === "chip-single") {
      const text = typeof value === "string" ? value : "";
      fields[field.id] = (field.options ?? []).includes(text) ? text : "";
    } else if (field.type === "number") {
      fields[field.id] = typeof value === "number" && Number.isFinite(value) ? value : null;
    } else if (field.type === "date") {
      fields[field.id] = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
    } else {
      const text = typeof value === "string" ? value : "";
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
