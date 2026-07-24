/**
 * Weak shop review state machine (4.5): 3 required + 2 optional signals, 7-day re-eval.
 */
import type { WeakShopReview } from "../../domain/index.js";
import { shanghaiReportDate } from "../../../../operations/runtime/time.js";

export type WeakShopSignals = {
  lowFollowerShop: boolean;
  lowShopScore: boolean;
  lowOverallSales: boolean;
  recentBreakout: boolean;
  priceUndercut: boolean;
};

export function evaluateWeakShopSignals(signals: WeakShopSignals): {
  requiredMet: number;
  optionalMet: number;
  requiredSignals: string[];
  optionalSignals: string[];
} {
  const requiredSignals: string[] = [];
  const optionalSignals: string[] = [];
  if (signals.lowFollowerShop) requiredSignals.push("low_follower_shop");
  if (signals.lowShopScore) requiredSignals.push("low_shop_score");
  if (signals.lowOverallSales) requiredSignals.push("low_overall_sales");
  if (signals.recentBreakout) optionalSignals.push("recent_breakout");
  if (signals.priceUndercut) optionalSignals.push("price_undercut");
  return {
    requiredMet: requiredSignals.length,
    optionalMet: optionalSignals.length,
    requiredSignals,
    optionalSignals,
  };
}

export function fixtureWeakShopSignals(peerIndex: number): WeakShopSignals {
  return {
    lowFollowerShop: peerIndex <= 3,
    lowShopScore: peerIndex <= 3,
    lowOverallSales: peerIndex <= 3,
    recentBreakout: peerIndex === 1,
    priceUndercut: peerIndex === 2,
  };
}

export function createWeakShopReview(input: {
  candidateId: string;
  shopId: string;
  signals: WeakShopSignals;
}): WeakShopReview {
  const ev = evaluateWeakShopSignals(input.signals);
  const reevaluate = new Date();
  reevaluate.setDate(reevaluate.getDate() + 7);
  return {
    schemaVersion: 1,
    reviewId: `wsr-${input.candidateId}-${input.shopId}`,
    candidateId: input.candidateId,
    shopId: input.shopId,
    requiredSignals: ev.requiredSignals,
    optionalSignals: ev.optionalSignals,
    humanStatus: ev.requiredMet >= 3 ? "pending" : "rejected",
    reevaluateAfterDate: reevaluate.toISOString().slice(0, 10),
  };
}

export function pickTopWeakShopReviews(
  reviews: WeakShopReview[],
  limit = 3,
): WeakShopReview[] {
  return reviews
    .filter((r) => r.requiredSignals.length >= 3)
    .slice(0, limit);
}

export function isReevaluateDue(review: WeakShopReview, today = shanghaiReportDate()): boolean {
  if (!review.reevaluateAfterDate) return false;
  return today >= review.reevaluateAfterDate;
}
