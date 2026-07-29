import type {
  Candidate,
  ComparableVariant,
  CostEstimate,
  SameProductGroup,
  SourceOffer,
  SourceGrade,
} from "../domain/index.js";

export const AGG_RULE_VERSION = "aggregate-v1";

export function classifySourceGrade(input: {
  skuExact: boolean;
  priceFen: number;
  medianPeerFen: number | null;
  freshHours: number;
  abnormalLowPriceRatio: number;
}): { grade: SourceGrade; reasonCodes: string[]; needsReview: boolean } {
  const reasonCodes: string[] = [];
  let needsReview = false;
  if (input.freshHours > 24) reasonCodes.push("stale_offer");
  if (
    input.medianPeerFen != null &&
    input.medianPeerFen > 0 &&
    input.priceFen < input.medianPeerFen * (1 - input.abnormalLowPriceRatio)
  ) {
    reasonCodes.push("abnormal_low_price");
    needsReview = true;
  }
  if (input.skuExact && reasonCodes.length === 0) {
    return { grade: "A", reasonCodes: ["sku_exact_fresh"], needsReview };
  }
  if (input.skuExact) return { grade: "B", reasonCodes, needsReview };
  return { grade: "C", reasonCodes: [...reasonCodes, "sku_not_exact"], needsReview };
}

/**
 * Bind variants to one candidate. variantId is `var-${candidateId}-…`.
 * Never fall back to the global pack — that leaks peers across candidates.
 */
export function variantsForCandidate(
  variants: ComparableVariant[],
  candidateId: string,
): ComparableVariant[] {
  return variants.filter((v) => v.variantId.includes(candidateId));
}

export function aggregateSameProductGroup(
  candidateId: string,
  variants: ComparableVariant[],
): SameProductGroup {
  const strict = variants.filter((v) => v.match === "strict_same");
  const shopIds = new Set(strict.map((v) => v.shopId).filter(Boolean) as string[]);
  const members = variants.map((v) => ({
    shopId: v.shopId ?? "unknown",
    productId: v.productId,
    variantId: v.variantId,
    match: v.match,
    title: v.title,
    shareUrl: v.shareUrl,
  }));
  const strictShopCount = shopIds.size;
  // Preliminary trust: ≥3 strict shops. Formal trust also requires confirmed
  // shop identity and/or sync-growth (≥2) — see isTrustedSameProductGroup().
  const trusted = strictShopCount >= 3;
  return {
    schemaVersion: 1,
    groupId: `group-${candidateId}`,
    candidateId,
    members,
    strictShopCount,
    trusted,
  };
}

export function profitBounds(cost: CostEstimate, takeHomeFen: number): {
  lowerFen: number | null;
  upperFen: number | null;
} {
  if (cost.upperFen == null || cost.lowerFen == null) {
    return { lowerFen: null, upperFen: null };
  }
  return {
    lowerFen: takeHomeFen - cost.upperFen,
    upperFen: takeHomeFen - cost.lowerFen,
  };
}

export function priceReplicable(input: {
  peerPriceFen: number | null;
  ourPlanListFen: number | null;
  costUpperFen: number | null;
  minMarginFen: number;
}): boolean {
  if (input.peerPriceFen == null || input.ourPlanListFen == null || input.costUpperFen == null) {
    return false;
  }
  if (input.ourPlanListFen > input.peerPriceFen) return false;
  return input.ourPlanListFen - input.costUpperFen >= input.minMarginFen;
}

export type RankableCandidate = {
  candidate: Candidate;
  evidenceTrust: number;
  growth: number;
  crossShop: number;
  priceReplicableScore: number;
  profit: number;
};

/** Lexicographic Top 5: actionable first, then trust, growth, crossShop, price, profit. */
export function rankTop5(items: RankableCandidate[], limit = 5): RankableCandidate[] {
  const actionable = items.filter((i) => i.candidate.status === "actionable_recommendation");
  const sorted = [...actionable].sort((a, b) => {
    if (b.evidenceTrust !== a.evidenceTrust) return b.evidenceTrust - a.evidenceTrust;
    if (b.growth !== a.growth) return b.growth - a.growth;
    if (b.crossShop !== a.crossShop) return b.crossShop - a.crossShop;
    if (b.priceReplicableScore !== a.priceReplicableScore) {
      return b.priceReplicableScore - a.priceReplicableScore;
    }
    if (b.profit !== a.profit) return b.profit - a.profit;
    return a.candidate.candidateId.localeCompare(b.candidate.candidateId);
  });
  return sorted.slice(0, limit);
}
