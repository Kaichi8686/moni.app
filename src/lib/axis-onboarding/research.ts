import type { AxisOption } from "@/lib/axis-onboarding/types";

export type ResearchMethod = AxisOption & {
  minutes: string;
  difficulty: "やさしい" | "ふつう" | "ややむずかしい";
  links: Array<{ label: string; url: string; retrievedAt: string; dummy: boolean }>;
  steps: string[];
  optional?: boolean;
};

export const TARGET_ATTRIBUTES: Array<AxisOption & { group: string }> = [
  { id: "age_child", label: "子ども", group: "年代", scene: "18歳未満" },
  { id: "age_youth", label: "若い世代", group: "年代", scene: "学生〜20代" },
  { id: "age_adult", label: "働く世代", group: "年代", scene: "30〜50代" },
  { id: "age_senior", label: "高齢の人", group: "年代", scene: "65歳前後〜" },
  { id: "role_parent", label: "保護者・家族", group: "立場" },
  { id: "role_worker", label: "働く人", group: "立場" },
  { id: "role_owner", label: "店主・事業者", group: "立場" },
  { id: "role_student", label: "学生", group: "立場" },
  { id: "sit_busy", label: "時間に追われている", group: "状況" },
  { id: "sit_alone", label: "一人で抱えがち", group: "状況" },
  { id: "sit_rural", label: "地方・小さな町にいる", group: "地域" },
  { id: "sit_city", label: "都市部にいる", group: "地域" },
];

export const RESEARCH_METHODS: ResearchMethod[] = [
  {
    id: "stats",
    label: "統計を見る",
    scene: "対象層の人数や状況を、公的な数字から掴む",
    minutes: "15〜30分",
    difficulty: "ふつう",
    links: [
      {
        label: "e-Stat（政府統計）",
        url: "https://www.e-stat.go.jp/",
        retrievedAt: "2026-12-13",
        dummy: false,
      },
    ],
    steps: [
      "対象の年代・立場で検索する",
      "最新の調査年を確認する",
      "人数や割合をメモする",
      "分かったこと／意外／まだ分からないを書く",
    ],
  },
  {
    id: "reviews",
    label: "口コミを読む",
    scene: "既存サービスの低評価から困りごとを拾う",
    minutes: "20〜40分",
    difficulty: "やさしい",
    links: [
      {
        label: "Google 検索（サービス名 口コミ）",
        url: "https://www.google.com/",
        retrievedAt: "2026-12-13",
        dummy: false,
      },
    ],
    steps: [
      "似たサービス名で「口コミ」「使えない」などを検索する",
      "★が低いレビューを3件読む",
      "繰り返し出てくる不満をメモする",
      "分かったこと／意外／まだ分からないを書く",
    ],
  },
  {
    id: "sns",
    label: "SNSで声を探す",
    scene: "「〇〇 困った」などで実際の声を見る",
    minutes: "20〜40分",
    difficulty: "やさしい",
    links: [
      {
        label: "X（旧Twitter）検索",
        url: "https://x.com/explore",
        retrievedAt: "2026-12-13",
        dummy: false,
      },
    ],
    steps: [
      "ターゲット＋「困った」「つらい」で検索する",
      "具体的なエピソードが書かれた投稿を3件見る",
      "個人が特定できる情報は控えない",
      "分かったこと／意外／まだ分からないを書く",
    ],
  },
  {
    id: "search",
    label: "検索の動きを見る",
    scene: "何を探している人が多いかを見る",
    minutes: "15〜25分",
    difficulty: "ふつう",
    links: [
      {
        label: "Google トレンド",
        url: "https://trends.google.co.jp/trends/",
        retrievedAt: "2026-12-13",
        dummy: false,
      },
    ],
    steps: [
      "ターゲットに関するキーワードを入れる",
      "関連する検索語を眺める",
      "増えそうな困りごとの仮説を立てる",
      "分かったこと／意外／まだ分からないを書く",
    ],
  },
  {
    id: "try_service",
    label: "既存サービスを使ってみる",
    scene: "似たサービスを実際に触る",
    minutes: "30〜60分",
    difficulty: "ややむずかしい",
    links: [],
    steps: [
      "近いサービスを1つ選ぶ",
      "新規登録〜主要操作まで触る",
      "つまずいた点をメモする",
      "分かったこと／意外／まだ分からないを書く",
    ],
  },
  {
    id: "hearing",
    label: "ヒアリング（任意）",
    scene: "1人でOK。質問リストと依頼文のテンプレあり",
    minutes: "30〜60分",
    difficulty: "ふつう",
    optional: true,
    links: [],
    steps: [
      "依頼文テンプレをコピーして送る",
      "固定の質問リストで聞く（個人情報は書かない）",
      "回答を困りごとの言葉でメモする",
      "分かったこと／意外／まだ分からないを書く",
    ],
  },
];

export const HEARING_REQUEST_TEMPLATE = `お疲れさまです。
いま「〇〇な人が困っていること」を調べています。
15分ほど、経験を聞かせてもらえませんか。
個人が特定される内容は公開しません。`;

export const HEARING_QUESTIONS = [
  "最近いちばん困ったことは何ですか？",
  "そのとき、どう乗り越えましたか？",
  "あったら助かるものはありますか？",
];

export const PAIN_CATEGORIES: AxisOption[] = [
  { id: "no_time", label: "時間がない" },
  { id: "costly", label: "お金がかかる" },
  { id: "no_info", label: "情報がない" },
  { id: "short_staff", label: "人手が足りない" },
  { id: "tedious", label: "手間が多い" },
  { id: "isolated", label: "孤立している" },
  { id: "hard_to_use", label: "使いにくい" },
  { id: "anxious", label: "不安がある" },
];

export function aggregatePainCategories(
  records: Array<{ categories: string[] }>,
): Array<{ categoryId: string; count: number }> {
  const map = new Map<string, number>();
  for (const r of records) {
    for (const c of new Set(r.categories)) {
      map.set(c, (map.get(c) ?? 0) + 1);
    }
  }
  return [...map.entries()]
    .map(([categoryId, count]) => ({ categoryId, count }))
    .sort((a, b) => b.count - a.count || a.categoryId.localeCompare(b.categoryId));
}

/** AI失敗時の固定情報源（人が確認済み） */
export const FIXED_RESEARCH_SOURCES = [
  {
    id: "estat",
    title: "e-Stat 政府統計の総合窓口",
    url: "https://www.e-stat.go.jp/",
    note: "公的統計の入口。対象層の人数や状況を探すときに使う。",
    retrievedAt: "2026-12-13",
    needsReview: false,
  },
  {
    id: "cao-whitepaper",
    title: "内閣府 白書・報告書",
    url: "https://www.cao.go.jp/whitepaper.html",
    note: "分野別の現状整理。古い年次でないか要確認。",
    retrievedAt: "2026-12-13",
    needsReview: true,
  },
  {
    id: "mhlw",
    title: "厚生労働省 統計情報",
    url: "https://www.mhlw.go.jp/toukei/",
    note: "健康・労働・福祉まわりの統計。",
    retrievedAt: "2026-12-13",
    needsReview: false,
  },
];
