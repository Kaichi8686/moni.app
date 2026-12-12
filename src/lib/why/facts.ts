import type { WhyFact } from "@/lib/why/types";

/**
 * 問い7で使う事実は1件のみ。
 * 統計は創作しない。未確認は valueTodo / dummy。
 */
export const WHY_FACT: WhyFact = {
  id: "jp-solo-living-elderly",
  scope: "domestic",
  text: "日本では、65歳以上の一人暮らしが増えています。遠くの大きな問題だけではなく、近所や家族の近くでも起きている変化です。",
  source: "総務省「国勢調査」・内閣府「高齢社会白書」",
  retrievedAt: null,
  valueTodo: true,
  dummy: true,
};

/** 互換: 配列としても扱える */
export const WHY_FACTS: WhyFact[] = [WHY_FACT];

export function factById(id: string): WhyFact | undefined {
  return WHY_FACTS.find((f) => f.id === id);
}
