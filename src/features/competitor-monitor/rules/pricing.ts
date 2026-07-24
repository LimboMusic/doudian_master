import type { PricingPlan } from "../domain/index.js";

export const PRICING_RULE_VERSION = "pricing-v1";

export type SkuPricePoint = { sku: string; peerPriceFen: number; costUpperFen: number };

export type PricingTemplate = {
  name: string;
  /** list = cost * multiplier + freight + fee */
  multiplier: number;
  fixedAddFen?: number;
};

const DEFAULT_TEMPLATES: PricingTemplate[] = [
  { name: "xf_default", multiplier: 1.8 },
  { name: "xf_tight", multiplier: 1.5 },
  { name: "xf_premium", multiplier: 2.2 },
  { name: "fixed_exception", multiplier: 1, fixedAddFen: 0 },
];

export function reverseSkuPrices(
  points: SkuPricePoint[],
  templates: PricingTemplate[] = DEFAULT_TEMPLATES.slice(0, 4),
): PricingPlan["templates"] {
  const out: PricingPlan["templates"] = [];
  for (const t of templates.slice(0, 4)) {
    let listSum = 0;
    let takeSum = 0;
    let profitSum = 0;
    let n = 0;
    for (const p of points) {
      const list =
        t.name === "fixed_exception" && t.fixedAddFen != null
          ? p.peerPriceFen
          : Math.round(p.costUpperFen * t.multiplier + (t.fixedAddFen ?? 0));
      const takeHome = Math.round(list * 0.92); // worst-case promo stack placeholder
      const profit = takeHome - p.costUpperFen;
      listSum += list;
      takeSum += takeHome;
      profitSum += profit;
      n++;
    }
    if (!n) continue;
    out.push({
      name: t.name,
      listPriceFen: Math.round(listSum / n),
      expectedTakeHomeFen: Math.round(takeSum / n),
      contributionProfitFen: Math.round(profitSum / n),
    });
  }
  return out;
}

export function buildPricingPlan(input: {
  candidateId: string;
  points: SkuPricePoint[];
  peerMedianFen: number | null;
  costUpperFen: number | null;
}): PricingPlan {
  const templates = reverseSkuPrices(input.points);
  const best = templates[0];
  const priceReplicable =
    best != null &&
    input.peerMedianFen != null &&
    input.costUpperFen != null &&
    best.listPriceFen <= input.peerMedianFen &&
    best.contributionProfitFen != null &&
    best.contributionProfitFen > 0;

  return {
    schemaVersion: 1,
    candidateId: input.candidateId,
    templates,
    priceReplicable,
    naturalScenario: { channel: "organic", template: best?.name },
    paidTrafficScenario: { channel: "ads", note: "observe_only_plan" },
    rollbackPlan: { steps: ["pause_ads", "revert_to_list", "observe_48h"] },
    reasonCodes: priceReplicable ? ["price_replicable"] : ["price_not_replicable"],
  };
}
