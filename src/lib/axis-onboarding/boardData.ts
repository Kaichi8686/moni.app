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

/** 許せなかったこと ↔ 変化語 1対1 */
export const FORGIVE_OPTIONS: Array<AxisOption & { tag: string; changeWordId: string }> = [
  {
    id: "fg_respect",
    label: "誰かが軽く扱われていた",
    tag: "respect",
    changeWordId: "respect",
    scene: "本当は、尊重されてほしかった",
    tags: ["respect"],
  },
  {
    id: "fg_rewarded",
    label: "努力が報われていなかった",
    tag: "rewarded",
    changeWordId: "rewarded",
    scene: "本当は、報われてほしかった",
    tags: ["rewarded"],
  },
  {
    id: "fg_opportunity",
    label: "情報や機会が届いていなかった",
    tag: "opportunity",
    changeWordId: "opportunity",
    scene: "本当は、機会が届いてほしかった",
    tags: ["opportunity"],
  },
  {
    id: "fg_time",
    label: "無駄な手間で時間が奪われていた",
    tag: "time_back",
    changeWordId: "time_back",
    scene: "本当は、時間が戻ってほしかった",
    tags: ["time_back"],
  },
  {
    id: "fg_bond",
    label: "孤立している人がいた",
    tag: "bond",
    changeWordId: "bond",
    scene: "本当は、つながってほしかった",
    tags: ["bond"],
  },
  {
    id: "fg_protected",
    label: "弱い立場の人が損をしていた",
    tag: "protected",
    changeWordId: "protected",
    scene: "本当は、守られてほしかった",
    tags: ["protected"],
  },
  {
    id: STORY_CANT_REMEMBER_ID,
    label: "思い出せない",
    tag: "",
    changeWordId: "",
    scene: "きっかけを変えて、もう一度試せます",
  },
];

export const SCENE1_OPTIONS: Array<AxisOption & { tag: string }> = [
  ...CONTRIBUTION_OPTIONS,
  {
    id: STORY_CANT_REMEMBER_ID,
    label: "思い出せない",
    tag: "",
    scene: "きっかけを変えて、もう一度試せます",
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
