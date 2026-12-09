import type { WhyOption } from "@/lib/why/types";

/** 問い0 — 誰のため */
export const Q0_OPTIONS: WhyOption[] = [
  { id: "children", label: "子ども" },
  { id: "youth", label: "若い世代" },
  { id: "family", label: "家族" },
  { id: "workers", label: "働く人" },
  { id: "elderly", label: "高齢の人" },
  { id: "hometown", label: "地域・故郷" },
  { id: "distant", label: "遠い国の誰か" },
  { id: "unsure", label: "まだ分からない" },
];

/** @deprecated use Q0_OPTIONS */
export const BENEFICIARY_OPTIONS = Q0_OPTIONS;

/** 問い1 — お金の心配がない1年 */
export const Q1_OPTIONS: WhyOption[] = [
  { id: "make", label: "何かを作る" },
  { id: "teach", label: "誰かに教える" },
  { id: "travel", label: "世界を旅する" },
  { id: "support", label: "困っている人を支える" },
  { id: "research", label: "研究に没頭する" },
  { id: "place", label: "場を作る" },
  { id: "rest", label: "休む" },
  { id: "unsure", label: "まだ分からない" },
];

/** 問い2a — 場所 */
export const Q2_PLACE_OPTIONS: WhyOption[] = [
  { id: "city", label: "都会" },
  { id: "rural", label: "地方" },
  { id: "abroad", label: "海外" },
  { id: "nature", label: "自然の中" },
  { id: "sea", label: "海の近く" },
  { id: "anywhere", label: "場所にこだわらない" },
  { id: "unsure", label: "まだ分からない" },
];

/** 問い2b — 立場 */
export const Q2_ROLE_OPTIONS: WhyOption[] = [
  { id: "maker", label: "作る人" },
  { id: "nurturer", label: "育てる人" },
  { id: "supporter", label: "支える人" },
  { id: "teller", label: "伝える人" },
  { id: "connector", label: "つなぐ人" },
  { id: "explorer", label: "探る人" },
  { id: "unsure", label: "まだ分からない" },
];

/** 問い3 — 10年後にうれしい一言 */
export const Q3_OPTIONS: WhyOption[] = [
  { id: "kept_going", label: "あなたのおかげで続けられた" },
  { id: "helped", label: "これがあって助かった" },
  { id: "opened", label: "こんな世界があるんだと知った" },
  { id: "fun_together", label: "一緒にやれて楽しかった" },
  { id: "understood", label: "分かってもらえた気がした" },
  { id: "brave", label: "一歩踏み出せた" },
  { id: "unsure", label: "まだ分からない" },
];

/** 問い4 — 子どもの頃 */
export const Q4_OPTIONS: WhyOption[] = [
  { id: "build", label: "作る" },
  { id: "collect", label: "集める" },
  { id: "teach", label: "教える" },
  { id: "explore", label: "探検する" },
  { id: "story", label: "物語を考える" },
  { id: "laugh", label: "誰かを笑わせる" },
  { id: "draw", label: "描く・書く" },
  { id: "unsure", label: "まだ分からない" },
];

/** 問い5 — 苦にならないこと */
export const Q5_OPTIONS: WhyOption[] = [
  { id: "detail", label: "細かい作業を繰り返すこと" },
  { id: "listen", label: "人の話を長く聴くこと" },
  { id: "organize", label: "散らかったものを整えること" },
  { id: "explain", label: "難しいことをかみ砕いて説明すること" },
  { id: "wait", label: "結果が出るまで待つこと" },
  { id: "start", label: "何もないところから始めること" },
  { id: "unsure", label: "まだ分からない" },
];

/** 問い6 — やりたくないこと */
export const Q6_OPTIONS: WhyOption[] = [
  { id: "deceive", label: "人をだます" },
  { id: "disposable", label: "人や物を使い捨てにする" },
  { id: "environment", label: "環境を壊す" },
  { id: "no_time", label: "自分の時間を失う" },
  { id: "exploit", label: "弱い立場の人から搾り取る" },
  { id: "silence", label: "声を上げられない人を無視する" },
  { id: "unsure", label: "まだ分からない" },
];

/** 問い7 — 変えられる分野 */
export const Q7_FIELD_OPTIONS: WhyOption[] = [
  { id: "poverty", label: "貧困・飢餓" },
  { id: "education", label: "教育" },
  { id: "health", label: "医療" },
  { id: "environment", label: "環境" },
  { id: "isolation", label: "孤立・孤独" },
  { id: "work", label: "働く環境" },
  { id: "local", label: "地方・地域" },
  { id: "nearby", label: "身近な誰かの困りごと" },
  { id: "skip", label: "選ばない" },
];

/** 問い7 follow — それでも関わりたい理由 */
export const Q7_REASON_OPTIONS: WhyOption[] = [
  { id: "close", label: "自分の近くにある課題だから" },
  { id: "skill", label: "自分の得意が活きそうだから" },
  { id: "curious", label: "まだ知らないことが気になるから" },
  { id: "together", label: "誰かと一緒に進められそうだから" },
  { id: "small", label: "小さくても関わりたいから" },
  { id: "unsure", label: "まだ分からない" },
];

/** 問い8 — 最初の選択の確認 */
export const Q8_OPTIONS: WhyOption[] = [
  { id: "same", label: "同じ" },
  { id: "changed", label: "変わった" },
  { id: "unsure", label: "まだ分からない" },
];

export const REREAD_OPTIONS: WhyOption[] = [
  { id: "yes", label: "はい" },
  { id: "somewhat", label: "少し違う" },
  { id: "rewrite", label: "書き直したい" },
];

export const WHY_PROMPTS = {
  q0: "あなたは、誰のためになりたい？",
  q1: "一生お金の心配がないなら、最初の1年、何に時間を使う？",
  q2: "生まれ直せるなら、どんな場所で、どんな人として生きたい？",
  q2_place: "まずは、場所から",
  q2_role: "つづいて、立場は",
  q3: "10年後、誰かから言われて一番うれしい一言は？",
  q4: "子どもの頃、時間を忘れてやっていたことは？",
  q5: "人には大変そうと言われるのに、自分は苦にならないことは？",
  q6: "お金が儲かっても、絶対にやりたくないことは？",
  q7_field: "あなたが変えられるとしたら、どの分野？",
  q7_reason: "この課題に、あなたが関わらなくても世界は進みます。それでも関わりたい理由は？",
  q8_prefix: "最初にあなたが選んだのは",
  q8_suffix: "でした。今も同じですか？",
} as const;
