import type {
  CostEstimate,
  GateEvaluation,
  NextRunPlan,
  NextRunPlanItem,
  QUALITY_CONTRACT_SCHEMA_VERSION,
  SameProductGroup,
  ShopIdentityStatus,
  SignalEvaluation,
  SourceOffer,
  TriAxisStatus,
} from "../domain/index.js";
import type { RunStatus, DataSourceStatus, OperationIntent } from "../../../operations/types.js";
import { labelForReason } from "./labels.js";
import { costIsCompleteForFormal, costIsCompleteForObserve } from "./signals.js";

const SV = 1 as typeof QUALITY_CONTRACT_SCHEMA_VERSION;

function gate(partial: Omit<GateEvaluation, "schemaVersion">): GateEvaluation {
  return { schemaVersion: SV, ...partial };
}

/** Project legacy single RunStatus onto execution axis. */
export function projectExecutionStatus(status: RunStatus): TriAxisStatus["executionStatus"] {
  if (status === "failed") return "failed";
  if (status === "cancelled") return "cancelled";
  if (status === "completed" || status === "partial") return "completed";
  return "running";
}

export function buildTriAxis(input: {
  runStatus: RunStatus;
  qualityStatus: TriAxisStatus["qualityStatus"];
  recommendationStatus: TriAxisStatus["recommendationStatus"];
}): TriAxisStatus {
  return {
    schemaVersion: SV,
    executionStatus: projectExecutionStatus(input.runStatus),
    qualityStatus: input.qualityStatus,
    recommendationStatus: input.recommendationStatus,
  };
}

/** Compatibility: map tri-axis back to legacy RunStatus for store/index. */
export function projectLegacyRunStatus(tri: TriAxisStatus, stepDerived: RunStatus): RunStatus {
  if (tri.executionStatus === "failed") return "failed";
  if (tri.executionStatus === "cancelled") return "cancelled";
  if (tri.executionStatus === "running") return stepDerived;
  if (tri.qualityStatus === "partial" || tri.qualityStatus === "degraded") {
    return stepDerived === "completed" ? "partial" : stepDerived;
  }
  return stepDerived === "partial" ? "partial" : "completed";
}

export type RunGateInput = {
  requiredStepsTerminal: boolean;
  integrityOk: boolean;
  evidenceRefsReadable: boolean;
  dataSources: Record<string, DataSourceStatus>;
  fieldCoverageRatio: number | null;
  coverageThreshold?: number;
  pointerConsistent: boolean;
  evidenceRefs?: string[];
};

export function evaluateRunGates(input: RunGateInput): GateEvaluation[] {
  const threshold = input.coverageThreshold ?? 0.95;
  const sources = Object.entries(input.dataSources);
  const anyDegraded = sources.some(([, s]) => s === "degraded" || s === "unavailable");
  const refs = input.evidenceRefs ?? [];

  return [
    gate({
      gateId: "run.execution_integrity",
      level: "run",
      labelZh: labelForReason("execution_incomplete").labelZh,
      status: input.requiredStepsTerminal ? "pass" : "fail",
      actualValue: input.requiredStepsTerminal,
      reasonCode: input.requiredStepsTerminal ? "execution_ok" : "execution_incomplete",
      evidenceRefs: refs,
      nextActionZh: input.requiredStepsTerminal
        ? undefined
        : labelForReason("execution_incomplete").nextActionZh,
    }),
    gate({
      gateId: "run.evidence_integrity",
      level: "run",
      labelZh: labelForReason("evidence_incomplete").labelZh,
      status: input.integrityOk && input.evidenceRefsReadable ? "pass" : "fail",
      actualValue: input.integrityOk && input.evidenceRefsReadable,
      reasonCode:
        input.integrityOk && input.evidenceRefsReadable ? "evidence_ok" : "evidence_incomplete",
      evidenceRefs: refs,
      nextActionZh:
        input.integrityOk && input.evidenceRefsReadable
          ? undefined
          : labelForReason("evidence_incomplete").nextActionZh,
    }),
    gate({
      gateId: "run.source_availability",
      level: "run",
      labelZh: labelForReason("source_degraded").labelZh,
      status: anyDegraded ? "warn" : "pass",
      actualValue: sources.map(([k, v]) => `${k}:${v}`).join(",") || "none",
      reasonCode: anyDegraded ? "source_degraded" : "sources_ok",
      evidenceRefs: refs,
      nextActionZh: anyDegraded ? labelForReason("source_degraded").nextActionZh : undefined,
    }),
    gate({
      gateId: "run.field_coverage",
      level: "run",
      labelZh: labelForReason("coverage_low").labelZh,
      status:
        input.fieldCoverageRatio == null
          ? "skip"
          : input.fieldCoverageRatio >= threshold
            ? "pass"
            : "warn",
      actualValue:
        input.fieldCoverageRatio == null
          ? null
          : Math.round(input.fieldCoverageRatio * 1000) / 10,
      reasonCode:
        input.fieldCoverageRatio == null
          ? "coverage_unknown"
          : input.fieldCoverageRatio >= threshold
            ? "coverage_ok"
            : "coverage_low",
      evidenceRefs: refs,
      nextActionZh:
        input.fieldCoverageRatio != null && input.fieldCoverageRatio < threshold
          ? labelForReason("coverage_low").nextActionZh
          : undefined,
    }),
    gate({
      gateId: "run.pointer_consistency",
      level: "run",
      labelZh: labelForReason("pointer_inconsistent").labelZh,
      status: input.pointerConsistent ? "pass" : "fail",
      actualValue: input.pointerConsistent,
      reasonCode: input.pointerConsistent ? "pointer_ok" : "pointer_inconsistent",
      evidenceRefs: refs,
      nextActionZh: input.pointerConsistent
        ? undefined
        : labelForReason("pointer_inconsistent").nextActionZh,
    }),
  ];
}

export type CandidateGateInput = {
  candidateId: string;
  shareUrlValid: boolean;
  productIdentityResolved: boolean;
  shopIdentityStatus: ShopIdentityStatus | "unknown";
  insufficientHistory: boolean;
  snapshotGap?: boolean;
  signals: SignalEvaluation[];
  group: SameProductGroup;
  /** Confirmed shops with strict_same match. */
  confirmedStrictShopCount: number;
  /** Confirmed shops showing sync growth in window. */
  confirmedSyncGrowthShopCount: number;
  offers: SourceOffer[];
  cost: CostEstimate | null;
  priceReplicable: boolean;
  brandOrIpRisk: boolean;
  /** Verified non-official flagship on-sale evidence bound to product identity. */
  brandOrIpNonOfficialOnSale: boolean;
  highQualificationRisk: boolean;
  identityConflict: boolean;
  evidenceRefs?: string[];
  evidenceCapturedAt?: string;
};

export function evaluateCandidateFormalGates(input: CandidateGateInput): GateEvaluation[] {
  const refs = input.evidenceRefs ?? [];
  const capturedAt = input.evidenceCapturedAt;
  const passedSignals = input.signals.filter((s) => s.passed);
  const hasGrowthOrCross = passedSignals.some(
    (s) => s.signalType === "continuous_growth" || s.signalType === "cross_shop_validation",
  );
  const signalsOk = passedSignals.length >= 2 && hasGrowthOrCross;

  const sameProductOk =
    input.confirmedStrictShopCount >= 3 || input.confirmedSyncGrowthShopCount >= 2;

  const hasGradeA = input.offers.some((o) => o.grade === "A" && !o.similarOnly);
  const costFormal = input.cost ? costIsCompleteForFormal(input.cost) : false;
  const costObserve = input.cost ? costIsCompleteForObserve(input.cost) : false;

  const brandException = input.brandOrIpRisk && input.brandOrIpNonOfficialOnSale;
  const brandBlocks = input.brandOrIpRisk && !input.brandOrIpNonOfficialOnSale;

  return [
    gate({
      gateId: "candidate.product_identity",
      level: "candidate",
      candidateId: input.candidateId,
      labelZh: labelForReason("product_identity_unresolved").labelZh,
      status: input.productIdentityResolved && input.shareUrlValid ? "pass" : "fail",
      actualValue: `identity=${input.productIdentityResolved};share=${input.shareUrlValid}`,
      reasonCode: !input.shareUrlValid
        ? "share_link_missing"
        : input.productIdentityResolved
          ? "product_identity_ok"
          : "product_identity_unresolved",
      evidenceRefs: refs,
      evidenceCapturedAt: capturedAt,
      nextActionZh:
        input.productIdentityResolved && input.shareUrlValid
          ? undefined
          : labelForReason(
              !input.shareUrlValid ? "share_link_missing" : "product_identity_unresolved",
            ).nextActionZh,
    }),
    gate({
      gateId: "candidate.shop_identity",
      level: "candidate",
      candidateId: input.candidateId,
      labelZh: labelForReason("shop_id_unresolved_keep_provisional").labelZh,
      status: input.shopIdentityStatus === "confirmed" ? "pass" : "fail",
      actualValue: input.shopIdentityStatus,
      reasonCode:
        input.shopIdentityStatus === "confirmed"
          ? "shop_identity_ok"
          : "shop_id_unresolved_keep_provisional",
      evidenceRefs: refs,
      evidenceCapturedAt: capturedAt,
      nextActionZh:
        input.shopIdentityStatus === "confirmed"
          ? undefined
          : labelForReason("shop_id_unresolved_keep_provisional").nextActionZh,
    }),
    gate({
      gateId: "candidate.formal_history",
      level: "candidate",
      candidateId: input.candidateId,
      labelZh: labelForReason("insufficient_history").labelZh,
      status: input.insufficientHistory || input.snapshotGap ? "fail" : "pass",
      actualValue: input.snapshotGap
        ? "snapshot_gap"
        : input.insufficientHistory
          ? "insufficient"
          : "ok",
      reasonCode: input.snapshotGap
        ? "snapshot_gap"
        : input.insufficientHistory
          ? "insufficient_history"
          : "history_ok",
      evidenceRefs: refs,
      nextActionZh:
        input.insufficientHistory || input.snapshotGap
          ? labelForReason(input.snapshotGap ? "snapshot_gap" : "insufficient_history").nextActionZh
          : undefined,
    }),
    gate({
      gateId: "candidate.signals",
      level: "candidate",
      candidateId: input.candidateId,
      labelZh: labelForReason("signals_insufficient").labelZh,
      status: signalsOk ? "pass" : "fail",
      actualValue: `${passedSignals.length} signals; growthOrCross=${hasGrowthOrCross}`,
      reasonCode: signalsOk ? "signals_ok" : "signals_insufficient",
      evidenceRefs: refs,
      nextActionZh: signalsOk ? undefined : labelForReason("signals_insufficient").nextActionZh,
    }),
    gate({
      gateId: "candidate.same_product",
      level: "candidate",
      candidateId: input.candidateId,
      labelZh: labelForReason("same_product_insufficient").labelZh,
      status: sameProductOk ? "pass" : "fail",
      actualValue: `confirmedStrict=${input.confirmedStrictShopCount};syncGrowth=${input.confirmedSyncGrowthShopCount};groupTrusted=${input.group.trusted}`,
      reasonCode: sameProductOk ? "same_product_ok" : "same_product_insufficient",
      evidenceRefs: refs,
      nextActionZh: sameProductOk
        ? undefined
        : labelForReason("same_product_insufficient").nextActionZh,
    }),
    gate({
      gateId: "candidate.grade_a_source",
      level: "candidate",
      candidateId: input.candidateId,
      labelZh: labelForReason("no_grade_a_source").labelZh,
      status: hasGradeA ? "pass" : "fail",
      actualValue: hasGradeA,
      reasonCode: hasGradeA ? "grade_a_ok" : "no_grade_a_source",
      evidenceRefs: refs,
      nextActionZh: hasGradeA ? undefined : labelForReason("no_grade_a_source").nextActionZh,
    }),
    gate({
      gateId: "candidate.cost_complete",
      level: "candidate",
      candidateId: input.candidateId,
      labelZh: labelForReason("cost_uncertain").labelZh,
      status: costFormal ? "pass" : costObserve ? "warn" : "fail",
      actualValue: input.cost
        ? `lower=${input.cost.lowerFen};upper=${input.cost.upperFen};uncertain=${input.cost.uncertain}`
        : null,
      reasonCode: costFormal
        ? "cost_complete"
        : costObserve
          ? "cost_observe_only"
          : "cost_uncertain",
      evidenceRefs: refs,
      nextActionZh: costFormal
        ? undefined
        : labelForReason(costObserve ? "cost_observe_only" : "cost_uncertain").nextActionZh,
    }),
    gate({
      gateId: "candidate.price_replicable",
      level: "candidate",
      candidateId: input.candidateId,
      labelZh: labelForReason("price_not_replicable").labelZh,
      status: input.priceReplicable ? "pass" : "fail",
      actualValue: input.priceReplicable,
      reasonCode: input.priceReplicable ? "price_replicable_ok" : "price_not_replicable",
      evidenceRefs: refs,
      nextActionZh: input.priceReplicable
        ? undefined
        : labelForReason("price_not_replicable").nextActionZh,
    }),
    gate({
      gateId: "candidate.brand_or_ip",
      level: "candidate",
      candidateId: input.candidateId,
      labelZh: brandException
        ? labelForReason("brand_or_ip_exception_applied").labelZh
        : labelForReason("brand_or_ip_risk").labelZh,
      status: brandBlocks ? "fail" : brandException ? "pass" : "pass",
      actualValue: brandException
        ? "exception_non_official_on_sale"
        : input.brandOrIpRisk
          ? "risk"
          : "clear",
      reasonCode: brandBlocks
        ? "brand_or_ip_risk"
        : brandException
          ? "brand_or_ip_exception_applied"
          : "brand_or_ip_clear",
      evidenceRefs: refs,
      evidenceCapturedAt: capturedAt,
      nextActionZh: brandBlocks
        ? labelForReason("brand_or_ip_risk").nextActionZh
        : brandException
          ? labelForReason("brand_or_ip_exception_applied").nextActionZh
          : undefined,
    }),
    gate({
      gateId: "candidate.qualification_risk",
      level: "candidate",
      candidateId: input.candidateId,
      labelZh: labelForReason("high_qualification_risk").labelZh,
      status: input.highQualificationRisk || input.identityConflict ? "fail" : "pass",
      actualValue: `qual=${input.highQualificationRisk};conflict=${input.identityConflict}`,
      reasonCode: input.identityConflict
        ? "identity_conflict"
        : input.highQualificationRisk
          ? "high_qualification_risk"
          : "risk_clear",
      evidenceRefs: refs,
      nextActionZh:
        input.highQualificationRisk || input.identityConflict
          ? labelForReason(
              input.identityConflict ? "identity_conflict" : "high_qualification_risk",
            ).nextActionZh
          : undefined,
    }),
  ];
}

export function candidateFormalGatesPassed(gates: GateEvaluation[]): boolean {
  return gates.filter((g) => g.level === "candidate").every((g) => g.status === "pass");
}

export function deriveQualityStatus(input: {
  runGates: GateEvaluation[];
  dataSources: Record<string, DataSourceStatus>;
}): TriAxisStatus["qualityStatus"] {
  const hardFail = input.runGates.some(
    (g) =>
      g.status === "fail" &&
      (g.gateId === "run.execution_integrity" || g.gateId === "run.evidence_integrity"),
  );
  if (hardFail) return "partial";
  const anyUnavailable = Object.values(input.dataSources).some((s) => s === "unavailable");
  const anyDegraded = Object.values(input.dataSources).some((s) => s === "degraded");
  if (anyUnavailable || anyDegraded) return "degraded";
  const anyWarnOrFail = input.runGates.some((g) => g.status === "fail" || g.status === "warn");
  if (anyWarnOrFail) return "partial";
  return "complete";
}

export function deriveRecommendationStatus(input: {
  candidateGatesById: Record<string, GateEvaluation[]>;
  anyWarmingUp: boolean;
}): TriAxisStatus["recommendationStatus"] {
  const anyEligible = Object.values(input.candidateGatesById).some((gates) =>
    candidateFormalGatesPassed(gates),
  );
  if (anyEligible) return "eligible";
  if (input.anyWarmingUp) return "warming_up";
  return "blocked";
}

export function buildNextRunPlan(input: {
  generatedAt: string;
  runGates: GateEvaluation[];
  candidateGates: GateEvaluation[];
  maxItems?: number;
}): NextRunPlan {
  const max = input.maxItems ?? 3;
  const failed = [...input.runGates, ...input.candidateGates].filter(
    (g) => g.status === "fail" || g.status === "warn",
  );

  const items: NextRunPlanItem[] = [];
  const seen = new Set<string>();

  for (const g of failed) {
    if (items.length >= max) break;
    if (seen.has(g.gateId)) continue;
    seen.add(g.gateId);
    const meta = labelForReason(g.reasonCode);
    let suggestedIntent: OperationIntent = "repair_probe";
    if (g.reasonCode === "insufficient_history" || g.reasonCode === "snapshot_gap") {
      suggestedIntent = "daily_observe";
    }
    items.push({
      schemaVersion: SV,
      priority: items.length + 1,
      goalZh: meta.labelZh,
      missingGateIds: [g.gateId],
      suggestedIntent,
      expectedEvidenceZh: g.nextActionZh ?? meta.nextActionZh,
      whyNotAutoZh:
        suggestedIntent === "daily_observe"
          ? "正式历史必须跨上海自然日积累，禁止用旧/辅助快照补足"
          : "observe-only：不自动执行外部写操作或接管用户会话",
    });
  }

  return { schemaVersion: SV, generatedAt: input.generatedAt, items };
}
