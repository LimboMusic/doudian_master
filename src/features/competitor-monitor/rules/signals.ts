import type {
  Candidate,
  CandidateStatus,
  SignalEvaluation,
  SameProductGroup,
  CostEstimate,
  SourceOffer,
  ShopIdentityStatus,
} from "../domain/index.js";
import type { TrendConfidence } from "./snapshots.js";

export const SIGNAL_RULE_VERSION = "signals-v1";

export type ExhaustedReactivationTrigger =
  | { kind: "new_evidence_type"; fingerprint: string }
  | { kind: "capability_or_schema_upgrade"; fingerprint: string }
  | { kind: "human_repair"; fingerprint: string; auditEventId: string };

export function canReactivateExhausted(
  status: ShopIdentityStatus,
  trigger: ExhaustedReactivationTrigger | null,
): boolean {
  if (status !== "exhausted") return false;
  if (!trigger) return false;
  return Boolean(trigger.fingerprint);
}

/** New short link alone must NOT reset exhausted counter. */
export function shortLinkAppearedResetsExhausted(): boolean {
  return false;
}

export function evaluateContinuousGrowth(input: {
  trendConfidence: TrendConfidence;
  trendReason: string;
}): SignalEvaluation {
  const passed = input.trendConfidence === "high" || input.trendConfidence === "medium";
  return {
    schemaVersion: 1,
    signalType: "continuous_growth",
    passed,
    confidence: input.trendConfidence === "none" ? "none" : input.trendConfidence,
    reasonCode: passed ? "growth_signal_ok" : input.trendReason,
    ruleVersion: SIGNAL_RULE_VERSION,
    inputs: input,
    explanation: { note: "Interval bounds only; no midpoint precision" },
  };
}

export function evaluateCrossShop(input: {
  strictShopCount: number;
  syncGrowthShops: number;
}): SignalEvaluation {
  const passed = input.strictShopCount >= 3 || input.syncGrowthShops >= 2;
  return {
    schemaVersion: 1,
    signalType: "cross_shop_validation",
    passed,
    confidence: passed ? "high" : input.strictShopCount > 0 ? "low" : "none",
    reasonCode: passed ? "cross_shop_ok" : "cross_shop_insufficient",
    ruleVersion: SIGNAL_RULE_VERSION,
    inputs: input,
    explanation: {},
  };
}

export function evaluateWeakShopBreakthrough(input: {
  requiredMet: number;
  optionalMet: number;
}): SignalEvaluation {
  const passed = input.requiredMet >= 3 && input.optionalMet >= 1;
  return {
    schemaVersion: 1,
    signalType: "weak_shop_breakthrough",
    passed,
    confidence: passed ? "medium" : "low",
    reasonCode: passed ? "weak_shop_ok" : "weak_shop_insufficient",
    ruleVersion: SIGNAL_RULE_VERSION,
    inputs: input,
    explanation: {},
  };
}

export function evaluateDemand(input: { searchLift: boolean; compassDemandOk: boolean }): SignalEvaluation {
  const passed = input.searchLift || input.compassDemandOk;
  return {
    schemaVersion: 1,
    signalType: "demand_validation",
    passed,
    confidence: passed ? "medium" : "none",
    reasonCode: passed ? "demand_ok" : "demand_insufficient",
    ruleVersion: SIGNAL_RULE_VERSION,
    inputs: input,
    explanation: {},
  };
}

export type HardGateInput = {
  brandOrIpRisk: boolean;
  /** When true with brandOrIpRisk, brand/IP auto-veto is lifted (not other gates). */
  brandOrIpNonOfficialOnSale?: boolean;
  highQualificationRisk: boolean;
  hasTrustedSameProductGroup: boolean;
  hasGradeASource: boolean;
  costComplete: boolean;
  priceReplicable: boolean;
  shareUrlValid: boolean;
  insufficientHistory: boolean;
};

export function evaluateHardGates(input: HardGateInput): {
  passed: boolean;
  failures: string[];
} {
  const failures: string[] = [];
  const brandBlocks = input.brandOrIpRisk && !input.brandOrIpNonOfficialOnSale;
  if (brandBlocks) failures.push("brand_or_ip_risk");
  if (input.highQualificationRisk) failures.push("high_qualification_risk");
  if (input.insufficientHistory) failures.push("insufficient_history");
  if (!input.hasTrustedSameProductGroup) failures.push("same_product_insufficient");
  if (!input.hasGradeASource) failures.push("no_grade_a_source");
  if (!input.costComplete) failures.push("cost_uncertain");
  if (!input.priceReplicable) failures.push("price_not_replicable");
  if (!input.shareUrlValid) failures.push("share_link_missing");
  return { passed: failures.length === 0, failures };
}

export function decideCandidateStatus(input: {
  hardGates: ReturnType<typeof evaluateHardGates>;
  signals: SignalEvaluation[];
  insufficientHistory: boolean;
  brandOrIpRisk: boolean;
  brandOrIpNonOfficialOnSale?: boolean;
}): { status: CandidateStatus; reasonCodes: string[] } {
  const brandBlocks = input.brandOrIpRisk && !input.brandOrIpNonOfficialOnSale;
  if (brandBlocks) {
    return { status: "excluded", reasonCodes: ["brand_or_ip_risk"] };
  }
  if (input.insufficientHistory) {
    return { status: "insufficient_history", reasonCodes: ["insufficient_history"] };
  }
  const passedSignals = input.signals.filter((s) => s.passed);
  const hasGrowthOrCross = passedSignals.some(
    (s) => s.signalType === "continuous_growth" || s.signalType === "cross_shop_validation",
  );
  if (input.hardGates.passed && passedSignals.length >= 2 && hasGrowthOrCross) {
    return { status: "actionable_recommendation", reasonCodes: ["hard_gates_ok", "signals_ok"] };
  }
  if (input.hardGates.failures.length) {
    return {
      status: "observe_only",
      reasonCodes: input.hardGates.failures,
    };
  }
  return { status: "watching", reasonCodes: ["watching"] };
}

/**
 * Trusted strict same-product group for formal recommendation:
 * (≥3 confirmed independent shops) OR (≥2 confirmed shops with sync growth).
 * `group.trusted` alone is insufficient — callers must pass confirmed counts.
 */
export function isTrustedSameProductGroup(
  group: SameProductGroup,
  opts?: { confirmedStrictShopCount?: number; confirmedSyncGrowthShopCount?: number },
): boolean {
  const confirmedStrict = opts?.confirmedStrictShopCount ?? group.strictShopCount;
  const syncGrowth = opts?.confirmedSyncGrowthShopCount ?? 0;
  if (confirmedStrict >= 3) return true;
  if (confirmedStrict >= 2 && syncGrowth >= 2) return true;
  return false;
}

export function hasGradeA(offers: SourceOffer[]): boolean {
  return offers.some((o) => o.grade === "A" && !o.similarOnly);
}

/**
 * Observation-period cost: source lower bound present and not marked uncertain.
 * Does NOT satisfy formal recommendation complete-cost gate.
 */
export function costIsCompleteForObserve(cost: CostEstimate): boolean {
  return !cost.uncertain && cost.lowerFen != null;
}

/**
 * Formal recommendation complete cost: lower + upper bounds and not uncertain.
 * Upper bound must be computable from SKU / freight / fees / loss components.
 */
export function costIsCompleteForFormal(cost: CostEstimate): boolean {
  return !cost.uncertain && cost.lowerFen != null && cost.upperFen != null && cost.upperFen >= cost.lowerFen;
}

/** @deprecated Prefer costIsCompleteForObserve / costIsCompleteForFormal */
export function costIsComplete(cost: CostEstimate): boolean {
  return costIsCompleteForObserve(cost);
}
