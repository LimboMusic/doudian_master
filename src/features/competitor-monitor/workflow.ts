import path from "node:path";
import type {
  OperationRun,
  OperationStepDef,
  StepHandler,
  WorkflowDefinition,
} from "../../operations/types.js";
import type { WorkflowStore } from "../../operations/runtime/store.js";
import { makeError, OperationWorkflowError } from "../../operations/runtime/errors.js";
import { getFixture, type FixturePack } from "./fixtures.js";
import {
  aggregateSameProductGroup,
  buildPricingPlan,
  classifySourceGrade,
  costIsCompleteForFormal,
  decideCandidateStatus,
  evaluateContinuousGrowth,
  evaluateCrossShop,
  evaluateDemand,
  evaluateHardGates,
  evaluateTrend,
  evaluateWeakShopBreakthrough,
  hasGradeA,
  isTrustedSameProductGroup,
  rankTop5,
  resolveFeedbackEffects,
  orderCandidatesForDeepDive,
  applyFeedbackWithoutBypassingGates,
  variantsForCandidate,
  evaluateRunGates,
  evaluateCandidateFormalGates,
  buildTriAxis,
  deriveQualityStatus,
  deriveRecommendationStatus,
  buildNextRunPlan,
  runDiscoveryFunnel,
  type RawDiscoveryInput,
} from "./rules/index.js";
import { DOMAIN_SCHEMA_VERSION, normalizeShareUrl } from "./domain/index.js";
import type {
  Candidate,
  CostEstimate,
  DiscoveryFunnelAudit,
  GateEvaluation,
  ProductSnapshot,
  ResourceMatrix,
  SameProductGroup,
  SourceOffer,
  WeakShopReview,
} from "./domain/index.js";
import {
  readObservationPack,
  writeObservationPack,
  observationEvidenceRef,
} from "./observation-pack.js";
import {
  buildResourceMatrix,
  probeAppiumAvailability,
  probeLoginStateFile,
  probeXiaofengEdgeProfile,
} from "./resource-preflight.js";
import { runBoundedAgentTask } from "./agent/index.js";
import { updateReportPointers, writeReportArtifacts } from "./report/index.js";
import { recordMaintenanceDay, runMaintenanceCleanupStep } from "./maintenance.js";
import { runRetentionDryRun } from "./retention.js";
import { loadCompetitorMonitorConfig } from "./config.js";
import { listHumanReviewEvents } from "./feedback.js";
import {
  intentMayWriteFormalSnapshot,
  predictRunStatusAssumingStepSuccess,
} from "../../operations/runtime/runner.js";
import {
  runCompassPreflight,
  throwIfCredentialExpired,
} from "./adapters/compass/preflight.js";
import {
  collectCompassCandidates,
  loadHistoryForProduct,
} from "./adapters/compass/index.js";
import { runDouyinDeepDive, type BudgetUsage } from "./adapters/douyin-app/deep-dive.js";
import {
      collectXiaofengSourcesBatch,
  makeUnavailableCost,
  resolveXiaofengMode,
} from "./adapters/xiaofeng/index.js";
import { evaluateWeakShopSignals } from "./adapters/douyin-app/weak-shop.js";

export const COMPETITOR_MONITOR_DAILY = "competitor-monitor-daily";

function step(
  id: string,
  deps: string[],
  caps: OperationStepDef["capabilities"],
  extra?: Partial<OperationStepDef>,
): OperationStepDef {
  return {
    id,
    dependsOn: deps,
    idempotencyKey: extra?.idempotencyKey ?? id,
    capabilities: caps,
    timeoutMs: extra?.timeoutMs ?? 60_000,
    maxAttempts: extra?.maxAttempts ?? 2,
    safeAfterCutoff: extra?.safeAfterCutoff ?? true,
    description: extra?.description,
  };
}

export function buildCompetitorMonitorSteps(
  run: OperationRun,
  opts: { fixtureId?: string },
): OperationStepDef[] {
  const maintenance = step("maintenance_cleanup", [], ["store.write"], {
    description: "隔离证据到期清理 + retention dry-run",
    idempotencyKey: `maintenance_cleanup:${run.reportDate}`,
  });

  if (useFixturePath(run, opts)) {
    return [
      maintenance,
      step("load_fixture", ["maintenance_cleanup"], ["store.write"], {
        description: "加载脱敏 fixture",
      }),
      step("evaluate_rules", ["load_fixture"], ["store.write"]),
      step("agent_annotate", ["evaluate_rules"], ["agent.annotate"]),
      step("render_report", ["agent_annotate"], ["report.render"], { maxAttempts: 1 }),
    ];
  }

  if (webOnlyMode()) {
    return [
      maintenance,
      step("compass_preflight", ["maintenance_cleanup"], ["compass.read"], {
        timeoutMs: 90_000,
        maxAttempts: 1,
      }),
      step("compass_collect", ["compass_preflight"], ["compass.read", "store.write"], {
        timeoutMs: 180_000,
        maxAttempts: 1,
        idempotencyKey: `compass_collect:${run.reportDate}`,
      }),
      step("xiaofeng_source_collect", ["compass_collect"], ["xiaofeng-source.read", "store.write"], {
        timeoutMs: 240_000,
        maxAttempts: 1,
        safeAfterCutoff: false,
      }),
      step("evaluate_rules", ["xiaofeng_source_collect"], ["store.write"]),
      step("agent_annotate", ["evaluate_rules"], ["agent.annotate"]),
      step("render_report", ["agent_annotate"], ["report.render"], { maxAttempts: 1 }),
    ];
  }

  return [
    maintenance,
    step("compass_preflight", ["maintenance_cleanup"], ["compass.read"], {
      description: "电商罗盘凭据与可达性预检",
      timeoutMs: 90_000,
      maxAttempts: 1,
    }),
    step("compass_collect", ["compass_preflight"], ["compass.read", "store.write"], {
      description: "采集榜单候选并写入正式快照",
      timeoutMs: 180_000,
      maxAttempts: 1,
      idempotencyKey: `compass_collect:${run.reportDate}`,
    }),
    step("douyin_deep_dive", ["compass_collect"], ["douyin-app.read", "store.write"], {
      description: "Douyin 身份/搜索/同款/弱店截图",
      timeoutMs: 300_000,
      maxAttempts: 1,
      safeAfterCutoff: false,
    }),
    step("xiaofeng_source_collect", ["douyin_deep_dive"], ["xiaofeng-source.read", "store.write"], {
      description: "晓风/1688 货源与运费",
      timeoutMs: 240_000,
      maxAttempts: 1,
      safeAfterCutoff: false,
    }),
    step("evaluate_rules", ["xiaofeng_source_collect"], ["store.write"]),
    step("agent_annotate", ["evaluate_rules"], ["agent.annotate"]),
    step("render_report", ["agent_annotate"], ["report.render"], { maxAttempts: 1 }),
  ];
}

function packVariantsForCandidate(pack: FixturePack, candidateId: string) {
  return variantsForCandidate(pack.variants, candidateId);
}

function gradeAOffers(offers: SourceOffer[]): SourceOffer[] {
  return offers.filter((o) => o.grade === "A" && !o.similarOnly);
}

function medianPeerFen(variants: FixturePack["variants"], detailPrice: number | null): number | null {
  const prices = variants
    .filter((v) => v.match === "strict_same")
    .map(() => detailPrice ?? 1990);
  if (!prices.length) return detailPrice;
  prices.sort((a, b) => a - b);
  return prices[Math.floor(prices.length / 2)] ?? detailPrice;
}

/**
 * Confirmed shop counts for a same-product group. Only trusts per-member shop
 * identity when every strict_same member resolves to a known Shop record;
 * otherwise falls back to the legacy strictShopCount / syncGrowth heuristic.
 */
function confirmedShopCounts(
  group: SameProductGroup,
  snapshots: ProductSnapshot[],
): { confirmedStrictShopCount: number; confirmedSyncGrowthShopCount: number } {
  const strictMembers = group.members.filter((m) => m.match === "strict_same");
  const shopById = new Map(
    snapshots.filter((s) => s.shop?.shopId).map((s) => [s.shop!.shopId as string, s.shop!]),
  );
  const knownMembers = strictMembers.filter(
    (m) => m.shopId && m.shopId !== "unknown" && shopById.has(m.shopId),
  );
  if (strictMembers.length > 0 && knownMembers.length === strictMembers.length) {
    const confirmedShopIds = new Set(
      knownMembers
        .filter((m) => shopById.get(m.shopId)!.identityStatus === "confirmed")
        .map((m) => m.shopId),
    );
    return {
      confirmedStrictShopCount: confirmedShopIds.size,
      confirmedSyncGrowthShopCount: confirmedShopIds.size >= 2 ? 2 : 0,
    };
  }
  return {
    confirmedStrictShopCount: group.strictShopCount,
    confirmedSyncGrowthShopCount: group.strictShopCount >= 2 ? 2 : 0,
  };
}

function useFixturePath(run: OperationRun, opts: { fixtureId?: string }): boolean {
  return Boolean(opts.fixtureId ?? run.fixtureId);
}

function compassFixtureOnly(): boolean {
  return process.env.COMPETITOR_MONITOR_COMPASS_FIXTURE_ONLY === "1";
}

function webOnlyMode(): boolean {
  return process.env.COMPETITOR_MONITOR_WEB_ONLY === "1";
}

function douyinMode(): "fixture" | "live" {
  const env = (process.env.COMPETITOR_MONITOR_DOUYIN_MODE ?? "").trim().toLowerCase();
  return env === "live" ? "live" : "fixture";
}

function ignoreCutoffEnv(): boolean {
  return process.env.COMPETITOR_MONITOR_IGNORE_CUTOFF === "1";
}

/** Resource matrix probe: Compass status is caller-supplied; Appium probe is skipped (network-safe) for fixture-only runs. */
async function runResourcePreflight(opts: {
  run: OperationRun;
  store: WorkflowStore;
  compassStatus: "available" | "degraded" | "unavailable";
  skipNetworkProbes: boolean;
}): Promise<ResourceMatrix> {
  const appium = opts.skipNetworkProbes
    ? {
        status: "available" as const,
        reasonCode: "fixture_skip_probe",
        detailZh: "Fixture-only 预检跳过 Appium 网络探测",
      }
    : await probeAppiumAvailability();
  const xiaofengEdge = probeXiaofengEdgeProfile();
  const loginState = probeLoginStateFile();
  const matrix = buildResourceMatrix({
    compass: { status: opts.compassStatus },
    appium,
    xiaofengEdge,
    loginState,
    ignoreCutoff: ignoreCutoffEnv(),
  });
  await opts.store.writeJsonArtifact(opts.run.runId, "evidence/resource-matrix.json", matrix);
  await opts.store.updateRun(opts.run.runId, { resourceMatrix: matrix });
  return matrix;
}

const handlers: Record<string, StepHandler> = {
  async maintenance_cleanup({ run, store }) {
    const config = loadCompetitorMonitorConfig({ shopId: run.shopId });
    const result = await runMaintenanceCleanupStep(store);
    const streak = await recordMaintenanceDay(
      store,
      run.reportDate,
      result.status === "maintenance_partial",
    );
    const retention = await runRetentionDryRun({ config });
    await store.updateRun(run.runId, {
      maintenance: {
        status: result.status,
        pendingCleanupCount: result.pendingCleanupCount,
        errorSummary: result.errorSummary,
      },
    });
    await store.writeJsonArtifact(run.runId, "evidence/maintenance.json", { result, streak });
    await store.writeJsonArtifact(run.runId, "evidence/retention-dry-run.json", retention);
    return {
      outputSummary: {
        ...result,
        degraded: streak.degraded,
        retentionWouldDelete: retention.wouldDeleteCount,
      },
      warnings:
        result.status === "maintenance_partial"
          ? ["maintenance_partial"]
          : streak.degraded
            ? ["maintenance_degraded"]
            : [],
    };
  },

  async load_fixture({ run, store }) {
    const id = run.fixtureId ?? "normal";
    const pack = getFixture(id);
    await store.writeJsonArtifact(run.runId, "evidence/fixture.json", pack);
    return {
      outputSummary: { fixtureId: id, candidateCount: pack.candidates.length },
      dataSources: pack.partialSources
        ? { xiaofeng: "unavailable", compass: "available", "douyin-app": "available" }
        : { xiaofeng: "available", compass: "available", "douyin-app": "available" },
      warnings: pack.partialSources ? ["xiaofeng_unavailable"] : [],
    };
  },

  async compass_preflight({ run, store }) {
    if (compassFixtureOnly()) {
      const result = {
        status: "available" as const,
        audit: {
          credentialPresent: true,
          pathBasename: "fixture-only",
          schemaVersion: 1,
          cookieCount: 0,
          source: "fixture",
          importedAt: null,
          platform: process.platform,
        },
        evidenceId: "ev-compass-preflight-fixture",
        repairHint: undefined as string | undefined,
      };
      await store.writeJsonArtifact(run.runId, "evidence/compass-preflight.json", result);
      const matrix = await runResourcePreflight({
        run,
        store,
        compassStatus: result.status,
        skipNetworkProbes: true,
      });
      return {
        outputSummary: { status: result.status, fixtureOnly: true },
        dataSources: { compass: "available", ...matrix.sourceDegrades },
        warnings: matrix.blockDeepDive ? ["resource_block_deep_dive"] : [],
      };
    }

    const result = await runCompassPreflight();
    await store.writeJsonArtifact(run.runId, "evidence/compass-preflight.json", {
      status: result.status,
      audit: result.audit,
      httpStatus: result.httpStatus,
      schemaOk: result.schemaOk,
      schemaMissing: result.schemaMissing,
      repairHint: result.repairHint,
      evidenceId: result.evidenceId,
      errorCode: result.error?.code,
      errorClass: result.error?.class,
    });

    if (result.status === "credential_expired") {
      throwIfCredentialExpired(result);
    }

    const compassStatus: "available" | "degraded" | "unavailable" =
      result.status === "available" ? "available" : result.status === "degraded" ? "degraded" : "unavailable";
    const matrix = await runResourcePreflight({
      run,
      store,
      compassStatus,
      skipNetworkProbes: compassFixtureOnly(),
    });

    return {
      outputSummary: {
        status: result.status,
        schemaOk: result.schemaOk,
        repairHint: result.repairHint,
      },
      dataSources: { compass: compassStatus, ...matrix.sourceDegrades },
      warnings: [
        ...(result.status === "degraded"
          ? ["compass_preflight_degraded"]
          : result.status === "unavailable"
            ? ["compass_unavailable"]
            : []),
        ...(matrix.blockDeepDive ? ["resource_block_deep_dive"] : []),
      ],
    };
  },

  async compass_collect({ run, store }) {
    const config = loadCompetitorMonitorConfig({ shopId: run.shopId });
    const evidenceDir = path.join(
      process.cwd(),
      ".data",
      "competitor-monitor",
      "runs",
      run.runId,
      "evidence",
      "compass",
    );

    const collected = await collectCompassCandidates({
      reportDate: run.reportDate,
      evidenceDir,
      fixtureOnly: compassFixtureOnly(),
      maxCandidates: config.budgets.maxRawDiscoveredCandidates,
    });

    await store.writeJsonArtifact(run.runId, "evidence/compass-collect.json", {
      sourceStatus: collected.sourceStatus,
      warnings: collected.warnings,
      evidence: collected.evidence,
      primaryCandidate: collected.primaryCandidate,
      candidates: collected.candidates,
      searchTermCount: collected.searchTerms7d.length,
      ownShopCount: collected.ownShop.length,
      snapshotIds: collected.snapshots.map((s) => s.snapshotId),
    });

    if (collected.sourceStatus === "credential_expired") {
      throw new OperationWorkflowError(
        makeError(
          "credential_expired",
          "compass_collect_credential_expired",
          "Compass collect auth failed",
          {
            retryable: false,
            details: { repair: "Re-import DPAPI credential after login" },
          },
        ),
      );
    }

    const summaries = collected.candidates ?? [];

    // High-capacity discovery funnel: raw compass rank rows → dedupe/quota → lightweight
    // shortlist → deep pool. Only `funnel.deep` goes on to Douyin/晓风 deep-dive budgets.
    const rawDiscovered: RawDiscoveryInput[] = summaries.map((s) => ({
      discoveryId: `disc-${s.productId}`,
      productId: s.productId,
      title: s.title,
      sourceId: "compass-rank-1d",
      sourceKind: "rank_board",
      capturedAt: new Date().toISOString(),
      marketGrowth: s.rank != null ? -s.rank : undefined,
    }));
    const funnel = runDiscoveryFunnel(rawDiscovered, config);
    await store.writeJsonArtifact(run.runId, "evidence/discovery-funnel.json", funnel.audit);

    const deepProductIds = new Set(funnel.deep.map((d) => d.productId));
    const deepSummaries = summaries.filter((s) => deepProductIds.has(s.productId));
    const repairProbe = run.operationIntent === "repair_probe";

    const candidates: Candidate[] = [];
    const allSnapshots: ProductSnapshot[] = [];

    for (const summary of deepSummaries) {
      const history = await loadHistoryForProduct(summary.productId);
      const snaps = history.length > 0 ? history : collected.snapshots.filter((s) => s.productId === summary.productId);
      // repair_probe is observe-only auxiliary probing: never let it masquerade as a formal snapshot.
      allSnapshots.push(
        ...(repairProbe
          ? snaps.map((s) => (s.role === "formal" ? { ...s, role: "auxiliary" as const } : s))
          : snaps),
      );
      candidates.push({
        schemaVersion: DOMAIN_SCHEMA_VERSION,
        candidateId: `cand-${summary.productId}`,
        productId: summary.productId,
        title: summary.title,
        status: "watching",
        cycleId: `cycle-${summary.productId}-${run.reportDate}`,
        hardGateFailures: [],
        reasonCodes: [],
      });
    }

    const pack: FixturePack = {
      id: "compass-live",
      description: "Live or fixture-backed Compass candidate pack",
      snapshots: allSnapshots,
      candidates,
      variants: [],
      offers: [],
      costs: [],
      brandOrIpRiskIds: [],
      partialSources: true,
    };

    await writeObservationPack(store, run.runId, pack, { fixtureId: run.fixtureId });
    await store.writeJsonArtifact(run.runId, "evidence/compass-demand.json", {
      searchLift: collected.searchTerms7d.some((t) => t.searchLift),
      compassDemandOk: collected.searchTerms7d.length > 0,
      termSample: collected.searchTerms7d.slice(0, 5).map((t) => t.term),
    });
    await store.writeJsonArtifact(run.runId, "evidence/budget-usage.json", {
      searchQueriesUsed: 0,
      screenshotsUsed: 0,
      deepCandidates: candidates.length,
      maxDeepCandidates: config.budgets.maxDeepCandidatesPerDay,
    });

    const minHistory = Math.min(
      ...deepSummaries.map((s) => s.formalHistoryCount),
      deepSummaries.length ? deepSummaries[0]!.formalHistoryCount : 0,
    );

    const compassStatus =
      collected.sourceStatus === "available"
        ? "available"
        : collected.sourceStatus === "degraded"
          ? "degraded"
          : "unavailable";

    return {
      outputSummary: {
        candidateCount: candidates.length,
        minFormalHistoryCount: deepSummaries.length ? minHistory : 0,
        sourceStatus: collected.sourceStatus,
        discoveryRawCount: funnel.audit.rawCount,
        discoveryShortlistCount: funnel.audit.shortlistCount,
        discoveryDeepCount: funnel.audit.deepCount,
      },
      dataSources: {
        compass: compassStatus,
        xiaofeng: "unavailable",
        "douyin-app": "unavailable",
      },
      warnings: [
        ...collected.warnings,
        ...(minHistory < config.thresholds.minComparableSnapshots
          ? ["insufficient_history_expected"]
          : []),
        ...funnel.audit.sourceExhausted.map((id) => `discovery_source_exhausted:${id}`),
      ],
    };
  },

  async douyin_deep_dive({ run, store }) {
    const config = loadCompetitorMonitorConfig({ shopId: run.shopId });
    const pack = await readObservationPack<FixturePack>(store, run.runId, { fixtureId: run.fixtureId });
    if (!pack?.candidates.length) {
      return {
        outputSummary: { skipped: true },
        warnings: ["no_candidates_for_douyin"],
      };
    }

    let budget: BudgetUsage = { searchQueriesUsed: 0, screenshotsUsed: 0 };
    const existingBudget = await store.readJsonArtifact<BudgetUsage & { deepCandidates?: number }>(
      run.runId,
      "evidence/budget-usage.json",
    );
    if (existingBudget) budget = { ...budget, ...existingBudget };

    const deepResults = [];
    const allVariants = [...pack.variants];
    const weakReviews: WeakShopReview[] = [];
    const warnings: string[] = [];
    let douyinStatus: "available" | "degraded" | "unavailable" = "unavailable";

    const reviewEvents = await listHumanReviewEvents(store);
    const feedbackEffects = resolveFeedbackEffects({
      events: reviewEvents,
      reportDate: run.reportDate,
    });
    const { ordered: toDive, followUsed, blocked } = orderCandidatesForDeepDive(
      pack.candidates,
      feedbackEffects,
      config.budgets.maxDeepCandidatesPerDay,
      config.budgets.maxHumanFollowPerDay,
    );
    if (blocked.length) warnings.push(`feedback_exclude_blocked:${blocked.join(",")}`);
    if (followUsed > 0) warnings.push(`feedback_follow_slots:${followUsed}`);

    const candidateById = new Map(pack.candidates.map((c) => [c.candidateId, { ...c }]));
    const mergedSnapshots = [...pack.snapshots];

    for (const c of toDive) {
      const { result, budget: nextBudget } = await runDouyinDeepDive({
        candidateId: c.candidateId,
        productId: c.productId,
        title: c.title,
        reportDate: run.reportDate,
        runId: run.runId,
        config,
        budget,
        mode: douyinMode(),
      });
      budget = nextBudget;
      deepResults.push(result);
      allVariants.push(...result.variants);
      weakReviews.push(...result.weakShopReviews);
      warnings.push(...result.warnings);
      if (result.sourceStatus === "available") douyinStatus = "available";
      else if (result.sourceStatus === "degraded" && douyinStatus !== "available") {
        douyinStatus = "degraded";
      }

      const shareSnap = result.detailSnapshot ?? result.identitySnapshot;
      const existing = candidateById.get(c.candidateId);
      if (existing && shareSnap?.shareUrl) {
        candidateById.set(c.candidateId, {
          ...existing,
          shareUrl: shareSnap.shareUrl,
          shareCode: shareSnap.shareCode ?? existing.shareCode,
          title: shareSnap.title || existing.title,
        });
      }
      if (result.identitySnapshot) mergedSnapshots.push(result.identitySnapshot);
      if (result.detailSnapshot) mergedSnapshots.push(result.detailSnapshot);
    }

    await store.writeJsonArtifact(run.runId, "evidence/douyin-deep-dive.json", deepResults);
    await store.writeJsonArtifact(run.runId, "evidence/weak-shop-reviews.json", weakReviews);
    await writeObservationPack(
      store,
      run.runId,
      {
        ...pack,
        candidates: pack.candidates.map((c) => candidateById.get(c.candidateId) ?? c),
        snapshots: mergedSnapshots,
        variants: allVariants,
      },
      { fixtureId: run.fixtureId },
    );
    await store.writeJsonArtifact(run.runId, "evidence/budget-usage.json", {
      ...budget,
      deepCandidates: toDive.length,
      maxDeepCandidates: config.budgets.maxDeepCandidatesPerDay,
      deepCandidateIds: toDive.map((c) => c.candidateId),
      followSlotsUsed: followUsed,
      feedbackBlockedIds: blocked,
    });

    return {
      outputSummary: {
        deepCount: deepResults.length,
        variantCount: allVariants.length,
        weakReviewCount: weakReviews.length,
      },
      dataSources: { "douyin-app": douyinStatus },
      warnings,
    };
  },

  async xiaofeng_source_collect({ run, store }) {
    const config = loadCompetitorMonitorConfig({ shopId: run.shopId });
    const pack = await readObservationPack<FixturePack>(store, run.runId, { fixtureId: run.fixtureId });
    if (!pack?.candidates.length) {
      return { outputSummary: { skipped: true }, warnings: ["no_candidates_for_xiaofeng"] };
    }

    const xfMode = resolveXiaofengMode();
    const allOffers: SourceOffer[] = [];
    const similarOffers: SourceOffer[] = [];
    const allCosts: CostEstimate[] = [];
    const collectResults = [];
    const warnings: string[] = webOnlyMode() ? ["web_only_mobile_pending"] : [];

    const budgetMeta = await store.readJsonArtifact<{ deepCandidateIds?: string[] }>(
      run.runId,
      "evidence/budget-usage.json",
    );
    const deepIds = new Set(budgetMeta?.deepCandidateIds ?? []);
    const xfCandidates =
      deepIds.size > 0
        ? pack.candidates.filter((c) => deepIds.has(c.candidateId))
        : pack.candidates.slice(0, config.budgets.maxDeepCandidatesPerDay);

    const batchResults = await collectXiaofengSourcesBatch(
      xfCandidates.map((c) => ({
        candidateId: c.candidateId,
        title: c.title,
        config,
        mode: xfMode,
        includeSimilar: true,
      })),
    );
    for (let index = 0; index < xfCandidates.length; index += 1) {
      const c = xfCandidates[index]!;
      const result = batchResults[index] ?? {
        sourceStatus: "unavailable" as const,
        offers: [],
        similarOffers: [],
        shippingQuotes: [],
        cost: null,
        warnings: ["xiaofeng_batch_result_missing"],
      };
      collectResults.push({ candidateId: c.candidateId, ...result });
      allOffers.push(...result.offers);
      similarOffers.push(...result.similarOffers);
      if (result.cost) allCosts.push(result.cost);
      else if (result.sourceStatus === "unavailable") {
        allCosts.push(makeUnavailableCost(c.candidateId, "xiaofeng_unavailable"));
      }
      warnings.push(...result.warnings);
    }

    await store.writeJsonArtifact(run.runId, "evidence/xiaofeng-collect.json", collectResults);
    await writeObservationPack(
      store,
      run.runId,
      { ...pack, offers: allOffers, costs: allCosts },
      { fixtureId: run.fixtureId },
    );
    await store.writeJsonArtifact(run.runId, "evidence/similar-offers.json", similarOffers);

    const xfStatus =
      collectResults.some((r) => r.sourceStatus === "available")
        ? "available"
        : collectResults.some((r) => r.sourceStatus === "degraded")
          ? "degraded"
          : "unavailable";

    return {
      outputSummary: {
        offerCount: allOffers.length,
        similarCount: similarOffers.length,
        costCount: allCosts.length,
      },
      dataSources: { xiaofeng: xfStatus },
      warnings: warnings.length ? warnings : xfStatus === "unavailable" ? ["xiaofeng_unavailable"] : [],
    };
  },

  async evaluate_rules({ run, store }) {
    const config = loadCompetitorMonitorConfig({ shopId: run.shopId });
    const pack = await readObservationPack<FixturePack>(store, run.runId, { fixtureId: run.fixtureId });
    if (!pack) {
      throw new OperationWorkflowError(
        makeError("validation", "fixture_missing", "observation pack missing"),
      );
    }
    const brandOrIpNonOfficialOnSaleIds =
      (pack as unknown as { brandOrIpNonOfficialOnSaleIds?: string[] })
        .brandOrIpNonOfficialOnSaleIds ?? [];

    const weakReviews =
      (await store.readJsonArtifact<WeakShopReview[]>(
        run.runId,
        "evidence/weak-shop-reviews.json",
      )) ?? [];
    const similarOffers =
      (await store.readJsonArtifact<SourceOffer[]>(run.runId, "evidence/similar-offers.json")) ??
      [];

    const reviewEvents = await listHumanReviewEvents(store);
    const feedbackEffects = resolveFeedbackEffects({
      events: reviewEvents,
      reportDate: run.reportDate,
    });

    const evaluated: Candidate[] = [];
    const groups: SameProductGroup[] = [];
    const rankables = [];
    const candidateGatesById: Record<string, GateEvaluation[]> = {};
    const demandMeta = await store.readJsonArtifact<{
      searchLift?: boolean;
      compassDemandOk?: boolean;
    }>(run.runId, "evidence/compass-demand.json");

    for (const c0 of pack.candidates) {
      const snaps = pack.snapshots.filter((s) => s.productId === c0.productId);
      const trend = evaluateTrend(snaps);
      const useVariants = packVariantsForCandidate(pack, c0.candidateId);
      const group = aggregateSameProductGroup(c0.candidateId, useVariants);
      groups.push(group);

      const offers = pack.offers.filter((o) => o.candidateId === c0.candidateId);
      const gradeAOnly = gradeAOffers(offers);
      const cost = pack.costs.find((x) => x.candidateId === c0.candidateId);

      const detailPrice =
        snaps.find((s) => s.source === "douyin-app")?.priceFen ??
        snaps[snaps.length - 1]?.priceFen ??
        null;
      const peerMedian = medianPeerFen(useVariants, detailPrice);

      const pricing = buildPricingPlan({
        candidateId: c0.candidateId,
        points: gradeAOnly.length
          ? gradeAOnly.map((o) => ({
              sku: o.skuLabel ?? "default",
              peerPriceFen: peerMedian ?? detailPrice ?? 0,
              costUpperFen: cost?.upperFen ?? o.priceFen + 100,
            }))
          : [],
        peerMedianFen: peerMedian,
        costUpperFen: cost?.upperFen ?? null,
      });

      const growth = evaluateContinuousGrowth({
        trendConfidence: trend.confidence,
        trendReason: trend.reasonCode,
      });
      const cross = evaluateCrossShop({
        strictShopCount: group.strictShopCount,
        syncGrowthShops: group.strictShopCount >= 2 ? 2 : 0,
      });

      const candidateWeak = weakReviews.filter((w) => w.candidateId === c0.candidateId);
      const topWeak = candidateWeak.slice(0, 3);
      let requiredMet = 0;
      let optionalMet = 0;
      for (const w of topWeak) {
        const ev = evaluateWeakShopSignals({
          lowFollowerShop: w.requiredSignals.includes("low_follower_shop"),
          lowShopScore: w.requiredSignals.includes("low_shop_score"),
          lowOverallSales: w.requiredSignals.includes("low_overall_sales"),
          recentBreakout: w.optionalSignals.includes("recent_breakout"),
          priceUndercut: w.optionalSignals.includes("price_undercut"),
        });
        requiredMet = Math.max(requiredMet, ev.requiredMet);
        optionalMet = Math.max(optionalMet, ev.optionalMet);
      }
      const weak = evaluateWeakShopBreakthrough({ requiredMet, optionalMet });

      const demand = evaluateDemand({
        searchLift: demandMeta?.searchLift ?? true,
        compassDemandOk: demandMeta?.compassDemandOk ?? true,
      });
      const signals = [growth, cross, weak, demand];

      const share = normalizeShareUrl(c0.shareUrl);
      const { confirmedStrictShopCount, confirmedSyncGrowthShopCount } = confirmedShopCounts(
        group,
        pack.snapshots,
      );
      const brandOrIpRisk = pack.brandOrIpRiskIds.includes(c0.candidateId);
      const brandOrIpNonOfficialOnSale = brandOrIpNonOfficialOnSaleIds.includes(c0.candidateId);
      const hard = evaluateHardGates({
        brandOrIpRisk,
        brandOrIpNonOfficialOnSale,
        highQualificationRisk: false,
        hasTrustedSameProductGroup: isTrustedSameProductGroup(group, {
          confirmedStrictShopCount,
          confirmedSyncGrowthShopCount,
        }),
        hasGradeASource: hasGradeA(gradeAOnly),
        costComplete: cost ? costIsCompleteForFormal(cost) : false,
        priceReplicable: pricing.priceReplicable,
        shareUrlValid: share.ok,
        insufficientHistory: trend.reasonCode === "insufficient_history",
      });

      const decision = decideCandidateStatus({
        hardGates: hard,
        signals,
        insufficientHistory: trend.reasonCode === "insufficient_history",
        brandOrIpRisk,
        brandOrIpNonOfficialOnSale,
      });

      const shopIdentityStatus = snaps[snaps.length - 1]?.shop?.identityStatus ?? "unknown";
      candidateGatesById[c0.candidateId] = evaluateCandidateFormalGates({
        candidateId: c0.candidateId,
        shareUrlValid: share.ok,
        productIdentityResolved: Boolean(c0.productId),
        shopIdentityStatus,
        insufficientHistory: trend.reasonCode === "insufficient_history",
        snapshotGap: snaps.some((s) => Boolean(s.breakpoint)),
        signals,
        group,
        confirmedStrictShopCount,
        confirmedSyncGrowthShopCount,
        offers,
        cost: cost ?? null,
        priceReplicable: pricing.priceReplicable,
        brandOrIpRisk,
        brandOrIpNonOfficialOnSale,
        highQualificationRisk: false,
        identityConflict: false,
        evidenceRefs: [`evidence/eval-${c0.candidateId}.json`],
        evidenceCapturedAt: snaps[snaps.length - 1]?.capturedAt,
      });

      const cRaw: Candidate = {
        ...c0,
        status: decision.status,
        hardGateFailures: hard.failures,
        reasonCodes: decision.reasonCodes,
        shareUrl: share.ok ? share.shareUrl : c0.shareUrl,
        shareCode: share.ok ? share.shareCode : c0.shareCode,
      };
      const c = applyFeedbackWithoutBypassingGates(
        cRaw,
        feedbackEffects.get(c0.candidateId),
      );
      evaluated.push(c);
      rankables.push({
        candidate: c,
        evidenceTrust: group.trusted ? 3 : 1,
        growth: growth.passed ? 2 : 0,
        crossShop: cross.passed ? 2 : 0,
        priceReplicableScore: pricing.priceReplicable ? 2 : 0,
        profit: pricing.templates[0]?.contributionProfitFen ?? 0,
      });

      await store.writeJsonArtifact(run.runId, `evidence/eval-${c.candidateId}.json`, {
        trend,
        signals,
        hard,
        group,
        pricing,
        decision,
        similarOfferCount: similarOffers.filter((o) => o.candidateId === c0.candidateId).length,
        gradeAOffers: gradeAOnly.map((o) =>
          classifySourceGrade({
            skuExact: o.grade === "A",
            priceFen: o.priceFen,
            medianPeerFen: peerMedian,
            freshHours: 2,
            abnormalLowPriceRatio: config.thresholds.abnormalLowPriceRatio,
          }),
        ),
      });
    }

    const top5 = rankTop5(rankables, config.budgets.maxActionableRecommendations).map(
      (r) => r.candidate,
    );
    await store.writeJsonArtifact(run.runId, "evidence/evaluated.json", {
      candidates: evaluated,
      top5,
      groups,
      similarOffers,
    });
    await store.writeJsonArtifact(run.runId, "evidence/gate-evaluations.json", {
      candidateGates: candidateGatesById,
    });
    return {
      outputSummary: {
        candidateCount: evaluated.length,
        top5: top5.map((c) => c.candidateId),
        actionableCount: top5.length,
      },
    };
  },

  async agent_annotate({ run, store }) {
    const config = loadCompetitorMonitorConfig({ shopId: run.shopId });
    const pack = await readObservationPack<{ agentFail?: boolean }>(store, run.runId, {
      fixtureId: run.fixtureId,
    });
    const evaluated = await store.readJsonArtifact<{
      candidates: Candidate[];
      top5: Candidate[];
    }>(run.runId, "evidence/evaluated.json");
    if (!evaluated) {
      throw new OperationWorkflowError(
        makeError("validation", "eval_missing", "evaluated.json missing"),
      );
    }

    const evidenceIds = new Set(evaluated.candidates.map((c) => `ev-${c.candidateId}`));
    const annotations: Record<string, string> = {};
    const toAnnotate = evaluated.top5.length
      ? evaluated.top5
      : evaluated.candidates.slice(0, config.budgets.maxHumanFollowPerDay);

    for (const c of toAnnotate) {
      const record = await runBoundedAgentTask({
        kind: "recommendation_narrative",
        payload: { candidateId: c.candidateId, title: c.title },
        allowedEvidenceIds: evidenceIds,
        timeoutMs: 5_000,
        executor: async ({ signal: s }) => {
          if (pack?.agentFail) throw new Error("agent_forced_fail");
          if (s.aborted) throw new Error("aborted");
          return {
            evidenceIds: [`ev-${c.candidateId}`],
            enums: { stance: "recommend" as const },
            text: `${c.title}：规则判定 ${c.status}`,
          };
        },
      });
      await store.writeJsonArtifact(run.runId, `agent-tasks/${record.taskId}.json`, record);
      annotations[c.candidateId] =
        record.status === "ok"
          ? String((record.output as { text?: string })?.text ?? "ok")
          : `unknown: ${(record.validation?.errors ?? []).join(",")}`;
    }

    await store.writeJsonArtifact(run.runId, "evidence/annotations.json", annotations);
    return {
      outputSummary: { annotated: Object.keys(annotations).length },
      warnings: pack?.agentFail ? ["agent_degraded_unknown"] : [],
    };
  },

  async render_report({ run, store }) {
    const evaluated = await store.readJsonArtifact<{
      candidates: Candidate[];
      top5: Candidate[];
      groups: SameProductGroup[];
      similarOffers?: SourceOffer[];
    }>(run.runId, "evidence/evaluated.json");
    const annotations =
      (await store.readJsonArtifact<Record<string, string>>(
        run.runId,
        "evidence/annotations.json",
      )) ?? {};
    if (!evaluated) {
      throw new OperationWorkflowError(
        makeError("validation", "eval_missing", "evaluated.json missing for report"),
      );
    }

    const current = (await store.getRun(run.runId))!;
    const steps = await store.listSteps(run.runId);
    const predictedStatus = predictRunStatusAssumingStepSuccess(steps, "render_report");
    await store.updateRun(run.runId, { status: "rendering" });

    const reportsRoot = path.join(process.cwd(), "reports", "competitor-monitor");
    const alerts = current.warnings.includes("maintenance_degraded")
      ? [
          {
            alertId: `maintenance_degraded-${current.reportDate}`,
            type: "maintenance_degraded",
            message: "维护层连续 degraded（第一阶段仅 Web/日报展示）",
          },
        ]
      : [];

    const hasXiaofeng =
      current.dataSources.xiaofeng === "available" || current.dataSources.xiaofeng === "degraded";
    const hasDouyin =
      current.dataSources["douyin-app"] === "available" ||
      current.dataSources["douyin-app"] === "degraded";
    const webOnly = webOnlyMode();
    const sourcesOk =
      hasXiaofeng &&
      (webOnly || hasDouyin) &&
      !current.warnings.includes("xiaofeng_unavailable") &&
      !current.warnings.includes("insufficient_history_expected");
    const legacyEligibleFormal =
      !webOnly && sourcesOk && predictedStatus === "completed" && evaluated.top5.length > 0;

    const gateEvaluations = await store.readJsonArtifact<{
      candidateGates?: Record<string, GateEvaluation[]>;
    }>(run.runId, "evidence/gate-evaluations.json");
    const candidateGatesById = gateEvaluations?.candidateGates ?? {};
    const candidateGates = Object.values(candidateGatesById).flat();
    const gatesAvailable = Object.keys(candidateGatesById).length > 0;

    const runGates = evaluateRunGates({
      requiredStepsTerminal: predictedStatus === "completed",
      integrityOk: true,
      evidenceRefsReadable: true,
      dataSources: current.dataSources,
      fieldCoverageRatio: null,
      pointerConsistent: true,
      evidenceRefs: [
        "evidence/compass-collect.json",
        "evidence/evaluated.json",
        observationEvidenceRef({ fixtureId: run.fixtureId }),
      ],
    });
    const qualityStatus = deriveQualityStatus({ runGates, dataSources: current.dataSources });
    const anyWarmingUp = evaluated.candidates.some(
      (c) =>
        c.status === "insufficient_history" || c.reasonCodes.includes("insufficient_history"),
    );
    const recommendationStatus = deriveRecommendationStatus({ candidateGatesById, anyWarmingUp });
    const triAxis = buildTriAxis({
      runStatus: predictedStatus,
      qualityStatus,
      recommendationStatus,
    });
    const nextRunPlan =
      qualityStatus !== "complete" || recommendationStatus !== "eligible"
        ? buildNextRunPlan({
            generatedAt: new Date().toISOString(),
            runGates,
            candidateGates,
            maxItems: 3,
          })
        : undefined;

    const pointersBefore = await store.getPointers();
    const existingFormalForDate = pointersBefore.formalByDate[current.reportDate];
    const intent = current.operationIntent ?? "daily_observe";
    const gateBasedEligible = recommendationStatus === "eligible" && evaluated.top5.length > 0;
    const eligibleFormal =
      !webOnly &&
      intentMayWriteFormalSnapshot(intent) &&
      (gatesAvailable ? gateBasedEligible : legacyEligibleFormal);
    const shouldUpdateFormalPointers =
      eligibleFormal && (!existingFormalForDate || !current.force);

    const pack =
      (await readObservationPack<{
        candidates?: Candidate[];
        offers?: SourceOffer[];
        costs?: Array<{
          candidateId: string;
          lowerFen: number | null;
          upperFen: number | null;
          components?: { freight?: { fen: number | null } };
        }>;
        variants?: Array<{ candidateId?: string; productId?: string }>;
      }>(store, run.runId, { fixtureId: run.fixtureId })) ?? {};
    const resourceMatrix =
      (await store.readJsonArtifact<ResourceMatrix>(run.runId, "evidence/resource-matrix.json")) ??
      undefined;
    const discoveryAudit = await store.readJsonArtifact<DiscoveryFunnelAudit>(
      run.runId,
      "evidence/discovery-funnel.json",
    );
    const discoveryAuditSummary = discoveryAudit
      ? {
          rawCount: discoveryAudit.rawCount,
          shortlistCount: discoveryAudit.shortlistCount,
          deepCount: discoveryAudit.deepCount,
          sourceExhausted: discoveryAudit.sourceExhausted,
        }
      : undefined;
    const douyin =
      (await store.readJsonArtifact<
        Array<{
          candidateId: string;
          detailSnapshot?: {
            priceFen?: number | null;
            salesRange?: { lower: number | null; upper: number | null };
            shareUrl?: string;
            shareCode?: string;
          };
          identitySnapshot?: { shareUrl?: string; shareCode?: string };
          variants?: unknown[];
          group?: { strictShopCount?: number };
        }>
      >(run.runId, "evidence/douyin-deep-dive.json")) ?? [];
    const dyById = new Map(douyin.map((d) => [d.candidateId, d]));
    const costById = new Map((pack.costs ?? []).map((c) => [c.candidateId, c]));
    const offersById = new Map<string, SourceOffer[]>();
    for (const o of pack.offers ?? []) {
      const list = offersById.get(o.candidateId) ?? [];
      list.push(o);
      offersById.set(o.candidateId, list);
    }

    // Repair share URLs on candidates if Douyin collected them but evaluate missed the merge.
    const candidates = evaluated.candidates.map((c) => {
      if (c.shareUrl) return c;
      const dy = dyById.get(c.candidateId);
      const share = dy?.detailSnapshot?.shareUrl ?? dy?.identitySnapshot?.shareUrl;
      const shareCode = dy?.detailSnapshot?.shareCode ?? dy?.identitySnapshot?.shareCode;
      return share ? { ...c, shareUrl: share, shareCode } : c;
    });
    const top5 = evaluated.top5.map((c) => candidates.find((x) => x.candidateId === c.candidateId) ?? c);
    const groups = (evaluated.groups ?? []).map((g) => ({
      ...g,
      members: g.members.map((m) => {
        if (m.title) return m;
        const variant = (pack.variants as Array<{ productId?: string; title?: string }> | undefined)?.find(
          (v) => v.productId === m.productId,
        );
        return variant?.title ? { ...m, title: variant.title } : m;
      }),
    }));

    const evidenceByCandidate: Record<
      string,
      {
        priceFen?: number | null;
        salesLower?: number | null;
        salesUpper?: number | null;
        costLowerFen?: number | null;
        costUpperFen?: number | null;
        freightFen?: number | null;
        offerCount?: number;
        offerGradeSummary?: string;
        variantCount?: number;
        strictShopCount?: number;
      }
    > = {};
    for (const c of candidates) {
      const dy = dyById.get(c.candidateId);
      const cost = costById.get(c.candidateId);
      const offers = offersById.get(c.candidateId) ?? [];
      const grades = offers.map((o) => o.grade);
      evidenceByCandidate[c.candidateId] = {
        priceFen: dy?.detailSnapshot?.priceFen ?? null,
        salesLower: dy?.detailSnapshot?.salesRange?.lower ?? null,
        salesUpper: dy?.detailSnapshot?.salesRange?.upper ?? null,
        costLowerFen: cost?.lowerFen ?? null,
        costUpperFen: cost?.upperFen ?? null,
        freightFen: cost?.components?.freight?.fen ?? null,
        offerCount: offers.length,
        offerGradeSummary: grades.length
          ? `A${grades.filter((g) => g === "A").length}/B${grades.filter((g) => g === "B").length}/C${grades.filter((g) => g === "C").length}`
          : undefined,
        variantCount: dy?.variants?.length ?? 0,
        strictShopCount: dy?.group?.strictShopCount ?? 0,
      };
    }

    const evidenceRefs = [
      "evidence/compass-collect.json",
      "evidence/compass-demand.json",
      "evidence/douyin-deep-dive.json",
      "evidence/xiaofeng-collect.json",
      "evidence/evaluated.json",
      observationEvidenceRef({ fixtureId: run.fixtureId }),
      ...candidates.map((c) => `evidence/eval-${c.candidateId}.json`),
    ];
    const { htmlPath, manifest } = await writeReportArtifacts({
      reportsRoot,
      model: {
        run: current,
        candidates,
        top5,
        groups,
        annotations,
        evidenceByCandidate,
        maintenanceWarning: current.maintenance
          ? {
              status: current.maintenance.status,
              errorSummary: current.maintenance.errorSummary,
              pendingCleanupCount: current.maintenance.pendingCleanupCount,
            }
          : undefined,
        alerts,
        triAxis,
        runGates,
        candidateGates,
        nextRunPlan,
        resourceMatrix,
        discoveryAuditSummary,
        reportKind: shouldUpdateFormalPointers ? "formal_recommendation" : "observation",
      },
      statusOverride: webOnly ? "partial" : predictedStatus,
      updateDateIndex: shouldUpdateFormalPointers,
      evidenceRefs,
    });

    await updateReportPointers({
      reportsRoot,
      run: current,
      htmlRelativePath: manifest.htmlRelativePath,
      isComplete: shouldUpdateFormalPointers,
    });

    await store.writeJsonArtifact(run.runId, "report/report-manifest.json", manifest);

    const pointers = await store.getPointers();
    pointers.latestRunId = current.runId;
    pointers.latestDailyPath = htmlPath;
    if (shouldUpdateFormalPointers) {
      pointers.formalByDate[current.reportDate] = current.runId;
      pointers.latestCompleteRunId = current.runId;
      pointers.latestCompletePath = htmlPath;
    }
    await store.setPointers(pointers);

    await store.updateRun(run.runId, {
      reportPath: htmlPath,
      formalReportSelected: shouldUpdateFormalPointers,
      triAxis,
      nextRunPlan,
    });

    return {
      outputSummary: {
        htmlPath,
        top5: manifest.top5CandidateIds,
        integrityOk: manifest.integrity.ok,
        formalComplete: shouldUpdateFormalPointers,
        predictedStatus,
      },
      artifacts: [{ kind: "report_html", path: htmlPath }],
    };
  },
};

export function createCompetitorMonitorWorkflow(): WorkflowDefinition {
  return {
    workflowId: COMPETITOR_MONITOR_DAILY,
    buildSteps: buildCompetitorMonitorSteps,
    handlers,
  };
}

export async function prepareFixtureRun(
  store: WorkflowStore,
  runId: string,
  fixtureId: string,
): Promise<void> {
  await store.writeJsonArtifact(runId, "evidence/fixture-id.json", { fixtureId });
}
