import type { WhyFact } from "@/lib/why/types";

/**
 * 世界を見る — 固定事実。
 * 統計は創作しない。未確認は valueTodo / 仮は dummy:true。
 * 世界規模と身近な課題を同じ重みで並べる。
 */
export const WHY_FACTS: WhyFact[] = [
  {
    id: "jp-childcare-wait",
    scope: "domestic",
    text: "日本では、認可保育所等への入所を希望しても入れない子ども（いわゆる待機児童）が、なお全国に残っています。数字は自治体ごとに大きく異なり、「都市部だけの話」でもありません。",
    source: "こども家庭庁「保育所等関連状況取りまとめ」",
    retrievedAt: null,
    valueTodo: true,
  },
  {
    id: "jp-sme-succession",
    scope: "domestic",
    text: "国内の中小企業では、後継者不足を理由に廃業を検討する経営者が少なくありません。技術や雇用、地域の店が、静かに消えていく現実があります。",
    source: "中小企業庁「中小企業白書」ほか",
    retrievedAt: null,
    valueTodo: true,
  },
  {
    id: "jp-rural-transport",
    scope: "local",
    text: "地方では、バスや鉄道の減便・廃止が進み、通院や買い物のための移動そのものが難しい地域があります。遠くの誰かではなく、同じ国の隣町の話でもあります。",
    source: "国土交通省「地域公共交通」関連資料",
    retrievedAt: null,
    valueTodo: true,
  },
  {
    id: "global-food-insecurity",
    scope: "global",
    text: "世界では、十分な食事を安定して取れない人々が大勢います。原因は「食べ物が地球に足りない」だけではなく、紛争・物流・価格・所得の偏りが絡み合っています。",
    source: "FAO / WFP 食糧安全保障関連報告",
    retrievedAt: null,
    valueTodo: true,
  },
];

export function factById(id: string): WhyFact | undefined {
  return WHY_FACTS.find((f) => f.id === id);
}
