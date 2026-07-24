/**
 * ComparableVariant classification from search results (4.3).
 */
import type { ComparableVariant, SameProductMatch } from "../../domain/index.js";
import type { SearchResultItem } from "./search.js";

function titleSimilarity(a: string, b: string): number {
  const ta = a.toLowerCase().replace(/\s+/g, "");
  const tb = b.toLowerCase().replace(/\s+/g, "");
  if (ta === tb) return 1;
  if (ta.includes(tb) || tb.includes(ta)) return 0.85;
  const common = [...ta].filter((c) => tb.includes(c)).length;
  return common / Math.max(ta.length, tb.length);
}

export function classifyVariantMatch(input: {
  candidateTitle: string;
  peerTitle: string;
  skuExact?: boolean;
  imageHashMatch?: boolean;
}): { match: SameProductMatch; reasonCode: string } {
  const sim = titleSimilarity(input.candidateTitle, input.peerTitle);
  if (input.skuExact && (sim >= 0.7 || input.peerTitle.includes("同款"))) {
    return { match: "strict_same", reasonCode: "text_sku_match" };
  }
  if (input.imageHashMatch && sim >= 0.6) {
    return { match: "strict_same", reasonCode: "visual_text_match" };
  }
  if (sim >= 0.75) {
    return { match: "needs_review", reasonCode: "text_needs_review" };
  }
  if (sim >= 0.5) {
    return { match: "similar", reasonCode: "text_similar" };
  }
  return { match: "excluded", reasonCode: "text_excluded" };
}

export function searchResultsToVariants(input: {
  candidateId: string;
  candidateTitle: string;
  results: SearchResultItem[];
  maxReview: number;
}): { variants: ComparableVariant[]; needsReviewCount: number } {
  const variants: ComparableVariant[] = [];
  let needsReviewCount = 0;

  for (const r of input.results) {
    const { match, reasonCode } = classifyVariantMatch({
      candidateTitle: input.candidateTitle,
      peerTitle: r.title,
      skuExact: r.title.includes("同款"),
    });
    if (match === "needs_review") {
      needsReviewCount++;
      if (needsReviewCount > input.maxReview) continue;
    }
    variants.push({
      schemaVersion: 1,
      variantId: `var-${input.candidateId}-${r.productId}`,
      productId: r.productId,
      shopId: r.shopId,
      match,
      title: r.title,
      shareUrl: r.shareUrl,
      evidenceIds: [r.evidenceId, reasonCode],
    });
  }

  return { variants, needsReviewCount };
}
