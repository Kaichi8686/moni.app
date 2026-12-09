import type { WhyOption } from "@/lib/why/types";

export const BENEFICIARY_OPTIONS: WhyOption[] = [
  { id: "children", label: "子ども" },
  { id: "youth", label: "若い世代" },
  { id: "family", label: "親・家族" },
  { id: "workers", label: "働く人" },
  { id: "elderly", label: "高齢の人" },
  { id: "hometown", label: "地域・故郷" },
  { id: "distant", label: "遠い国の誰か" },
  { id: "unsure", label: "まだ分からない" },
];

export const EMOTION_OPTIONS: WhyOption[] = [
  { id: "anger", label: "怒り" },
  { id: "sadness", label: "悲しみ" },
  { id: "powerless", label: "無力感" },
  { id: "unreal", label: "実感が湧かない" },
  { id: "other", label: "別の感情" },
];

export const UNREAL_WHY_OPTIONS: WhyOption[] = [
  { id: "far", label: "自分の生活から遠いから" },
  { id: "numbers", label: "数字だけだと想像しにくいから" },
  { id: "heard", label: "聞いたことはあるが、初めて深く考えたから" },
  { id: "busy", label: "今の自分の課題で頭がいっぱいだから" },
  { id: "other", label: "ほかの理由" },
];

/** 事実ごとの原因候補（複数選択可） */
export const CAUSE_OPTIONS_BY_FACT: Record<string, WhyOption[]> = {
  "jp-childcare-wait": [
    { id: "staff", label: "保育の担い手不足" },
    { id: "wage", label: "待遇や働き方の厳しさ" },
    { id: "facility", label: "施設・枠の偏り" },
    { id: "policy", label: "制度や予算の組み立て" },
    { id: "urban", label: "都市への人口集中" },
    { id: "other", label: "ほかにもある" },
  ],
  "jp-sme-succession": [
    { id: "heir", label: "親族に継ぐ人がいない" },
    { id: "attract", label: "事業の魅力が外に伝わりにくい" },
    { id: "finance", label: "引き継ぎの資金・手続きの壁" },
    { id: "aging", label: "経営者の高齢化" },
    { id: "info", label: "マッチング情報の不足" },
    { id: "other", label: "ほかにもある" },
  ],
  "jp-rural-transport": [
    { id: "demand", label: "利用者が減り、採算が合わない" },
    { id: "driver", label: "運転手不足" },
    { id: "budget", label: "自治体の財政制約" },
    { id: "sprawl", label: "暮らしの拠点が散らばっている" },
    { id: "car", label: "車前提の街の設計" },
    { id: "other", label: "ほかにもある" },
  ],
  "global-food-insecurity": [
    { id: "conflict", label: "紛争や治安" },
    { id: "logistics", label: "物流の途絶・コスト" },
    { id: "price", label: "食料価格の変動" },
    { id: "income", label: "所得の偏り" },
    { id: "climate", label: "気候や不作" },
    { id: "policy", label: "政策・貿易の影響" },
    { id: "other", label: "ほかにもある" },
  ],
};

export const CAUSE_NOTES_BY_FACT: Record<string, string> = {
  "jp-childcare-wait":
    "原因はひとつではありません。担い手、待遇、施設の場所、制度が同時に効いています。どれか一つを直せば終わる話でもありません。",
  "jp-sme-succession":
    "「継ぐ人がいない」だけでは終わりません。伝え方、資金、手続き、事業の見え方が重なっています。単純な正解は少ないです。",
  "jp-rural-transport":
    "減便の裏には採算、人材、財政、街の形があります。便利さを取り戻す道も、一つではありません。",
  "global-food-insecurity":
    "食べ物が足りない、だけでは説明しきれません。紛争、物流、価格、所得、気候が絡みます。簡単には解けない、それでも向き合う価値はある問いです。",
};

export const FACING_OPTIONS: WhyOption[] = [
  { id: "yes", label: "はい" },
  { id: "hesitate", label: "迷う" },
  { id: "unsure", label: "まだ分からない" },
];

export const FACING_SOFT_NOTE: Record<string, string> = {
  yes: "向き合う、と決めた気持ちを、そのまま置いておきましょう。",
  hesitate: "迷うのは、ちゃんと重さを感じているサインでもあります。",
  unsure: "分からないまま進んでも大丈夫です。後から言葉は変えられます。",
};

export const CASE_ROLE_OPTIONS: WhyOption[] = [
  { id: "listen", label: "まず聴き、学ぶ側" },
  { id: "amplify", label: "すでに動いている人の声を広げる側" },
  { id: "tool", label: "手間を減らす道具をつくる側" },
  { id: "connect", label: "人と人、資源をつなぐ側" },
  { id: "unsure", label: "まだ分からない" },
];

export const MOTIVE_QUESTIONS: Array<{
  id: string;
  prompt: string;
  options: WhyOption[];
}> = [
  {
    id: "motive_overlook",
    prompt: "これだけは見過ごせない、と感じるのはどんなとき？",
    options: [
      { id: "unfair", label: "不公平だと感じたとき" },
      { id: "close", label: "身近な人が困っているとき" },
      { id: "silence", label: "困っているのに声が届いていないとき" },
      { id: "repeat", label: "同じ問題が何度も繰り返されるとき" },
      { id: "other", label: "ほかにある" },
    ],
  },
  {
    id: "motive_helped",
    prompt: "過去に自分が困ったとき、何があれば助かった？",
    options: [
      { id: "person", label: "話を聞いてくれる人" },
      { id: "info", label: "信頼できる情報" },
      { id: "money", label: "お金や時間の余裕" },
      { id: "tool", label: "手続きや作業を楽にする仕組み" },
      { id: "community", label: "同じ立場の仲間" },
      { id: "other", label: "ほかにある" },
    ],
  },
  {
    id: "motive_ten_years",
    prompt: "その課題に10年関わっても飽きないと思える部分は？",
    options: [
      { id: "people", label: "人と深く関われること" },
      { id: "craft", label: "つくる・直す行為そのもの" },
      { id: "learn", label: "学び続けられること" },
      { id: "place", label: "場所や文化への愛着" },
      { id: "justice", label: "正しさに近づく感覚" },
      { id: "unsure", label: "まだ分からない" },
    ],
  },
  {
    id: "motive_still",
    prompt: "この課題に、あなたが関わらなくても世界は進む。それでも関わる理由はある？",
    options: [
      { id: "yes", label: "ある" },
      { id: "maybe", label: "あるかもしれない" },
      { id: "not_yet", label: "今は言葉にできない" },
      { id: "no", label: "今のところ、はっきりしない" },
    ],
  },
];

export const REREAD_OPTIONS: WhyOption[] = [
  { id: "yes", label: "はい" },
  { id: "somewhat", label: "少し違う" },
  { id: "rewrite", label: "書き直したい" },
];
