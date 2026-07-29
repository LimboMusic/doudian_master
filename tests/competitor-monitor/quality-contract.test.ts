import assert from "node:assert/strict";
import test from "node:test";
import {
  aggregateSameProductGroup,
  buildNextRunPlan,
  buildTriAxis,
  candidateFormalGatesPassed,
  costIsCompleteForFormal,
  costIsCompleteForObserve,
  deepPoolSize,
  deriveQualityStatus,
  deriveRecommendationStatus,
  evaluateCandidateFormalGates,
  evaluateHardGates,
  evaluateRunGates,
  isTrustedSameProductGroup,
  lightweightShortlistSize,
  runDiscoveryFunnel,
} from "../../src/features/competitor-monitor/rules/index.ts";
import { buildResourceMatrix } from "../../src/features/competitor-monitor/resource-preflight.ts";
import {
  observationEvidenceRef,
  observationPackPath,
} from "../../src/features/competitor-monitor/observation-pack.ts";
import { DEFAULT_COMPETITOR_MONITOR_CONFIG } from "../../src/features/competitor-monitor/config.ts";
import {
  intentMayWriteFormalSnapshot,
  resolveOperationIntent,
} from "../../src/operations/runtime/runner.ts";
import type { CostEstimate, SameProductGroup } from "../../src/features/competitor-monitor/domain/index.ts";

test("tri-axis: completed run with insufficient history is warming_up", () => {
  const runGates = evaluateRunGates({
    requiredStepsTerminal: true,
    integrityOk: true,
    evidenceRefsReadable: true,
    dataSources: { compass: "available", xiaofeng: "available", "douyin-app": "degraded" },
    fieldCoverageRatio: 0.98,
    pointerConsistent: true,
  });
  const quality = deriveQualityStatus({
    runGates,
    dataSources: { compass: "available", xiaofeng: "available", "douyin-app": "degraded" },
  });
  assert.equal(quality, "degraded");
  const recommendation = deriveRecommendationStatus({
    candidateGatesById: {},
    anyWarmingUp: true,
  });
  assert.equal(recommendation, "warming_up");
  const tri = buildTriAxis({
    runStatus: "completed",
    qualityStatus: quality,
    recommendationStatus: recommendation,
  });
  assert.equal(tri.executionStatus, "completed");
  assert.equal(tri.qualityStatus, "degraded");
  assert.equal(tri.recommendationStatus, "warming_up");
});

test("coverage does not offset failed same-product / cost gates", () => {
  const group: SameProductGroup = {
    schemaVersion: 1,
    groupId: "g1",
    candidateId: "c1",
    members: [],
    strictShopCount: 1,
    trusted: false,
  };
  const cost: CostEstimate = {
    schemaVersion: 1,
    candidateId: "c1",
    lowerFen: 1000,
    upperFen: null,
    confidence: "low",
    components: {},
    uncertain: false,
    reasonCodes: [],
  };
  const gates = evaluateCandidateFormalGates({
    candidateId: "c1",
    shareUrlValid: true,
    productIdentityResolved: true,
    shopIdentityStatus: "confirmed",
    insufficientHistory: false,
    signals: [
      {
        schemaVersion: 1,
        signalType: "continuous_growth",
        passed: true,
        confidence: "high",
        reasonCode: "ok",
        ruleVersion: "t",
        inputs: {},
        explanation: {},
      },
      {
        schemaVersion: 1,
        signalType: "demand_validation",
        passed: true,
        confidence: "medium",
        reasonCode: "ok",
        ruleVersion: "t",
        inputs: {},
        explanation: {},
      },
    ],
    group,
    confirmedStrictShopCount: 1,
    confirmedSyncGrowthShopCount: 0,
    offers: [],
    cost,
    priceReplicable: true,
    brandOrIpRisk: false,
    brandOrIpNonOfficialOnSale: false,
    highQualificationRisk: false,
    identityConflict: false,
  });
  assert.equal(candidateFormalGatesPassed(gates), false);
  assert.ok(gates.some((g) => g.reasonCode === "same_product_insufficient"));
  assert.ok(gates.some((g) => g.reasonCode === "cost_observe_only" || g.reasonCode === "cost_uncertain"));
});

test("brand/IP non-official on-sale exception lifts only brand gate", () => {
  const hard = evaluateHardGates({
    brandOrIpRisk: true,
    brandOrIpNonOfficialOnSale: true,
    highQualificationRisk: false,
    hasTrustedSameProductGroup: true,
    hasGradeASource: true,
    costComplete: true,
    priceReplicable: true,
    shareUrlValid: true,
    insufficientHistory: false,
  });
  assert.equal(hard.passed, true);
  assert.ok(!hard.failures.includes("brand_or_ip_risk"));

  const hardBlocked = evaluateHardGates({
    brandOrIpRisk: true,
    brandOrIpNonOfficialOnSale: false,
    highQualificationRisk: false,
    hasTrustedSameProductGroup: true,
    hasGradeASource: true,
    costComplete: true,
    priceReplicable: true,
    shareUrlValid: true,
    insufficientHistory: false,
  });
  assert.equal(hardBlocked.passed, false);
});

test("trusted same-product requires confirmed 3 shops OR 2 sync-growth", () => {
  const group = aggregateSameProductGroup("c1", [
    {
      schemaVersion: 1,
      variantId: "var-c1-1",
      productId: "p1",
      shopId: "s1",
      match: "strict_same",
      title: "a",
      evidenceIds: [],
    },
    {
      schemaVersion: 1,
      variantId: "var-c1-2",
      productId: "p2",
      shopId: "s2",
      match: "strict_same",
      title: "b",
      evidenceIds: [],
    },
  ]);
  assert.equal(group.strictShopCount, 2);
  assert.equal(group.trusted, false);
  assert.equal(isTrustedSameProductGroup(group, { confirmedStrictShopCount: 2 }), false);
  assert.equal(
    isTrustedSameProductGroup(group, {
      confirmedStrictShopCount: 2,
      confirmedSyncGrowthShopCount: 2,
    }),
    true,
  );
  assert.equal(isTrustedSameProductGroup(group, { confirmedStrictShopCount: 3 }), true);
});

test("cost observe vs formal semantics", () => {
  const observeOnly: CostEstimate = {
    schemaVersion: 1,
    candidateId: "c",
    lowerFen: 800,
    upperFen: null,
    confidence: "medium",
    components: { source: { fen: 800, source: "xiaofeng" } },
    uncertain: false,
    reasonCodes: [],
  };
  assert.equal(costIsCompleteForObserve(observeOnly), true);
  assert.equal(costIsCompleteForFormal(observeOnly), false);

  const formal: CostEstimate = {
    ...observeOnly,
    upperFen: 1200,
    components: {
      source: { fen: 800, source: "xiaofeng" },
      freight: { fen: 200, source: "quote" },
      fees: { fen: 200, source: "estimate" },
    },
  };
  assert.equal(costIsCompleteForFormal(formal), true);
});

test("operation intents: repair cannot write formal; new_formal requires intent", () => {
  assert.equal(resolveOperationIntent({ workflowId: "w", trigger: "repair", mode: "observe" }), "repair_probe");
  assert.equal(
    resolveOperationIntent({
      workflowId: "w",
      trigger: "manual",
      mode: "observe",
      operationIntent: "new_formal_snapshot",
    }),
    "new_formal_snapshot",
  );
  assert.equal(intentMayWriteFormalSnapshot("repair_probe"), false);
  assert.equal(intentMayWriteFormalSnapshot("daily_observe"), true);
  assert.equal(intentMayWriteFormalSnapshot("new_formal_snapshot"), true);
});

test("resource matrix degrades douyin when appium unavailable", () => {
  const matrix = buildResourceMatrix({
    ignoreCutoff: true,
    compass: { status: "available" },
    appium: { status: "unavailable", reasonCode: "appium_unreachable" },
    xiaofengEdge: { status: "available" },
    loginState: { status: "available" },
  });
  assert.equal(matrix.sourceDegrades["douyin-app"], "unavailable");
  assert.equal(matrix.blockDeepDive, false);
});

test("resource matrix blocks deep dive when compass unavailable", () => {
  const matrix = buildResourceMatrix({
    ignoreCutoff: true,
    compass: { status: "unavailable" },
    appium: { status: "available" },
  });
  assert.equal(matrix.blockDeepDive, true);
});

test("observation pack path isolates live vs fixture", () => {
  assert.equal(observationPackPath({ fixtureId: "normal" }), "evidence/fixture.json");
  assert.equal(observationPackPath({}), "evidence/normalized-observation.json");
  assert.equal(observationEvidenceRef({}), "evidence/normalized-observation.json");
});

test("discovery funnel: shortlist 20% capped, deep isolated, source quota", () => {
  const raw = Array.from({ length: 100 }, (_, i) => ({
    discoveryId: `d-${i}`,
    productId: `prod-${i}`,
    title: `商品 ${i}`,
    sourceId: i < 70 ? "hot-board" : `src-${i % 5}`,
    sourceKind: "rank_board" as const,
    capturedAt: "2026-07-28T02:00:00.000Z",
    priceBandFen: 1500 + i,
    fingerprint: `fp-${i}`,
    marketGrowth: 100 - i,
    searchDemand: 50,
    priceFit: 50,
    riskCompleteness: 50,
  }));
  const result = runDiscoveryFunnel(raw, DEFAULT_COMPETITOR_MONITOR_CONFIG);
  assert.ok(result.audit.rawCount <= 1000);
  assert.ok(result.shortlist.length <= 100);
  assert.equal(
    result.shortlist.length,
    lightweightShortlistSize(result.audit.afterDedupeCount, 100),
  );
  assert.ok(result.deep.length <= 5);
  assert.equal(result.deep.length, deepPoolSize(result.shortlist.length, 5));
  assert.ok(result.audit.sourceExhausted.includes("hot-board"));
  // Deep budget must not grow with raw size
  const tiny = runDiscoveryFunnel(raw.slice(0, 3), DEFAULT_COMPETITOR_MONITOR_CONFIG);
  assert.ok(tiny.deep.length <= 3);
  assert.ok(tiny.deep.length <= 5);
});

test("nextRunPlan capped at 3 and history suggests daily_observe", () => {
  const plan = buildNextRunPlan({
    generatedAt: "2026-07-28T04:00:00.000Z",
    runGates: [],
    candidateGates: [
      {
        schemaVersion: 1,
        gateId: "candidate.formal_history",
        level: "candidate",
        labelZh: "正式历史不足",
        status: "fail",
        actualValue: "insufficient",
        reasonCode: "insufficient_history",
        evidenceRefs: [],
        nextActionZh: "等待下一正式日",
      },
      {
        schemaVersion: 1,
        gateId: "candidate.same_product",
        level: "candidate",
        labelZh: "同款不足",
        status: "fail",
        actualValue: 1,
        reasonCode: "same_product_insufficient",
        evidenceRefs: [],
      },
      {
        schemaVersion: 1,
        gateId: "candidate.cost_complete",
        level: "candidate",
        labelZh: "成本",
        status: "fail",
        actualValue: null,
        reasonCode: "cost_uncertain",
        evidenceRefs: [],
      },
      {
        schemaVersion: 1,
        gateId: "candidate.grade_a_source",
        level: "candidate",
        labelZh: "货源",
        status: "fail",
        actualValue: false,
        reasonCode: "no_grade_a_source",
        evidenceRefs: [],
      },
    ],
  });
  assert.equal(plan.items.length, 3);
  assert.equal(plan.items[0]!.suggestedIntent, "daily_observe");
});
