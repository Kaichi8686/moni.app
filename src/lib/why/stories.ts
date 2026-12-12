import type { WhyOption } from "@/lib/why/types";

export type StoryId = "1" | "2" | "3";

export type StoryStepId = "action" | "note" | "outcome" | "feeling" | "forgive" | "want";

export type StoryDef = {
  id: StoryId;
  title: string;
  /** 物語3は forgive → note → want → feeling */
  kind: "positive" | "regret";
};

export const STORIES: StoryDef[] = [
  { id: "1", title: "夢中になって、うまくいった場面", kind: "positive" },
  { id: "2", title: "誰かの役に立てて、心から嬉しかった場面", kind: "positive" },
  { id: "3", title: "悔しくて、許せなかった場面", kind: "regret" },
];

export const STORY_CANT_REMEMBER_ID = "cant_remember";

export const STORY_RETRY_HINTS: WhyOption[] = [
  { id: "childhood", label: "子どもの頃" },
  { id: "school", label: "学生時代" },
  { id: "work", label: "仕事" },
  { id: "family", label: "家族の中" },
];

/** 物語1・2「何をしていた?」— 貢献語タグ */
export const STORY_ACTION_OPTIONS: Array<WhyOption & { tag: string }> = [
  {
    id: "act_teach",
    label: "誰かに教えていた",
    tag: "teach",
    scene: "分からない人が、少し分かった顔をした",
  },
  {
    id: "act_make",
    label: "何かを作っていた",
    tag: "make",
    scene: "まだないものが、手の中で形になった",
  },
  {
    id: "act_connect",
    label: "人と人をつないでいた",
    tag: "connect",
    scene: "知らなかった同士が、話し始めた",
  },
  {
    id: "act_arrange",
    label: "ばらばらなものを整えていた",
    tag: "arrange",
    scene: "散らかったものが、すっと収まった",
  },
  {
    id: "act_research",
    label: "調べて考え抜いていた",
    tag: "research",
    scene: "答えの輪郭が、少し見えてきた",
  },
  {
    id: "act_listen",
    label: "誰かの話を聴いていた",
    tag: "listen",
    scene: "相手の肩の力が、少し落ちた",
  },
  {
    id: "act_convey",
    label: "大事なことを伝えていた",
    tag: "convey",
    scene: "言葉が届いて、目が動いた",
  },
  {
    id: "act_draw",
    label: "絵や形で表していた",
    tag: "draw",
    scene: "見えない想いが、見えるものになった",
  },
  {
    id: STORY_CANT_REMEMBER_ID,
    label: "思い出せない",
    tag: "",
    scene: "きっかけを変えて、もう一度試せます",
  },
];

/** 物語1・2「周りはどうなった?」— 変化語タグ */
export const STORY_OUTCOME_OPTIONS: Array<WhyOption & { tag: string }> = [
  { id: "out_ease", label: "楽になっていた", tag: "ease", scene: "息が、少し深くなった" },
  { id: "out_advance", label: "前に進めていた", tag: "advance", scene: "止まっていた足が動いた" },
  {
    id: "out_discover",
    label: "新しい世界を知っていた",
    tag: "discover",
    scene: "視界の外に、道があった",
  },
  { id: "out_smile", label: "笑顔になっていた", tag: "smile", scene: "表情が、ふっと緩んだ" },
  { id: "out_bond", label: "つながっていた", tag: "bond", scene: "一人ではなかった" },
  {
    id: "out_confidence",
    label: "自信を持てていた",
    tag: "confidence",
    scene: "「できるかも」が生まれた",
  },
  {
    id: STORY_CANT_REMEMBER_ID,
    label: "思い出せない",
    tag: "",
    scene: "きっかけを変えて、もう一度試せます",
  },
];

/** 物語1・2・3「そのとき、自分はどう感じた?」（タグなし） */
export const STORY_FEELING_OPTIONS: WhyOption[] = [
  { id: "feel_warm", label: "温かかった", scene: "胸の奥が、静かに熱い" },
  { id: "feel_proud", label: "誇らしかった", scene: "自分でも、少し認めた" },
  { id: "feel_calm", label: "落ち着いた", scene: "息が、整った" },
  { id: "feel_alive", label: "生きている感じがした", scene: "時間が、濃くなった" },
  { id: "feel_sad", label: "悲しかった", scene: "胸が、ぎゅっとなった" },
  { id: "feel_angry", label: "腹が立った", scene: "許せない、が残った" },
  { id: "feel_unsure", label: "うまく言えない", scene: "言葉にならなくてもいい" },
];

/** 物語3「何が許せなかった?」— 変化語（逆側）+ やらないことの素材 */
export const STORY_FORGIVE_OPTIONS: Array<WhyOption & { tag: string }> = [
  {
    id: "fg_respect",
    label: "誰かが軽く扱われていた",
    tag: "respect",
    scene: "その人の尊厳が、削られていた",
  },
  {
    id: "fg_rewarded",
    label: "努力が報われていなかった",
    tag: "rewarded",
    scene: "頑張ったのに、届かなかった",
  },
  {
    id: "fg_opportunity",
    label: "情報や機会が届いていなかった",
    tag: "opportunity",
    scene: "知りたかった人に、届いていなかった",
  },
  {
    id: "fg_time",
    label: "無駄な手間で時間が奪われていた",
    tag: "time_back",
    scene: "戻らない時間が、溶けていった",
  },
  {
    id: "fg_bond",
    label: "孤立している人がいた",
    tag: "bond",
    scene: "そばに誰もいなかった",
  },
  {
    id: "fg_protected",
    label: "弱い立場の人が損をしていた",
    tag: "protected",
    scene: "声の小さい人ほど、負担がいった",
  },
  {
    id: STORY_CANT_REMEMBER_ID,
    label: "思い出せない",
    tag: "",
    scene: "きっかけを変えて、もう一度試せます",
  },
];

/** 物語3「本当はどうなってほしかった?」— 変化語 */
export const STORY_WANT_OPTIONS: Array<WhyOption & { tag: string }> = [
  { id: "want_respect", label: "尊重されてほしかった", tag: "respect" },
  { id: "want_rewarded", label: "報われてほしかった", tag: "rewarded" },
  { id: "want_opportunity", label: "機会が届いてほしかった", tag: "opportunity" },
  { id: "want_time", label: "時間が戻ってほしかった", tag: "time_back" },
  { id: "want_bond", label: "つながってほしかった", tag: "bond" },
  { id: "want_protected", label: "守られてほしかった", tag: "protected" },
  { id: "want_ease", label: "楽になってほしかった", tag: "ease" },
  { id: "want_advance", label: "前に進んでほしかった", tag: "advance" },
  {
    id: STORY_CANT_REMEMBER_ID,
    label: "思い出せない",
    tag: "",
    scene: "きっかけを変えて、もう一度試せます",
  },
];

export function optionTag(
  options: Array<WhyOption & { tag?: string }>,
  optionId: string | null | undefined,
): string | null {
  if (!optionId || optionId === STORY_CANT_REMEMBER_ID) return null;
  return options.find((o) => o.id === optionId)?.tag || null;
}
