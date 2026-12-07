/** 売上シミュレーター: 売上 = 客数 × 客単価（需要曲線つき） */

export const SALES_SIM = {
  priceMin: 300,
  priceMax: 2000,
  priceStep: 50,
  priceDefault: 800,
  /** 需要の基準価格（この付近がバランスゾーン） */
  priceRef: 800,
  adMin: 0,
  adMax: 5000,
  adStep: 100,
  adDefault: 1000,
  /** 広告ゼロ・基準価格での客数 */
  baseCustomers: 36,
  /** 価格弾力性（高いほど値上げで客が減る） */
  elasticity: 1.35,
  /** 広告費上限時の客数倍率ボーナス */
  adBoostMax: 1.4,
  runMs: 5200,
} as const;

export type SalesSimInput = {
  price: number;
  adSpend: number;
};

export type SalesSimResult = {
  customers: number;
  unitPrice: number;
  revenue: number;
  adSpend: number;
  profit: number;
  feedback: string;
};

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

/** 価格↑ → 客数↓、広告↑ → 客数↑ */
export function estimateCustomers(price: number, adSpend: number): number {
  const p = clamp(price, SALES_SIM.priceMin, SALES_SIM.priceMax);
  const ad = clamp(adSpend, SALES_SIM.adMin, SALES_SIM.adMax);
  const priceFactor = Math.pow(SALES_SIM.priceRef / p, SALES_SIM.elasticity);
  const adFactor = 1 + (ad / SALES_SIM.adMax) * SALES_SIM.adBoostMax;
  return Math.max(1, Math.round(SALES_SIM.baseCustomers * priceFactor * adFactor));
}

export function simulateSales(input: SalesSimInput): SalesSimResult {
  const price = clamp(input.price, SALES_SIM.priceMin, SALES_SIM.priceMax);
  const adSpend = clamp(input.adSpend, SALES_SIM.adMin, SALES_SIM.adMax);
  const customers = estimateCustomers(price, adSpend);
  const unitPrice = price;
  const revenue = customers * unitPrice;
  const profit = revenue - adSpend;
  return {
    customers,
    unitPrice,
    revenue,
    adSpend,
    profit,
    feedback: buildFeedback({ customers, unitPrice, revenue, adSpend, profit }),
  };
}

function buildFeedback(r: Omit<SalesSimResult, "feedback">): string {
  const priceRatio = r.unitPrice / SALES_SIM.priceRef;
  const adRatio = r.adSpend / SALES_SIM.adMax;
  const profitMargin = r.revenue > 0 ? r.profit / r.revenue : 0;

  if (r.customers <= 8 && priceRatio >= 1.6) {
    return "高すぎてお客さんが逃げた…価格を少し下げてみよう。";
  }
  if (r.customers <= 12 && adRatio < 0.15) {
    return "認知が足りないかも。広告で呼び込んでみよう。";
  }
  if (adRatio >= 0.85 && r.profit < r.revenue * 0.35) {
    return "広告は効いたけど費用が重い。少し抑えて利益を残そう。";
  }
  if (priceRatio <= 0.55 && r.customers >= 60) {
    return "安い！行列だけど客単価が薄い。少し上げても大丈夫そう。";
  }
  if (profitMargin >= 0.75 && r.customers >= 28 && priceRatio >= 0.85 && priceRatio <= 1.25) {
    return "バランス良し！売上＝客数×客単価がきれいに効いてる。";
  }
  if (r.profit >= 40_000) {
    return "大成功！価格と広告のバランスがハマった一日。";
  }
  if (r.profit < 5_000) {
    return "利益が薄い一日。価格か広告のどちらかを見直してみよう。";
  }
  if (adRatio >= 0.5 && r.customers >= 40) {
    return "広告の効果が出た！来店が増えて売上が伸びたよ。";
  }
  if (priceRatio >= 1.3 && r.customers >= 20) {
    return "高めでも来てくれた。ブランド感が効いてるのかも。";
  }
  return "まずまずの営業。スライダーを動かして最適点を探そう。";
}

/** アニメ用に客を何人まで画面に出すか（実客数をキャップ） */
export function visibleCustomerCount(customers: number): number {
  return Math.max(3, Math.min(14, customers));
}
