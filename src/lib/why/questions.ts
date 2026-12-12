import type { WhyOption } from "@/lib/why/types";

/** 問いB — 誰のため（既存問い0を維持） */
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

/** 問いD — お金の心配がない1年（貢献語タグ付き） */
export const D_MONEY_OPTIONS: Array<WhyOption & { tag: string }> = [
  { id: "make", label: "何かを作る", tag: "make", scene: "手を動かして、まだないものを形にする" },
  { id: "teach", label: "誰かに教える", tag: "teach", scene: "分かった瞬間の顔を見たい" },
  { id: "connect", label: "人と人をつなぐ", tag: "connect", scene: "ばらばらな人を、近づけたい" },
  { id: "arrange", label: "場や仕組みを整える", tag: "arrange", scene: "乱れたものを、静かに直す" },
  { id: "research", label: "調べて考え抜く", tag: "research", scene: "答えが見えるまで掘り下げる" },
  { id: "listen", label: "誰かの話を聴く", tag: "listen", scene: "黙って聞く時間が、苦にならない" },
  { id: "convey", label: "大事なことを伝える", tag: "convey", scene: "言葉が届く瞬間を見たい" },
  { id: "draw", label: "絵や形で表す", tag: "draw", scene: "見えない想いを、見えるものに" },
  { id: "unsure", label: "まだ分からない", tag: "", scene: "選べなくても大丈夫です" },
];

/** 後方互換エイリアス（旧名参照のテスト用） */
export const Q1_OPTIONS = D_MONEY_OPTIONS;

/** 問いD — 10年後にうれしい一言（変化語タグ付き） */
export const D_PRAISE_OPTIONS: Array<WhyOption & { tag: string }> = [
  {
    id: "kept_going",
    label: "あなたのおかげで続けられた",
    tag: "advance",
    scene: "途中で折れそうだった、その人から",
  },
  {
    id: "helped",
    label: "これがあって助かった",
    tag: "ease",
    scene: "困った夜に、手が届いたとき",
  },
  {
    id: "opened",
    label: "こんな世界があるんだと知った",
    tag: "discover",
    scene: "視界が少し広がった瞬間",
  },
  {
    id: "fun_together",
    label: "一緒にやれて楽しかった",
    tag: "smile",
    scene: "同じ方向を見て走った日々",
  },
  { id: "unsure", label: "まだ分からない", tag: "", scene: "今は、はっきりしなくてもいい" },
];

export const Q3_OPTIONS = D_PRAISE_OPTIONS;

export const REREAD_OPTIONS: WhyOption[] = [
  { id: "yes", label: "はい" },
  { id: "somewhat", label: "少し違う" },
  { id: "rewrite", label: "書き直したい" },
];

export const AXIS_CONFIRM_OPTIONS: WhyOption[] = [
  { id: "yes", label: "はい" },
  { id: "somewhat", label: "少し違う" },
  { id: "rewrite", label: "書き直す" },
];

export const WHY_PROMPTS = {
  intro_title: "まず、いちばん内側の「Why」を探します",
  intro_note: "正解はありません。思い出すことから始めます。",
  intro_cta: "始める",
  intro_meta: "セッション1 ・ Why ・ 約12分",
  q0: "あなたは、誰のためになりたい？",
  d_money: "一生お金の心配がないなら、最初の1年、何に時間を使う？",
  d_praise: "10年後、誰かから言われて一番うれしい一言は？",
  themes_title: "共通する言葉を見つける",
  themes_note_overlap: "重なった言葉です。いちばん近いものを、それぞれ1つ選んでください。",
  themes_note_none:
    "重なりは見つかりませんでした。いちばん近いと感じるものを選んでください。",
  axis_title: "軸の一文を、自分の言葉で書いてください",
  axis_form_mid: "ことで、",
  axis_form_end: "になってほしい",
  axis_who: "誰のために",
  axis_avoid: "やらないこと",
  axis_confirm: "声に出して読んで、自分の言葉だと感じる？",
  axis_save: "軸の一文を保存する",
  done_title: "あなたの軸の一文",
  done_cta: "How と What へ進む",
  paused_title: "ここまで保存しました",
  paused_note: "続きから、いつでも戻れます。",
  story_later: "あとで続ける",
  story_note_label: "どんな場面だった？（任意）",
} as const;
