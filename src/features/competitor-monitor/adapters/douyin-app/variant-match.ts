/**
 * ComparableVariant classification from search results (4.3).
 */
import type { ComparableVariant, SameProductMatch } from "../../domain/index.js";
import type { SearchResultItem } from "./search.js";

function normalizeTitle(value: string): string {
  return value.toLowerCase().replace(/[\s\u200b-\u200d\ufeff\-_/|]+/g, "");
}

function titleTokens(value: string): string[] {
  const out = new Set<string>();
  for (const part of value.toLowerCase().match(/[a-z0-9]{2,}|[\u4e00-\u9fff]{2,}/g) ?? []) {
    if (/^[a-z0-9]+$/.test(part)) {
      out.add(part);
      continue;
    }
    for (let i = 0; i < part.length - 1; i += 1) out.add(part.slice(i, i + 2));
  }
  return [...out];
}

/**
 * Token Jaccard + containment. Avoids bag-of-chars false positives
 * (e.g. unrelated 毛绒玩偶 titles scoring high).
 */
export function titleSimilarity(a: string, b: string): number {
  const ta = normalizeTitle(a);
  const tb = normalizeTitle(b);
  if (!ta || !tb) return 0;
  if (ta === tb) return 1;
  if (ta.includes(tb) || tb.includes(ta)) {
    const ratio = Math.min(ta.length, tb.length) / Math.max(ta.length, tb.length);
    return 0.78 + 0.17 * ratio;
  }
  const tokensA = titleTokens(a);
  const tokensB = titleTokens(b);
  if (!tokensA.length || !tokensB.length) return 0;
  const setB = new Set(tokensB);
  const inter = tokensA.filter((t) => setB.has(t)).length;
  if (!inter) return 0;
  const union = new Set([...tokensA, ...tokensB]).size;
  return inter / union;
}

const TITLE_STOP_TOKENS = new Set([
  "包邮",
  "可爱",
  "毛绒",
  "玩偶",
  "公仔",
  "挂件",
  "娃娃",
  "礼物",
  "生日",
  "钥匙",
  "匙扣",
  "包包",
  "挂饰",
  "少女",
  "心礼",
  "送女",
  "朋友",
  "高颜",
  "颜值",
  "动物",
  "现货",
  "新款",
  "同款",
  "专享",
  "优惠",
]);

/** Enough shared product tokens to treat titles as the same SKU family. */
export function coreTokenOverlap(candidateTitle: string, peerTitle: string): boolean {
  const a = titleTokens(candidateTitle);
  const b = new Set(titleTokens(peerTitle));
  if (!a.length || !b.size) return false;
  const distinctive = a.filter((t) => !TITLE_STOP_TOKENS.has(t));
  const pool = distinctive.length >= 2 ? distinctive : a;
  const hits = pool.filter((t) => b.has(t)).length;
  const need = Math.max(2, Math.ceil(Math.min(pool.length, 8) * 0.4));
  return hits >= need;
}

export function classifyVariantMatch(input: {
  candidateTitle: string;
  peerTitle: string;
  skuExact?: boolean;
  imageHashMatch?: boolean;
}): { match: SameProductMatch; reasonCode: string } {
  const sim = titleSimilarity(input.candidateTitle, input.peerTitle);
  const tokenHit = coreTokenOverlap(input.candidateTitle, input.peerTitle);
  const markedTongkuan = input.peerTitle.includes("同款");

  // Explicit SKU evidence (caller-provided), not merely the word 同款 in title.
  if (input.skuExact && (sim >= 0.55 || tokenHit)) {
    return { match: "strict_same", reasonCode: "text_sku_match" };
  }
  if (tokenHit && sim >= 0.45) {
    return { match: "strict_same", reasonCode: "text_token_match" };
  }
  if (input.imageHashMatch && sim >= 0.5) {
    return { match: "strict_same", reasonCode: "visual_text_match" };
  }
  // High pure-title similarity; shop uniqueness still depends on shopId.
  if (sim >= 0.82) {
    return { match: "strict_same", reasonCode: "text_high_similarity" };
  }
  // 同款 label alone is weak — require token support.
  if (markedTongkuan && tokenHit && sim >= 0.4) {
    return { match: "strict_same", reasonCode: "text_tongkuan_token" };
  }
  if (sim >= 0.55 || (markedTongkuan && sim >= 0.35)) {
    return { match: "needs_review", reasonCode: "text_needs_review" };
  }
  if (sim >= 0.3) {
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
    });
    if (match === "needs_review") {
      needsReviewCount++;
      if (needsReviewCount > input.maxReview) continue;
    }
    variants.push({
      schemaVersion: 1,
      variantId: `var-${input.candidateId}-${r.productId}`,
      productId: r.productId,
      shopId: r.shopId || undefined,
      match,
      title: r.title,
      shareUrl: r.shareUrl,
      evidenceIds: [r.evidenceId, reasonCode],
    });
  }

  return { variants, needsReviewCount };
}
