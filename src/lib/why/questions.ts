import type { WhyOption } from "@/lib/why/types";

/** 問い0 — 誰のため */
export const Q0_OPTIONS: WhyOption[] = [
  { id: "children", label: "子ども", scene: "まだ何にでもなれる、小さな誰か" },
  { id: "youth", label: "若い世代", scene: "進路や仕事を決めかねている人" },
  { id: "family", label: "家族", scene: "いちばん近くで、毎日顔を合わせる人" },
  { id: "workers", label: "働く人", scene: "毎日遅くまで働いて、疲れている人" },
  { id: "elderly", label: "高齢の人", scene: "長く生きてきて、いま一人で暮らす人" },
  { id: "hometown", label: "地域・故郷", scene: "自分が育った町、これから離れる町" },
  { id: "distant", label: "遠い国の誰か", scene: "顔も知らないけれど、同じ時代を生きる人" },
  { id: "unsure", label: "まだ分からない", scene: "選べなくても、そのまま進めます" },
];

export const BENEFICIARY_OPTIONS = Q0_OPTIONS;

/** 問い1 — お金の心配がない1年 */
export const Q1_OPTIONS: WhyOption[] = [
  { id: "make", label: "何かを作る", scene: "手を動かして、まだないものを形にする" },
  { id: "teach", label: "誰かに教える", scene: "分かった瞬間の顔を見たい" },
  { id: "travel", label: "世界を旅する", scene: "知らない街の空気を吸う" },
  { id: "support", label: "困っている人を支える", scene: "そばにいて、荷物を少し持つ" },
  { id: "research", label: "研究に没頭する", scene: "答えが見えるまで掘り下げる" },
  { id: "place", label: "場を作る", scene: "人が集まる場所を整える" },
  { id: "rest", label: "休む", scene: "何もしない時間を、大事にする" },
  { id: "unsure", label: "まだ分からない", scene: "選べなくても大丈夫です" },
];

/** 問い2a — 場所（pair用・2列グリッド） */
export const Q2_PLACE_OPTIONS: WhyOption[] = [
  { id: "city", label: "都会" },
  { id: "rural", label: "地方" },
  { id: "abroad", label: "海外" },
  { id: "nature", label: "自然の中" },
];

/** 問い2b — 立場（pair用） */
export const Q2_ROLE_OPTIONS: WhyOption[] = [
  { id: "maker", label: "作る人" },
  { id: "nurturer", label: "育てる人" },
  { id: "supporter", label: "支える人" },
  { id: "teller", label: "伝える人" },
];

/** 問い3 — 10年後にうれしい一言 */
export const Q3_OPTIONS: WhyOption[] = [
  { id: "kept_going", label: "あなたのおかげで続けられた", scene: "途中で折れそうだった、その人から" },
  { id: "helped", label: "これがあって助かった", scene: "困った夜に、手が届いたとき" },
  { id: "opened", label: "こんな世界があるんだと知った", scene: "視界が少し広がった瞬間" },
  { id: "fun_together", label: "一緒にやれて楽しかった", scene: "同じ方向を見て走った日々" },
  { id: "understood", label: "分かってもらえた気がした", scene: "言葉にしづらい想いが届いた" },
  { id: "brave", label: "一歩踏み出せた", scene: "怖かった扉を、開けたあと" },
  { id: "unsure", label: "まだ分からない", scene: "今は、はっきりしなくてもいい" },
];

/** 問い4 — 子どもの頃 */
export const Q4_OPTIONS: WhyOption[] = [
  { id: "build", label: "作る", scene: "積み木でも絵でも、手が止まらなかった" },
  { id: "collect", label: "集める", scene: "好きなものを並べて眺めていた" },
  { id: "teach", label: "教える", scene: "知ったことを誰かに話したくなった" },
  { id: "explore", label: "探検する", scene: "角を曲がると、新しい場所があった" },
  { id: "story", label: "物語を考える", scene: "頭の中で、まだない話が続いていた" },
  { id: "laugh", label: "誰かを笑わせる", scene: "その笑顔が、一番のごほうびだった" },
  { id: "draw", label: "描く・書く", scene: "紙の上に、気持ちを逃がしていた" },
  { id: "unsure", label: "まだ分からない", scene: "思い出せなくても進めます" },
];

/** 問い5 — 苦にならないこと */
export const Q5_OPTIONS: WhyOption[] = [
  { id: "detail", label: "細かい作業を繰り返すこと", scene: "同じ工程でも、飽きない" },
  { id: "listen", label: "人の話を長く聴くこと", scene: "黙って聞く時間が、苦にならない" },
  { id: "organize", label: "散らかったものを整えること", scene: "乱れた場所を、静かに直す" },
  { id: "explain", label: "難しいことをかみ砕いて説明すること", scene: "伝わるまで言い方を変える" },
  { id: "wait", label: "結果が出るまで待つこと", scene: "焦らず、熟すのを待てる" },
  { id: "start", label: "何もないところから始めること", scene: "白紙のまま、手を動かせる" },
  { id: "unsure", label: "まだ分からない", scene: "今は言葉にできなくてもいい" },
];

/** 問い6 — やりたくないこと */
export const Q6_OPTIONS: WhyOption[] = [
  { id: "deceive", label: "人をだます", scene: "都合のいい嘘で、前に進むこと" },
  { id: "disposable", label: "人や物を使い捨てにする", scene: "使い終わったら、捨てる前提" },
  { id: "environment", label: "環境を壊す", scene: "あとから戻らない傷をつけること" },
  { id: "no_time", label: "自分の時間を失う", scene: "自分の一日が、残らない働き方" },
  { id: "exploit", label: "弱い立場の人から搾り取る", scene: "声の小さい人ほど、負担を負わせる" },
  { id: "silence", label: "声を上げられない人を無視する", scene: "見えているのに、通り過ぎること" },
  { id: "unsure", label: "まだ分からない", scene: "あとで言葉にしてもいい" },
];

/** 問い7 — 変えられる分野 */
export const Q7_FIELD_OPTIONS: WhyOption[] = [
  { id: "poverty", label: "貧困・飢餓", scene: "食べる・暮らすの土台" },
  { id: "education", label: "教育", scene: "学ぶ機会と、学び方" },
  { id: "health", label: "医療", scene: "体と心のケア" },
  { id: "environment", label: "環境", scene: "空気、水、これから住む場所" },
  { id: "isolation", label: "孤立・孤独", scene: "つながれずにいる人" },
  { id: "work", label: "働く環境", scene: "働き方と、働きがい" },
  { id: "local", label: "地方・地域", scene: "町の続きと、人の居場所" },
  { id: "nearby", label: "身近な誰かの困りごと", scene: "顔の見える、すぐ隣の課題" },
  { id: "skip", label: "選ばない", scene: "今は、分野を決めなくていい" },
];

/** 問い7 follow — それでも関わりたい理由 */
export const Q7_REASON_OPTIONS: WhyOption[] = [
  { id: "close", label: "自分の近くにある課題だから", scene: "遠い話ではなく、手の届く距離" },
  { id: "skill", label: "自分の得意が活きそうだから", scene: "持っているものが、役に立ちそう" },
  { id: "curious", label: "まだ知らないことが気になるから", scene: "分からないまま、放っておけない" },
  { id: "together", label: "誰かと一緒に進められそうだから", scene: "一人で抱えなくてもいい気がする" },
  { id: "small", label: "小さくても関わりたいから", scene: "大きな変化でなくてもいい" },
  { id: "unsure", label: "まだ分からない", scene: "責めなくて大丈夫です" },
];

/** 問い8 — 最初の選択の確認 */
export const Q8_OPTIONS: WhyOption[] = [
  { id: "same", label: "同じ", scene: "最初の感覚のままでいい" },
  { id: "changed", label: "変わった", scene: "今の気持ちで、選び直す" },
  { id: "unsure", label: "まだ分からない", scene: "決めきれなくても進めます" },
];

export const REREAD_OPTIONS: WhyOption[] = [
  { id: "yes", label: "はい" },
  { id: "somewhat", label: "少し違う" },
  { id: "rewrite", label: "書き直したい" },
];

export const WHY_PROMPTS = {
  intro_title: "ここから、あなたの「Why」をつくります",
  intro_meta: "全9問 ・ 約10分",
  intro_note: "正解はありません。途中で休めます。",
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
  words_title: "あなたが選んだ言葉",
  words_note:
    "診断ではありません。選んだ言葉をそのまま並べています。次は、これを見ながらWhyを自分の言葉で書きます。",
  paused_title: "ここまで保存しました",
  paused_note: "続きから、いつでも戻れます。",
} as const;
