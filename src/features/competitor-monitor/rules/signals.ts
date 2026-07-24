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
  if (input.brandOrIpRisk) failures.push("brand_or_ip_risk");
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
}): { status: CandidateStatus; reasonCodes: string[] } {
  if (input.brandOrIpRisk) {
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

export function isTrustedSameProductGroup(group: SameProductGroup): boolean {
  return group.trusted && (group.strictShopCount >= 3 || group.strictShopCount >= 2);
}

export function hasGradeA(offers: SourceOffer[]): boolean {
  return offers.some((o) => o.grade === "A" && !o.similarOnly);
}

export function costIsComplete(cost: CostEstimate): boolean {
  return !cost.uncertain && cost.upperFen != null && cost.lowerFen != null;
}
