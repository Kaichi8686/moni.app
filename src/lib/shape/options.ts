import type { WhyOption } from "@/lib/why/types";
import type { ShapeForm } from "@/lib/shape/types";

export const SHAPE_LIKE_REASONS: WhyOption[] = [
  { id: "clear", label: "使い方が分かりやすそう" },
  { id: "mechanism", label: "仕組みが面白い" },
  { id: "stance", label: "相手への向き合い方が好き" },
  { id: "want_make", label: "自分もこういうものを作りたい" },
];

export const SHAPE_DISLIKE_REASONS: WhyOption[] = [
  { id: "too_big", label: "規模が大きすぎる" },
  { id: "wrong_audience", label: "相手がずれている" },
  { id: "wrong_way", label: "やり方が合わない" },
  { id: "closer", label: "もっと身近にしたい" },
];

/** 掛け合わせの固定リスト（問い4・5の回答の後ろに追加） */
/** 貢献語と揃えた固定リスト（How の追加候補） */
export const SHAPE_STRENGTH_OPTIONS: WhyOption[] = [
  { id: "teach", label: "教える" },
  { id: "make", label: "作る" },
  { id: "connect", label: "つなぐ" },
  { id: "arrange", label: "整える" },
  { id: "convey", label: "伝える" },
  { id: "research", label: "調べる" },
  { id: "listen", label: "聴く" },
  { id: "draw", label: "描く" },
];

export const SHAPE_FORM_OPTIONS: Array<WhyOption & { form: ShapeForm }> = [
  {
    id: "app",
    form: "app",
    label: "アプリ・ソフト",
    scene: "画面の中で使ってもらうもの",
  },
  {
    id: "object",
    form: "object",
    label: "モノ",
    scene: "手に取って使ってもらうもの",
  },
  {
    id: "place",
    form: "place",
    label: "場",
    scene: "人が集まって何かが起きる場所",
  },
  {
    id: "system",
    form: "system",
    label: "仕組み・サービス",
    scene: "人や仕事の流れを変えるもの",
  },
  {
    id: "unknown",
    form: "unknown",
    label: "まだ分からない",
    scene: "選べなくても進めます",
  },
];

/** 形の行に添える実在例（固定の一言。事例データとは別） */
export const SHAPE_FORM_REAL_EXAMPLE: Record<ShapeForm, string> = {
  app: "例: Be My Eyes",
  object: "例: LifeStraw",
  place: "例: こども食堂",
  system: "例: M-Pesa",
  unknown: "",
};

export const SHAPE_FORM_LABEL: Record<ShapeForm, string> = {
  app: "アプリ・ソフト",
  object: "モノ",
  place: "場",
  system: "仕組み・サービス",
  unknown: "まだ分からない",
};

export const SHAPE_PROMPTS = {
  intro_title: "次は、How と What です",
  intro_who_prefix: "あなたの軸の一文は、これでしたね。",
  intro_note: "得意なことと流儀を決め、実例を見てから種を書きます。",
  intro_cta: "始める",
  combine_title: "得意なことは？",
  combine_prior_label: "これまでに選んだもの",
  combine_more_label: "追加で選べます",
  combine_template: "あなたが「{strengths}」を得意なら、「{who}」の人に何ができる?",
  combine_note_label: "一言あれば（任意）",
  form_title: "あなたが作りたいのは、どれに近い?",
  seed_title: "作りたいものの種を、一行で書いてください",
  seed_note: "うまく書けなくて大丈夫です。あとで何度でも書き直せます。",
  seed_assemble: "選んだ言葉で一行をつくる",
  seed_assemble_hint: "得意・誰の・形（と好きな事例）を、固定の型にはめるだけです。AIは使いません。",
  seed_save: "種を保存する",
  seed_defer: "まだ書けない",
  seed_done_title: "あなたの種",
  seed_restart: "最初からやり直す",
  paused_title: "ここまで保存しました",
  paused_note: "続きから、いつでも戻れます。",
  examples_note: "種を決める手がかりとして、実在のものをいくつか見ます。好きか違うかだけ選んでください。",
} as const;
