import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  applyFeedbackWithoutBypassingGates,
  orderCandidatesForDeepDive,
  resolveFeedbackEffects,
  FOLLOW_VALID_DAYS,
  MAX_FOLLOW_DEEP_SLOTS,
} from "../../src/features/competitor-monitor/rules/feedback-priority.ts";
import {
  submitCandidateFeedback,
  listHumanReviewEvents,
} from "../../src/features/competitor-monitor/feedback.ts";
import {
  decideCandidateStatus,
  evaluateHardGates,
  evaluateTrend,
  rankTop5,
} from "../../src/features/competitor-monitor/rules/index.ts";
import { isFormalIntervalOk } from "../../src/operations/runtime/time.ts";
import {
  scanSensitive,
  validateReportIntegrity,
  type ReportModel,
} from "../../src/features/competitor-monitor/report/index.ts";
import { createJsonWorkflowStore } from "../../src/operations/index.ts";
import { OPERATION_WORKFLOW_SCHEMA_VERSION } from "../../src/operations/types.ts";
import {
  DOMAIN_SCHEMA_VERSION,
  type Candidate,
  type HumanReviewEvent,
} from "../../src/features/competitor-monitor/domain/index.ts";
import {
  validateAgentOutput,
  runBoundedAgentTask,
} from "../../src/features/competitor-monitor/agent/index.ts";
import type { OperationRun } from "../../src/operations/types.ts";

function ev(
  partial: Partial<HumanReviewEvent> &
    Pick<HumanReviewEvent, "candidateId" | "action" | "occurredAt">,
): HumanReviewEvent {
  return {
    schemaVersion: DOMAIN_SCHEMA_VERSION,
    eventId: partial.eventId ?? `ev-${partial.candidateId}`,
    ...partial,
  };
}

test("8.2 feedback: follow slots capped at 2/5 and exclude blocks deep dive", () => {
  const reportDate = "2026-07-22";
  const events = [
    ev({ candidateId: "a", action: "follow", occurredAt: "2026-07-20T02:00:00.000Z" }),
    ev({ candidateId: "b", action: "follow", occurredAt: "2026-07-21T02:00:00.000Z" }),
    ev({ candidateId: "c", action: "follow", occurredAt: "2026-07-21T03:00:00.000Z" }),
    ev({ candidateId: "d", action: "exclude", occurredAt: "2026-07-10T02:00:00.000Z" }),
    ev({
      candidateId: "e",
      action: "insufficient_evidence",
      occurredAt: "2026-07-21T02:00:00.000Z",
    }),
  ];
  const effects = resolveFeedbackEffects({ events, reportDate });
  assert.equal(effects.get("a")?.countsAsFollowSlot, true);
  assert.ok((effects.get("a")?.sortBoost ?? 0) > 0);
  assert.equal(effects.get("d")?.blockDeepDive, true);

  const candidates = ["a", "b", "c", "d", "e", "f"].map((id) => ({ candidateId: id }));
  const { ordered, followUsed, blocked } = orderCandidatesForDeepDive(
    candidates,
    effects,
    5,
    MAX_FOLLOW_DEEP_SLOTS,
  );
  assert.equal(followUsed, 2);
  assert.ok(blocked.includes("d"));
  assert.equal(ordered.length, 5);
  assert.ok(!ordered.some((c) => c.candidateId === "d"));
  assert.ok(FOLLOW_VALID_DAYS >= 7);
});

test("8.2 feedback cannot bypass hard gates or promote insufficient", () => {
  const hardFail: Candidate = {
    schemaVersion: DOMAIN_SCHEMA_VERSION,
    candidateId: "x",
    productId: "p",
    title: "t",
    status: "watching",
    cycleId: "c",
    hardGateFailures: ["brand_or_ip_risk"],
    reasonCodes: [],
  };
  const gated = applyFeedbackWithoutBypassingGates(hardFail, {
    candidateId: "x",
    action: "follow",
    sortBoost: 100,
    blockDeepDive: false,
    preferRecollect: false,
    countsAsFollowSlot: true,
    reasonCodes: ["follow_active"],
  });
  assert.equal(gated.status, "watching");
  assert.ok(gated.reasonCodes.includes("feedback_cannot_bypass_hard_gates"));

  const actionable: Candidate = {
    ...hardFail,
    hardGateFailures: [],
    status: "actionable_recommendation",
  };
  const demoted = applyFeedbackWithoutBypassingGates(actionable, {
    candidateId: "x",
    action: "insufficient_evidence",
    sortBoost: 80,
    blockDeepDive: false,
    preferRecollect: true,
    countsAsFollowSlot: false,
    reasonCodes: ["insufficient_recollect"],
  });
  assert.equal(demoted.status, "watching");
});

test("8.1 feedback audit append-only via store", async () => {
  const root = mkdtempSync(path.join(tmpdir(), "cm-fb-"));
  const store = createJsonWorkflowStore(root);
  await store.ensureLayout();
  const { event } = await submitCandidateFeedback(store, {
    candidateId: "cand-1",
    action: "follow",
    browserSessionId: "sess-1",
    note: "priority bump",
  });
  assert.equal(event.action, "follow");
  const listed = await listHumanReviewEvents(store, { candidateId: "cand-1" });
  assert.equal(listed.length, 1);
  assert.equal(listed[0]!.note, "priority bump");
});

test("8.2 hard gates and trend insufficient_history", () => {
  const hard = evaluateHardGates({
    brandOrIpRisk: true,
    highQualificationRisk: false,
    hasTrustedSameProductGroup: true,
    hasGradeASource: true,
    costComplete: true,
    priceReplicable: true,
    shareUrlValid: true,
    insufficientHistory: false,
  });
  assert.ok(hard.failures.length > 0);
  const decision = decideCandidateStatus({
    hardGates: hard,
    signals: [],
    insufficientHistory: false,
    brandOrIpRisk: true,
  });
  assert.notEqual(decision.status, "actionable_recommendation");

  const trend = evaluateTrend([]);
  assert.equal(trend.reasonCode, "insufficient_history");
});

test("8.2 formal interval 18-30h / adjacent local day", () => {
  assert.equal(
    isFormalIntervalOk(
      "2026-07-20T02:00:00.000Z",
      "2026-07-21T00:00:00.000Z",
      "2026-07-20",
      "2026-07-21",
    ),
    true,
  );
  assert.equal(
    isFormalIntervalOk(
      "2026-07-20T02:00:00.000Z",
      "2026-07-21T20:00:00.000Z",
      "2026-07-20",
      "2026-07-21",
    ),
    false,
  );
});

test("8.2 rankTop5 only actionable and lexicographic", () => {
  const mk = (
    id: string,
    status: Candidate["status"],
    trust: number,
  ): Parameters<typeof rankTop5>[0][0] => ({
    candidate: {
      schemaVersion: DOMAIN_SCHEMA_VERSION,
      candidateId: id,
      productId: id,
      title: id,
      status,
      cycleId: id,
      hardGateFailures: [],
      reasonCodes: [],
    },
    evidenceTrust: trust,
    growth: 1,
    crossShop: 1,
    priceReplicableScore: 1,
    profit: 1,
  });
  const top = rankTop5(
    [
      mk("z", "actionable_recommendation", 1),
      mk("a", "actionable_recommendation", 3),
      mk("w", "watching", 9),
    ],
    5,
  );
  assert.equal(top.length, 2);
  assert.equal(top[0]!.candidate.candidateId, "a");
});

test("8.3 agent invalid evidence + unavailable still yields unknown", async () => {
  const bad = validateAgentOutput(
    "recommendation_narrative",
    { evidenceIds: ["missing"], enums: {}, text: "x" },
    new Set(["ev-1"]),
  );
  assert.equal(bad.ok, false);

  const record = await runBoundedAgentTask({
    kind: "recommendation_narrative",
    payload: { candidateId: "c1" },
    allowedEvidenceIds: new Set(["ev-c1"]),
    timeoutMs: 50,
    executor: async () => {
      throw new Error("agent_down");
    },
  });
  assert.notEqual(record.status, "ok");
});

test("8.3 agent timeout path", async () => {
  const record = await runBoundedAgentTask({
    kind: "recommendation_narrative",
    payload: {},
    allowedEvidenceIds: new Set(["ev-1"]),
    timeoutMs: 30,
    executor: async ({ signal }) => {
      await new Promise((r) => setTimeout(r, 200));
      if (signal.aborted) throw new Error("aborted");
      return { evidenceIds: ["ev-1"], enums: {}, text: "late" };
    },
  });
  assert.notEqual(record.status, "ok");
});

test("8.4 scanSensitive and validateReportIntegrity", () => {
  const hits = scanSensitive("cookie: session=abc; Authorization: Bearer tok");
  assert.ok(hits.length > 0);

  const run: OperationRun = {
    schemaVersion: OPERATION_WORKFLOW_SCHEMA_VERSION,
    runId: "r1",
    workflowId: "competitor-monitor-daily",
    shopId: "shop",
    reportDate: "2026-07-22",
    status: "completed",
    mode: "observe",
    trigger: "manual",
    force: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    warnings: [],
    policyVersion: "1",
    configVersion: "1",
    dataSources: {},
    formalReportSelected: false,
  };
  const model: ReportModel = {
    run,
    top5: [],
    candidates: [],
    groups: [],
    annotations: {},
  };
  const integrity = validateReportIntegrity(model);
  assert.equal(integrity.ok, true);
});

test("variantsForCandidate never falls back to other candidates' peers", async () => {
  const { variantsForCandidate, aggregateSameProductGroup } = await import(
    "../../src/features/competitor-monitor/rules/aggregate.ts"
  );
  const variants = [
    {
      schemaVersion: 1 as const,
      variantId: "var-cand-jelly-1",
      productId: "p1",
      shopId: "shop-a",
      match: "strict_same" as const,
      title: "Jellycat A",
      evidenceIds: [],
    },
    {
      schemaVersion: 1 as const,
      variantId: "var-cand-jelly-2",
      productId: "p2",
      shopId: "shop-b",
      match: "strict_same" as const,
      title: "Jellycat B",
      evidenceIds: [],
    },
  ];
  const empty = variantsForCandidate(variants, "cand-leopard");
  assert.equal(empty.length, 0);
  const group = aggregateSameProductGroup("cand-leopard", empty);
  assert.equal(group.strictShopCount, 0);
  assert.equal(group.members.length, 0);
  const jelly = variantsForCandidate(variants, "cand-jelly");
  assert.equal(jelly.length, 2);
  assert.equal(aggregateSameProductGroup("cand-jelly", jelly).strictShopCount, 2);
});
