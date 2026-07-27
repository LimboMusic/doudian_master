/**
 * Frozen Compass network contract (v1).
 * Filled from DOM research + probe; update schemaVersion when endpoints change.
 */
export const COMPASS_CONTRACT_VERSION = "compass-contract-v1" as const;

/** Compass merchant console origin (not fxg.jinritemai.com). */
export const COMPASS_BASE_URL_DEFAULT = "https://compass.jinritemai.com";

export type CompassWindowKey = "1d" | "7d" | "30d";

/** Known page paths (DOM-verified on compass.jinritemai.com). */
export const COMPASS_PAGES = {
  productRank: "/shop/chance/rank-product",
  drainageTerms: "/shop/search/drainage-terms",
  ownProductList: "/shop/commodity/product-list",
  shopHome: "/shop",
} as const;

/** Frozen XHR paths from 2026-07-22 probe (compass.jinritemai.com). */
export const COMPASS_API = {
  productRankCardHot: "/compass_api/shop/mall/product_rank/product_card_hot_v2",
  /** Legacy endpoint retained for old probes; not the 商品卡榜 endpoint. */
  productRankHotSale: "/compass_api/shop/product/product_rank/market_hot_sale",
  productRankPriceBin: "/compass_api/shop/product/product_rank/price_bin",
  industryWordsRank: "/compass_api/shop/mall/search_analysis/industry_words/compass_rank_v3",
  ownProductList: "/compass_api/shop/product/product/product_list",
} as const;

/** Query observed from the logged-in 商品卡榜 page on 2026-07-25. */
export const COMPASS_PRODUCT_RANK_DEFAULT_QUERY = {
  cate_id: "2,1000001467,1000001476",
  rank_type: "3",
} as const;

/**
 * Provisional XHR URL patterns discovered by probe (updated by probe script).
 * Empty means adapter must use browser fallback or fail closed.
 */
export type CompassEndpointContract = {
  contractVersion: typeof COMPASS_CONTRACT_VERSION;
  updatedAt: string;
  /** Glob-like substring match against request URL */
  productRankUrlIncludes: string[];
  searchTermsUrlIncludes: string[];
  ownShopUrlIncludes: string[];
  /** Query / body keys for date window */
  windowParamKeys: string[];
  /** JSON paths (dot) that must exist for schema check */
  productRankRequiredFields: string[];
  searchTermsRequiredFields: string[];
  ownShopRequiredFields: string[];
  /** Stable product id field candidates (first match wins) */
  productIdFieldCandidates: string[];
  paginationKeys: string[];
  notes: string[];
};

/** Default contract before live probe updates `.data/.../contract.json`. */
export const DEFAULT_COMPASS_ENDPOINT_CONTRACT: CompassEndpointContract = {
  contractVersion: COMPASS_CONTRACT_VERSION,
  updatedAt: "2026-07-22T00:00:00.000Z",
  productRankUrlIncludes: ["product_rank/product_card_hot_v2", "product_card_hot_v2"],
  searchTermsUrlIncludes: [
    "industry_words/compass_rank",
    "mall/search_analysis/industry_words",
    "search_analysis/industry_words",
    "drainage",
  ],
  ownShopUrlIncludes: [
    "product/product/product_list",
    "shop/product/product/product_list",
  ],
  windowParamKeys: ["date_type", "dateType", "period", "time_type", "timeType", "day_type"],
  productRankRequiredFields: ["productId", "rank", "salesRange"],
  searchTermsRequiredFields: ["term", "window"],
  ownShopRequiredFields: ["productId"],
  productIdFieldCandidates: [
    "product_id",
    "productId",
    "product_id_str",
    "id",
    "row_key",
    "data-row-key",
  ],
  paginationKeys: ["page", "page_no", "pageNo", "page_size", "pageSize", "cursor", "offset"],
    notes: [
      "Base URL is https://compass.jinritemai.com (fxg.jinritemai.com/shop/... returns 404).",
      "DOM research verified rank row fields: product id prefix in data-row-key, rank, sales interval, pay interval.",
      "商品卡榜 uses /shop/chance/rank-product with rank_type=3 and cate_id; response rows are data.card_list.",
    ],
};

export function schemaWindowKey(window: CompassWindowKey): string {
  return `compass-${window}-v1`;
}
