/**
 * Douyin deep-dive orchestrator for one candidate (4.1–4.6).
 */
import type { ComparableVariant, ProductSnapshot, WeakShopReview } from "../../domain/index.js";
import type { CompetitorMonitorConfig } from "../../config.js";
import { aggregateSameProductGroup } from "../../rules/aggregate.js";
import { collectDouyinProductIdentity } from "./index.js";
import { collectProductDetail, detailToSnapshot } from "./product-detail.js";
import { runDouyinSearch } from "./search.js";
import { searchResultsToVariants } from "./variant-match.js";
import {
  createWeakShopReview,
  fixtureWeakShopSignals,
  pickTopWeakShopReviews,
} from "./weak-shop.js";
import { collectWeakShopScreenshots, type ScreenshotEvidence } from "./screenshots.js";

export type DouyinDeepDiveResult = {
  candidateId: string;
  productId: string;
  sourceStatus: "available" | "degraded" | "unavailable";
  identitySnapshot?: ProductSnapshot;
  detailSnapshot?: ProductSnapshot;
  variants: ComparableVariant[];
  group: ReturnType<typeof aggregateSameProductGroup>;
  weakShopReviews: WeakShopReview[];
  screenshots: ScreenshotEvidence[];
  queriesUsed: number;
  warnings: string[];
};

export type BudgetUsage = {
  searchQueriesUsed: number;
  screenshotsUsed: number;
};

export async function runDouyinDeepDive(opts: {
  candidateId: string;
  productId: string;
  title: string;
  reportDate: string;
  runId: string;
  config: CompetitorMonitorConfig;
  budget: BudgetUsage;
  mode?: "fixture" | "live";
  signal?: AbortSignal;
}): Promise<{ result: DouyinDeepDiveResult; budget: BudgetUsage }> {
  const warnings: string[] = [];
  const mode = opts.mode ?? "fixture";
  let budget = { ...opts.budget };

  // Search must enter a real product detail before Appium detail/share reads.
  const remainingQueries =
    opts.config.budgets.maxSearchQueriesPerDay - budget.searchQueriesUsed;
  const maxQueries = Math.max(0, Math.min(3, remainingQueries));
  const search = await runDouyinSearch({
    candidateId: opts.candidateId,
    title: opts.title,
    maxQueries,
    maxResults: 20,
    maxPeerDetails: opts.config.budgets.maxPeerDetailsPerCandidate,
    mode,
  });
  budget.searchQueriesUsed += search.queries.length;
  warnings.push(...search.warnings);

  let detail = await collectProductDetail({
    candidateId: opts.candidateId,
    productId: opts.productId,
    titleHint: opts.title,
    mode,
    signal: opts.signal,
  });
  const openedDetail = search.openedDetail;
  if (detail.sourceStatus === "unavailable" && openedDetail && openedDetail.sourceStatus !== "unavailable") {
    detail = openedDetail;
    warnings.push("detail_reused_from_verified_search_session");
  }
  warnings.push(...detail.warnings);

  const identity = await collectDouyinProductIdentity({
    candidateId: opts.candidateId,
    title: detail.title || opts.title,
    reportDate: opts.reportDate,
    mode,
    signal: opts.signal,
    existingIdentity: search.openedIdentity,
  });
  warnings.push(...identity.warnings);

  const detailSnapshot = detailToSnapshot({
    productId: opts.productId,
    reportDate: opts.reportDate,
    detail,
    shareUrl: identity.snapshot?.shareUrl,
    shareCode: identity.snapshot?.shareCode,
    matchedIdFields: identity.snapshot?.matchedIdFields,
    copyMethod: identity.snapshot?.copyMethod,
    shop: identity.shop,
  });

  // Always match peers against the original candidate title — never a peer detail title.
  const { variants } = searchResultsToVariants({
    candidateId: opts.candidateId,
    candidateTitle: opts.title,
    results: search.results,
    maxReview: 4,
  });

  const group = aggregateSameProductGroup(opts.candidateId, variants);

  const strictShops = [
    ...new Set(
      variants.filter((v) => v.match === "strict_same" && v.shopId).map((v) => v.shopId!),
    ),
  ];
  const weakShopReviews: WeakShopReview[] = strictShops.slice(0, 5).map((shopId, i) =>
    createWeakShopReview({
      candidateId: opts.candidateId,
      shopId,
      signals: fixtureWeakShopSignals(i + 1),
    }),
  );

  const topWeak = pickTopWeakShopReviews(weakShopReviews, 3);
  const remainingShots =
    opts.config.budgets.maxScreenshotsPerCandidate - budget.screenshotsUsed;
  const shotResult = await collectWeakShopScreenshots({
    runId: opts.runId,
    shopIds: topWeak.map((r) => r.shopId),
    maxPerCandidate: Math.max(0, remainingShots),
    mode,
  });
  budget.screenshotsUsed += shotResult.screenshots.filter((s) => !s.missingReason).length;
  warnings.push(...shotResult.warnings);

  if (group.strictShopCount < 3) {
    warnings.push("strict_same_insufficient_no_similar_fill");
  }

  const sourceStatus =
    identity.sourceStatus === "unavailable" && !variants.length
      ? "unavailable"
      : identity.sourceStatus === "available" && group.strictShopCount >= 3
        ? "available"
        : "degraded";

  return {
    result: {
      candidateId: opts.candidateId,
      productId: opts.productId,
      sourceStatus,
      identitySnapshot: identity.snapshot,
      detailSnapshot,
      variants,
      group,
      weakShopReviews,
      screenshots: shotResult.screenshots,
      queriesUsed: search.queries.length,
      warnings,
    },
    budget,
  };
}
