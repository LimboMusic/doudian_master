/** Versioned domain schemas for competitor-monitor (Gate A). */

export const DOMAIN_SCHEMA_VERSION = 1 as const;
export const SHARE_URL_SCHEMA_VERSION = 1 as const;
/** Quality-contract payloads (tri-axis, gates, nextRunPlan). Compatible with schemaVersion=1 runs. */
export const QUALITY_CONTRACT_SCHEMA_VERSION = 1 as const;

/** Current share URL: https://v.douyin.com/{shareCode}/ only */
export const SHARE_URL_V1_RE = /^https:\/\/v\.douyin\.com\/([A-Za-z0-9_-]+)\/$/;

/** Align with Research: native_node / validated_ratio_coordinate; keep legacy aliases. */
export type ShareCopyMethod =
  | "native_node"
  | "validated_ratio_coordinate"
  | "clipboard_share"
  | "share_sheet"
  | "manual"
  | "fixture"
  | "unknown";

export type ShopIdentityStatus = "provisional" | "confirmed" | "exhausted";

export type MarketProduct = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  productId: string;
  title: string;
  mainImageUrl?: string;
  categoryId?: string;
  categoryName?: string;
};

export type Shop = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  shopId?: string;
  shopName?: string;
  identityStatus: ShopIdentityStatus;
  identityAttemptDays: string[];
  exhaustedReason?: string;
};

export type SalesRange = {
  lower: number | null;
  upper: number | null;
  raw?: string;
  unit?: "count" | "interval_label";
};

export type ProductSnapshot = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  snapshotId: string;
  productId: string;
  shop?: Shop;
  reportDate: string;
  capturedAt: string;
  role: "formal" | "auxiliary";
  source: "compass" | "douyin-app" | "fixture" | "refresh";
  title: string;
  salesRange: SalesRange;
  rank?: number | null;
  priceFen?: number | null;
  shareUrlSchemaVersion: typeof SHARE_URL_SCHEMA_VERSION;
  shareUrl?: string;
  shareCode?: string;
  matchedIdFields?: string[];
  copyMethod?: ShareCopyMethod;
  shareLinkReachability?: {
    status: "ok" | "expired" | "unreachable" | "unchecked";
    checkedAt?: string;
    reason?: string;
  };
  schemaWindowKey?: string;
  breakpoint?: boolean;
  breakpointReason?: string;
};

export type CandidateStatus =
  | "watching"
  | "actionable_recommendation"
  | "observe_only"
  | "excluded"
  | "archived"
  | "insufficient_history"
  | "needs_review";

export type ObservationCycle = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  cycleId: string;
  candidateId: string;
  startedAt: string;
  endedAt?: string;
  status: "active" | "archived";
  archiveReason?: string;
};

export type Candidate = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  candidateId: string;
  productId: string;
  title: string;
  status: CandidateStatus;
  cycleId: string;
  hardGateFailures: string[];
  reasonCodes: string[];
  shareUrl?: string;
  shareCode?: string;
  scoreHints?: Record<string, number>;
};

export type SignalType =
  | "continuous_growth"
  | "cross_shop_validation"
  | "weak_shop_breakthrough"
  | "demand_validation";

export type SignalEvaluation = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  signalType: SignalType;
  passed: boolean;
  confidence: "high" | "medium" | "low" | "none";
  reasonCode: string;
  ruleVersion: string;
  inputs: Record<string, unknown>;
  explanation: Record<string, unknown>;
};

export type SameProductMatch =
  | "strict_same"
  | "similar"
  | "needs_review"
  | "excluded";

export type ComparableVariant = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  variantId: string;
  productId: string;
  shopId?: string;
  match: SameProductMatch;
  title: string;
  shareUrl?: string;
  evidenceIds: string[];
};

export type GroupMember = {
  shopId: string;
  productId: string;
  variantId: string;
  match: SameProductMatch;
  title?: string;
  shareUrl?: string;
};

export type SameProductGroup = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  groupId: string;
  candidateId: string;
  members: GroupMember[];
  strictShopCount: number;
  trusted: boolean;
};

export type SourceGrade = "A" | "B" | "C";

export type SourceOffer = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  offerId: string;
  candidateId: string;
  grade: SourceGrade;
  title: string;
  priceFen: number;
  url?: string;
  supplierName?: string;
  skuLabel?: string;
  capturedAt: string;
  similarOnly?: boolean;
};

export type ShippingQuote = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  offerId: string;
  region: "east" | "south" | "southwest" | "default" | "remote";
  freightFen: number;
  capturedAt: string;
  adopted?: boolean;
};

export type CostEstimate = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  candidateId: string;
  lowerFen: number | null;
  upperFen: number | null;
  confidence: "high" | "medium" | "low" | "none";
  components: Record<string, { fen: number | null; source: string }>;
  uncertain: boolean;
  reasonCodes: string[];
};

export type PricingPlan = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  candidateId: string;
  templates: Array<{
    name: string;
    listPriceFen: number;
    expectedTakeHomeFen: number;
    contributionProfitFen: number | null;
  }>;
  priceReplicable: boolean;
  naturalScenario?: Record<string, unknown>;
  paidTrafficScenario?: Record<string, unknown>;
  rollbackPlan?: Record<string, unknown>;
  reasonCodes: string[];
};

export type WeakShopReview = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  reviewId: string;
  candidateId: string;
  shopId: string;
  requiredSignals: string[];
  optionalSignals: string[];
  humanStatus: "pending" | "confirmed" | "rejected";
  reevaluateAfterDate?: string;
};

export type HumanReviewEvent = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  eventId: string;
  candidateId: string;
  action: "follow" | "keep_watching" | "exclude" | "insufficient_evidence" | "ack_alert";
  occurredAt: string;
  actorSessionId?: string;
  actorDisplayName?: string;
  note?: string;
};

export type ReportSectionId =
  | "top5"
  | "watching"
  | "excluded"
  | "insufficient"
  | "maintenance"
  | "alerts";

/** Run execution lifecycle (independent of quality / recommendation). */
export type ExecutionStatus = "running" | "completed" | "failed" | "cancelled";

/** Observation data quality for the Run as a whole. */
export type QualityStatus = "complete" | "partial" | "degraded";

/** Whether any candidate may update the formal recommendation pointer. */
export type RecommendationStatus = "eligible" | "warming_up" | "blocked";

export type TriAxisStatus = {
  schemaVersion: typeof QUALITY_CONTRACT_SCHEMA_VERSION;
  executionStatus: ExecutionStatus;
  qualityStatus: QualityStatus;
  recommendationStatus: RecommendationStatus;
};

export type OperationIntent =
  | "daily_observe"
  | "repair_probe"
  | "new_formal_snapshot";

export type GateLevel = "run" | "candidate";

export type GateOutcome = "pass" | "fail" | "warn" | "skip";

/** Structured gate evaluation consumed by report/Web (no re-derivation). */
export type GateEvaluation = {
  schemaVersion: typeof QUALITY_CONTRACT_SCHEMA_VERSION;
  gateId: string;
  level: GateLevel;
  labelZh: string;
  status: GateOutcome;
  actualValue: string | number | boolean | null;
  reasonCode: string;
  evidenceRefs: string[];
  evidenceCapturedAt?: string;
  source?: string;
  nextActionZh?: string;
  candidateId?: string;
};

export type NextRunPlanItem = {
  schemaVersion: typeof QUALITY_CONTRACT_SCHEMA_VERSION;
  priority: number;
  goalZh: string;
  missingGateIds: string[];
  suggestedIntent: OperationIntent;
  expectedEvidenceZh: string;
  whyNotAutoZh: string;
};

export type NextRunPlan = {
  schemaVersion: typeof QUALITY_CONTRACT_SCHEMA_VERSION;
  generatedAt: string;
  items: NextRunPlanItem[];
};

export type ResourceId =
  | "compass"
  | "appium"
  | "xiaofeng_edge"
  | "login_state"
  | "time_window";

export type ResourceAvailability = "available" | "degraded" | "unavailable";

export type ResourceMatrixEntry = {
  id: ResourceId;
  status: ResourceAvailability;
  reasonCode?: string;
  detailZh?: string;
  checkedAt: string;
};

export type ResourceMatrix = {
  schemaVersion: typeof QUALITY_CONTRACT_SCHEMA_VERSION;
  checkedAt: string;
  entries: ResourceMatrixEntry[];
  /** Source-level degrade decisions derived from entries. */
  sourceDegrades: Record<string, ResourceAvailability>;
  blockDeepDive: boolean;
  blockNewSteps: boolean;
};

export type DiscoveryDisposition =
  | "kept_raw"
  | "merged"
  | "quota_capped"
  | "risk_filtered"
  | "shortlisted"
  | "deep_selected"
  | "deep_deferred"
  | "exhausted_source";

export type DiscoveryRecord = {
  schemaVersion: typeof QUALITY_CONTRACT_SCHEMA_VERSION;
  discoveryId: string;
  productId?: string;
  title: string;
  sourceId: string;
  sourceKind: "category" | "rank_board" | "search" | "fixture" | "other";
  queryOrPage?: string;
  capturedAt: string;
  priceBandFen?: number | null;
  fingerprint?: string;
  disposition: DiscoveryDisposition;
  dispositionReasonZh: string;
  mergedIntoDiscoveryId?: string;
  evidenceRefs: string[];
};

export type DiscoveryFunnelAudit = {
  schemaVersion: typeof QUALITY_CONTRACT_SCHEMA_VERSION;
  generatedAt: string;
  rawCount: number;
  afterDedupeCount: number;
  shortlistCount: number;
  deepCount: number;
  sourceExhausted: string[];
  quotaBackfills: Array<{ sourceId: string; reasonZh: string; added: number }>;
  records: DiscoveryRecord[];
};

export type ReportManifest = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  runId: string;
  reportDate: string;
  generatedAt: string;
  status: string;
  /** Tri-axis status when quality contract is active. */
  triAxis?: TriAxisStatus;
  htmlRelativePath: string;
  /** Observation vs formal recommendation report kind. */
  reportKind?: "observation" | "formal_recommendation";
  top5CandidateIds: string[];
  candidateCount: number;
  warnings: string[];
  evidenceRefs: string[];
  shareUrlSchemaVersion: typeof SHARE_URL_SCHEMA_VERSION;
  runGates?: GateEvaluation[];
  candidateGates?: GateEvaluation[];
  nextRunPlan?: NextRunPlan;
  resourceMatrix?: ResourceMatrix;
  discoveryAuditSummary?: {
    rawCount: number;
    shortlistCount: number;
    deepCount: number;
    sourceExhausted: string[];
  };
  integrity: {
    ok: boolean;
    issues: string[];
  };
};

export type AgentTaskKind =
  | "search_terms"
  | "image_sku"
  | "screenshot_explain"
  | "recommendation_narrative";

export type AgentTaskRecord = {
  schemaVersion: typeof DOMAIN_SCHEMA_VERSION;
  taskId: string;
  kind: AgentTaskKind;
  promptVersion: string;
  inputHash: string;
  status: "ok" | "unknown" | "failed";
  output?: unknown;
  validation?: { ok: boolean; errors: string[] };
  attempts: number;
};

/** Normalize and validate share URL for current schema version. */
export function normalizeShareUrl(
  raw: string | undefined | null,
  schemaVersion: number = SHARE_URL_SCHEMA_VERSION,
): { ok: true; shareUrl: string; shareCode: string } | { ok: false; reason: string } {
  if (!raw) return { ok: false, reason: "share_link_missing" };
  if (schemaVersion !== SHARE_URL_SCHEMA_VERSION) {
    return { ok: false, reason: `unsupported_shareUrlSchemaVersion:${schemaVersion}` };
  }
  let url: string;
  try {
    const u = new URL(raw.trim());
    if (u.search || u.hash) {
      return { ok: false, reason: "share_url_has_query_or_fragment" };
    }
    url = `${u.origin}${u.pathname}`;
    if (!url.endsWith("/")) url = `${url}/`;
  } catch {
    return { ok: false, reason: "share_url_invalid" };
  }
  const m = SHARE_URL_V1_RE.exec(url);
  if (!m) return { ok: false, reason: "share_url_pattern_mismatch" };
  return { ok: true, shareUrl: url, shareCode: m[1]! };
}
