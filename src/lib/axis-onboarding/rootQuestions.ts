import type { RootAnswerField } from "@/lib/axis-onboarding/types";

export type RootQuestion = {
  field: RootAnswerField;
  prompt: string;
  examples: [string, string, string];
  refs: Array<{ field: RootAnswerField; label: string }>;
};

/** 根っこの問いと、「思いつかない」の固定例。実在の個人は含めない。 */
export const ROOT_QUESTIONS: RootQuestion[] = [
  {
    field: "future",
    prompt: "10年後、どんな自分になっていたい?",
    examples: ["好きな仕事で、毎日が楽しい自分", "家族に安心を届けられる自分", "人から頼られる自分"],
    refs: [],
  },
  {
    field: "who",
    prompt: "誰の役に立ちたい?",
    examples: ["悩んでいる中高生", "忙しく働く人", "地元のお年寄り"],
    refs: [{ field: "future", label: "10年後" }],
  },
  {
    field: "problem",
    prompt: "その人の、どんな問題を解決したい?",
    examples: ["相談できる相手がいないこと", "時間が足りないこと", "学べる場所が少ないこと"],
    refs: [
      { field: "future", label: "10年後" },
      { field: "who", label: "誰の" },
    ],
  },
  {
    field: "reason",
    prompt: "なぜ、あなたがそれをやりたい?",
    examples: ["自分も同じことで悩んだから", "身近にいて放っておけないから", "自分の得意が役に立つから"],
    refs: [
      { field: "future", label: "10年後" },
      { field: "who", label: "誰の" },
      { field: "problem", label: "問題" },
    ],
  },
];

export const ROOT_SENTENCE_REFS: Array<{ field: RootAnswerField; label: string }> = [
  { field: "future", label: "10年後" },
  { field: "who", label: "誰の" },
  { field: "problem", label: "問題" },
  { field: "reason", label: "なぜ" },
];

export const ROOT_QUESTION_BY_FIELD = new Map(ROOT_QUESTIONS.map((question) => [question.field, question]));
