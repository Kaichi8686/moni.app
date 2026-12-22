import type { AxisOption } from "@/lib/axis-onboarding/types";
import { Q0_OPTIONS } from "@/lib/why/questions";
import { STORY_CANT_REMEMBER_ID, STORY_RETRY_HINTS } from "@/lib/why/stories";
import { CHANGE_WORDS, CONTRIBUTION_WORDS } from "@/lib/why/words";

export { STORY_CANT_REMEMBER_ID, STORY_RETRY_HINTS };

export const WHO_OPTIONS: AxisOption[] = [
  ...Q0_OPTIONS.filter((o) => o.id !== "unsure"),
  { id: "other", label: "ほかにある", scene: "リストにない相手を、自分の言葉で足せます" },
  { id: "unsure", label: "まだ分からない", scene: "選べなくても、そのまま進めます" },
];

const CONTRIBUTION_SCENES: Record<string, string> = {
  teach: "分からない人が、少し分かった顔をした",
  make: "まだないものが、手の中で形になった",
  connect: "知らなかった同士が、話し始めた",
  arrange: "散らかったものが、すっと収まった",
  research: "答えの輪郭が、少し見えてきた",
  listen: "相手の肩の力が、少し落ちた",
  convey: "言葉が届いて、目が動いた",
  draw: "見えない想いが、見えるものになった",
};

export const CONTRIBUTION_OPTIONS: Array<AxisOption & { tag: string }> = CONTRIBUTION_WORDS.map(
  (w) => ({
    id: w.id,
    label: w.label,
    tag: w.id,
    scene: CONTRIBUTION_SCENES[w.id],
    tags: [w.id],
  }),
);

export const CHANGE_OPTIONS: Array<AxisOption & { tag: string }> = CHANGE_WORDS.map((w) => ({
  id: w.id,
  label: w.label === "自信を持つ" ? "自信を持てる" : w.label,
  tag: w.id,
  tags: [w.id],
}));

/** 許せなかったこと ↔ 変化語 1対1。タグIDは変えない */
export const FORGIVE_OPTIONS: Array<
  AxisOption & { tag: string; changeWordId: string; after?: string }
> = [
  {
    id: "fg_respect",
    label: "人が軽く扱われているのを見ると、耐えられない",
    tag: "respect",
    changeWordId: "respect",
    after: "本当は、大切にされてほしい",
    tags: ["respect"],
  },
  {
    id: "fg_rewarded",
    label: "頑張っている人が報われないのが、悔しい",
    tag: "rewarded",
    changeWordId: "rewarded",
    after: "本当は、報われてほしい",
    tags: ["rewarded"],
  },
  {
    id: "fg_opportunity",
    label: "知っていれば救われた人がいるのが、歯がゆい",
    tag: "opportunity",
    changeWordId: "opportunity",
    after: "本当は、必要な情報が届いてほしい",
    tags: ["opportunity"],
  },
  {
    id: "fg_time",
    label: "意味のない手間で時間が消えるのが、許せない",
    tag: "time_back",
    changeWordId: "time_back",
    after: "本当は、時間が戻ってほしい",
    tags: ["time_back"],
  },
  {
    id: "fg_bond",
    label: "一人で抱え込んでいる人を見ると、放っておけない",
    tag: "bond",
    changeWordId: "bond",
    after: "本当は、つながってほしい",
    tags: ["bond"],
  },
  {
    id: "fg_protected",
    label: "弱い立場の人が損をするのが、納得できない",
    tag: "protected",
    changeWordId: "protected",
    after: "本当は、守られてほしい",
    tags: ["protected"],
  },
  {
    id: STORY_CANT_REMEMBER_ID,
    label: "思い出せない",
    tag: "",
    changeWordId: "",
  },
];

const SCENE1_LABELS: Record<string, string> = {
  teach: "つい、人に教えてしまう",
  make: "気づくと、何か作り始めている",
  connect: "人と人を、つなぎたくなる",
  arrange: "散らかっていると、整えたくなる",
  research: "気になると、とことん調べてしまう",
  listen: "人の話を、最後まで聞いてしまう",
  convey: "思ったことを、伝えたくなる",
  draw: "頭の中を、絵や図にしてしまう",
};

/** 枠2の表示ラベル。id と tag は貢献語のまま */
export const SCENE1_OPTIONS: Array<AxisOption & { tag: string }> = [
  ...CONTRIBUTION_OPTIONS.map((o) => ({
    id: o.id,
    label: SCENE1_LABELS[o.id] ?? o.label,
    tag: o.tag,
    tags: o.tags,
  })),
  {
    id: STORY_CANT_REMEMBER_ID,
    label: "思い出せない",
    tag: "",
  },
];

export const SCENE_LINES = {
  scene1: "ふと、あの日のことが浮かぶ。",
  scene2: "誰かに、ありがとうと言われた日。",
  scene3: "どうしても、許せなかったことがある。",
  extra: "もうひとつ、場面を足してみる。",
} as const;

export const WHY_SLOT_META = [
  { id: "who" as const, title: "誰のため", minutes: "約1分", position: "場面 1/4" },
  { id: "scene1" as const, title: "夢中になれた場面", minutes: "約1分", position: "場面 2/4" },
  { id: "scene2" as const, title: "「ありがとう」の場面", minutes: "約1分", position: "場面 3/4" },
  { id: "scene3" as const, title: "許せなかった場面", minutes: "約1分", position: "場面 4/4" },
  { id: "overlap" as const, title: "重なった言葉", minutes: "約1分", position: "言葉" },
  { id: "draft" as const, title: "軸の一文", minutes: "約1分", position: "一文" },
];

export const MEANS_WORDS = ["アプリ", "サービス", "ソフト", "サイト", "ツール", "プロダクト", "仕組み"];
