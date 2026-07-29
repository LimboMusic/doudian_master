/** Versioned non-secret competitor-monitor config. */

export const CONFIG_SCHEMA_VERSION = 1 as const;

export type CompetitorMonitorConfig = {
  schemaVersion: typeof CONFIG_SCHEMA_VERSION;
  shopId: string;
  shopName?: string;
  categoryIds: string[];
  budgets: {
    /** Raw discovery pool upper bound (not a fill target). */
    maxRawDiscoveredCandidates: number;
    /** Lightweight shortlist upper bound; actual = min(this, ceil(raw×20%)). */
    maxLightweightShortlist: number;
    /** Max share of raw pool from a single category / search / board (0–1). */
    maxSingleSourceShareOfRaw: number;
    maxDeepCandidatesPerDay: number;
    maxActionableRecommendations: number;
    maxHumanFollowPerDay: number;
    maxSearchQueriesPerDay: number;
    maxScreenshotsPerCandidate: number;
    /** Live Douyin: how many search-result cards to open for shop/peer evidence. */
    maxPeerDetailsPerCandidate: number;
  };
  thresholds: {
    minComparableSnapshots: number;
    observationWindowDays: number;
    formalIntervalHoursMin: number;
    formalIntervalHoursMax: number;
    abnormalLowPriceRatio: number;
    /** Observation report field-coverage health threshold (does not offset hard gates). */
    fieldCoverageHealthRatio: number;
  };
  freightRegions: Array<{
    id: "east" | "south" | "southwest";
    label: string;
    addressHint: string;
  }>;
  retention: {
    isolatedEvidenceDays: number;
    alertAckDays: number;
    reportDays: number;
  };
  runWindow: {
    timezone: "Asia/Shanghai";
    startHour: number;
    cutoffHour: number;
  };
};

export const DEFAULT_COMPETITOR_MONITOR_CONFIG: CompetitorMonitorConfig = {
  schemaVersion: CONFIG_SCHEMA_VERSION,
  shopId: "default-shop",
  shopName: "抱抱玩具屋",
  categoryIds: [],
  budgets: {
    maxRawDiscoveredCandidates: 1000,
    maxLightweightShortlist: 100,
    maxSingleSourceShareOfRaw: 0.4,
    maxDeepCandidatesPerDay: 5,
    maxActionableRecommendations: 5,
    maxHumanFollowPerDay: 2,
    maxSearchQueriesPerDay: 40,
    maxScreenshotsPerCandidate: 8,
    maxPeerDetailsPerCandidate: 5,
  },
  thresholds: {
    minComparableSnapshots: 4,
    observationWindowDays: 5,
    formalIntervalHoursMin: 18,
    formalIntervalHoursMax: 30,
    abnormalLowPriceRatio: 0.3,
    fieldCoverageHealthRatio: 0.95,
  },
  freightRegions: [
    { id: "east", label: "华东", addressHint: "CONFIGURE_ME_EAST" },
    { id: "south", label: "华南", addressHint: "CONFIGURE_ME_SOUTH" },
    { id: "southwest", label: "西南", addressHint: "CONFIGURE_ME_SOUTHWEST" },
  ],
  retention: {
    isolatedEvidenceDays: 30,
    alertAckDays: 365,
    reportDays: 90,
  },
  runWindow: {
    timezone: "Asia/Shanghai",
    startHour: 10,
    cutoffHour: 17,
  },
};

export function loadCompetitorMonitorConfig(
  overrides?: Partial<CompetitorMonitorConfig>,
): CompetitorMonitorConfig {
  const shopId =
    process.env.COMPETITOR_MONITOR_SHOP_ID?.trim() ||
    overrides?.shopId ||
    DEFAULT_COMPETITOR_MONITOR_CONFIG.shopId;
  return {
    ...DEFAULT_COMPETITOR_MONITOR_CONFIG,
    ...overrides,
    shopId,
    budgets: { ...DEFAULT_COMPETITOR_MONITOR_CONFIG.budgets, ...overrides?.budgets },
    thresholds: { ...DEFAULT_COMPETITOR_MONITOR_CONFIG.thresholds, ...overrides?.thresholds },
    retention: { ...DEFAULT_COMPETITOR_MONITOR_CONFIG.retention, ...overrides?.retention },
    runWindow: { ...DEFAULT_COMPETITOR_MONITOR_CONFIG.runWindow, ...overrides?.runWindow },
    freightRegions: overrides?.freightRegions ?? DEFAULT_COMPETITOR_MONITOR_CONFIG.freightRegions,
    categoryIds: overrides?.categoryIds ?? DEFAULT_COMPETITOR_MONITOR_CONFIG.categoryIds,
  };
}
