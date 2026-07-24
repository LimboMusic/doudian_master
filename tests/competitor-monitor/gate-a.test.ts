import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  checkObservePolicy,
  createJsonWorkflowStore,
  ensureDefaultCapabilities,
  registerWorkflow,
  runOperationWorkflow,
  setDefaultStore,
} from "../../src/operations/index.ts";
import { createCompetitorMonitorWorkflow } from "../../src/features/competitor-monitor/workflow.ts";
import { normalizeShareUrl } from "../../src/features/competitor-monitor/domain/index.ts";
import {
  evaluateTrend,
  decideCandidateStatus,
  evaluateHardGates,
  shortLinkAppearedResetsExhausted,
  canReactivateExhausted,
} from "../../src/features/competitor-monitor/rules/index.ts";
import { validateAgentOutput, runBoundedAgentTask } from "../../src/features/competitor-monitor/agent/index.ts";
import {
  acknowledgeAlert,
  exportAlertsCsv,
  queryAlerts,
  upsertAlert,
  writeIsolatedEvidence,
  cleanupIsolatedEvidence,
} from "../../src/features/competitor-monitor/maintenance.ts";
import {
  cancelRefreshShareLink,
  requestRefreshShareLink,
} from "../../src/features/competitor-monitor/refresh-share-link.ts";
import type { ProductSnapshot } from "../../src/features/competitor-monitor/domain/index.ts";

ensureDefaultCapabilities();
registerWorkflow(createCompetitorMonitorWorkflow());

function tmpStore() {
  const root = mkdtempSync(path.join(tmpdir(), "cm-store-"));
  const store = createJsonWorkflowStore(root);
  setDefaultStore(store);
  return store;
}

test("normalizeShareUrl accepts v.douyin.com code only", () => {
  const ok = normalizeShareUrl("https://v.douyin.com/Abc123/");
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.shareCode, "Abc123");
  assert.equal(normalizeShareUrl("https://v.douyin.com/Abc123/?x=1").ok, false);
  assert.equal(normalizeShareUrl("https://www.douyin.com/video/1").ok, false);
});

test("observe policy denies write capabilities", () => {
  const d = checkObservePolicy(["edit-draft-goods"], {
    runId: "r1",
    stepId: "s1",
    mode: "observe",
  });
  assert.equal(d.allowed, false);
  const future = checkObservePolicy(["create-promotion-campaign" as never], {
    runId: "r1",
    stepId: "s1",
    mode: "observe",
  });
  assert.equal(future.allowed, false);
});

test("exhausted reactivation rules", () => {
  assert.equal(shortLinkAppearedResetsExhausted(), false);
  assert.equal(canReactivateExhausted("exhausted", null), false);
  assert.equal(
    canReactivateExhausted("exhausted", {
      kind: "human_repair",
      fingerprint: "fix-1",
      auditEventId: "a1",
    }),
    true,
  );
});

test("insufficient history trend", () => {
  const snaps: ProductSnapshot[] = [
    {
      schemaVersion: 1,
      snapshotId: "1",
      productId: "p",
      reportDate: "2026-07-16",
      capturedAt: "2026-07-16T02:00:00.000Z",
      role: "formal",
      source: "fixture",
      title: "t",
      salesRange: { lower: 100, upper: 200 },
      shareUrlSchemaVersion: 1,
      schemaWindowKey: "w",
    },
  ];
  const t = evaluateTrend(snaps);
  assert.equal(t.reasonCode, "insufficient_history");
});

test("WorkflowStore atomic create + lock expiry reuse", async () => {
  const store = tmpStore();
  await store.ensureLayout();
  await store.createRun({
    schemaVersion: 1,
    runId: "run-a",
    workflowId: "competitor-monitor-daily",
    shopId: "shop",
    reportDate: "2026-07-17",
    trigger: "manual",
    mode: "observe",
    status: "created",
    force: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    policyVersion: "observe-v1",
    configVersion: "1",
    warnings: [],
    dataSources: {},
    formalReportSelected: false,
  });
  assert.equal(await store.acquireLock("run-a", "owner-1", 60_000), true);
  assert.equal(await store.acquireLock("run-a", "owner-2", 60_000), false);
  // Expire lock by rewriting
  const lockPath = path.join(store.paths.runsDir, "run-a", "lock.json");
  await import("node:fs/promises").then((fs) =>
    fs.writeFile(
      lockPath,
      JSON.stringify({
        owner: "owner-1",
        acquiredAt: new Date(0).toISOString(),
        expiresAt: new Date(0).toISOString(),
      }),
    ),
  );
  assert.equal(await store.acquireLock("run-a", "owner-2", 60_000), true);
});

test("fixture normal run produces report", async () => {
  const store = tmpStore();
  process.env.COMPETITOR_MONITOR_IGNORE_CUTOFF = "1";
  const result = await runOperationWorkflow(
    {
      workflowId: "competitor-monitor-daily",
      trigger: "manual",
      mode: "observe",
      fixtureId: "normal",
      shopId: "test-shop",
      date: "2026-07-17",
      force: true,
    },
    store,
  );
  assert.ok(["completed", "partial"].includes(result.status), result.status);
  assert.ok(result.reportPath);
  const steps = await store.listSteps(result.runId);
  assert.ok(steps.every((s) => ["succeeded", "skipped"].includes(s.status) || s.status === "failed"));
  assert.ok(steps.find((s) => s.id === "render_report")?.status === "succeeded");
});

test("idempotent same-day start reuses run", async () => {
  const store = tmpStore();
  process.env.COMPETITOR_MONITOR_IGNORE_CUTOFF = "1";
  const a = await runOperationWorkflow(
    {
      workflowId: "competitor-monitor-daily",
      trigger: "manual",
      mode: "observe",
      fixtureId: "normal",
      shopId: "idem-shop",
      date: "2026-07-18",
    },
    store,
  );
  const b = await runOperationWorkflow(
    {
      workflowId: "competitor-monitor-daily",
      trigger: "manual",
      mode: "observe",
      fixtureId: "normal",
      shopId: "idem-shop",
      date: "2026-07-18",
    },
    store,
  );
  assert.equal(a.runId, b.runId);
  assert.equal(b.reusedExisting, true);
});

test("resume after partial steps", async () => {
  const store = tmpStore();
  process.env.COMPETITOR_MONITOR_IGNORE_CUTOFF = "1";
  const first = await runOperationWorkflow(
    {
      workflowId: "competitor-monitor-daily",
      trigger: "manual",
      mode: "observe",
      fixtureId: "agent-fail",
      shopId: "resume-shop",
      date: "2026-07-19",
      force: true,
    },
    store,
  );
  const second = await runOperationWorkflow(
    {
      workflowId: "competitor-monitor-daily",
      trigger: "resume",
      mode: "observe",
      runId: first.runId,
    },
    store,
  );
  assert.equal(second.runId, first.runId);
  assert.ok(second.reportPath || first.reportPath);
});

test("agent invalid output degrades to unknown", async () => {
  const record = await runBoundedAgentTask({
    kind: "recommendation_narrative",
    payload: { x: 1 },
    allowedEvidenceIds: new Set(["ev-1"]),
    timeoutMs: 1000,
    executor: async () => ({ evidenceIds: ["bad"], enums: { stance: "recommend" } }),
  });
  assert.equal(record.status, "unknown");
});

test("agent validator rejects illegal evidence", () => {
  const v = validateAgentOutput(
    "search_terms",
    { evidenceIds: ["nope"], enums: { tone: "neutral" } },
    new Set(["ok"]),
  );
  assert.equal(v.ok, false);
});

test("refresh_share_link idempotency", async () => {
  const store = tmpStore();
  await store.createRun({
    schemaVersion: 1,
    runId: "parent-1",
    workflowId: "competitor-monitor-daily",
    shopId: "s",
    reportDate: "2026-07-17",
    trigger: "manual",
    mode: "observe",
    status: "completed",
    force: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    policyVersion: "observe-v1",
    configVersion: "1",
    warnings: [],
    dataSources: {},
    formalReportSelected: true,
  });
  const a = await requestRefreshShareLink({
    store,
    parentRunId: "parent-1",
    candidateId: "cand-1",
    execute: async () => ({ shareUrl: "https://v.douyin.com/NewCode1/" }),
  });
  const b = await requestRefreshShareLink({
    store,
    parentRunId: "parent-1",
    candidateId: "cand-1",
  });
  assert.equal(a.stepId, b.stepId);
  assert.equal(b.reused, true);
  assert.equal(a.status, "succeeded");
});

test("cancel refresh collaborative", async () => {
  const store = tmpStore();
  await store.createRun({
    schemaVersion: 1,
    runId: "parent-2",
    workflowId: "competitor-monitor-daily",
    shopId: "s",
    reportDate: "2026-07-17",
    trigger: "manual",
    mode: "observe",
    status: "completed",
    force: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    policyVersion: "observe-v1",
    configVersion: "1",
    warnings: [],
    dataSources: {},
    formalReportSelected: true,
  });
  await store.saveStep("parent-2", {
    id: "step-r",
    dependsOn: [],
    idempotencyKey: "k",
    capabilities: ["douyin-app.read"],
    timeoutMs: 1000,
    maxAttempts: 1,
    safeAfterCutoff: true,
    status: "running",
    attempt: 1,
    artifacts: [],
    operation: "refresh_share_link",
  });
  const r = await cancelRefreshShareLink({ store, parentRunId: "parent-2", stepId: "step-r" });
  assert.equal(r.status, "cancelled");
});

test("alert ack idempotent + csv export", async () => {
  const store = tmpStore();
  await upsertAlert(store, {
    alertId: "a1",
    type: "maintenance_degraded",
    reportDate: "2026-07-17",
    occurredAt: "2026-07-17T10:00:00.000Z",
    message: "degraded",
    acknowledgements: [],
    archived: true,
  });
  const first = await acknowledgeAlert(store, {
    alertId: "a1",
    browserSessionId: "sess-1",
    note: "seen",
  });
  const second = await acknowledgeAlert(store, {
    alertId: "a1",
    browserSessionId: "sess-1",
    note: "seen again",
  });
  assert.equal(first.duplicateEvent, false);
  assert.equal(second.duplicateEvent, true);
  const alerts = [
    {
      alertId: "a1",
      type: "maintenance_degraded" as const,
      reportDate: "2026-07-17",
      occurredAt: "2026-07-17T10:00:00.000Z",
      message: "degraded",
      acknowledgements: second.alert.acknowledgements,
      archived: true,
    },
  ];
  const page = queryAlerts(alerts, { archived: true, limit: 50 });
  assert.equal(page.total, 1);
  const csv = exportAlertsCsv(alerts, { from: "2026-07-01", to: "2026-07-31", archived: true });
  assert.equal(csv.ok, true);
  if (csv.ok) {
    assert.match(csv.filename, /^competitor-alerts_20260701_20260731_/);
    assert.ok(csv.csv.startsWith("\uFEFF"));
  }
});

test("isolated evidence hash cleanup", async () => {
  const store = tmpStore();
  await writeIsolatedEvidence(store, {
    evidenceId: "iso-1",
    stepId: "s",
    runId: "r",
    capturedAt: "2020-01-01T00:00:00.000Z",
    type: "clipboard_fragment",
    raw: "secret-fragment",
    reason: "cancel",
  });
  const r = await cleanupIsolatedEvidence(store, new Date("2026-07-17T00:00:00.000Z"));
  assert.ok(r.cleaned >= 1);
});

test("cancel refresh forced after grace", async () => {
  const store = tmpStore();
  await store.createRun({
    schemaVersion: 1,
    runId: "parent-3",
    workflowId: "competitor-monitor-daily",
    shopId: "s",
    reportDate: "2026-07-17",
    trigger: "manual",
    mode: "observe",
    status: "completed",
    force: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    policyVersion: "observe-v1",
    configVersion: "1",
    warnings: [],
    dataSources: {},
    formalReportSelected: true,
  });
  await store.saveStep("parent-3", {
    id: "step-rf",
    dependsOn: [],
    idempotencyKey: "k2",
    capabilities: ["douyin-app.read"],
    timeoutMs: 1000,
    maxAttempts: 1,
    safeAfterCutoff: true,
    status: "running",
    attempt: 1,
    artifacts: [],
    operation: "refresh_share_link",
  });
  const r = await cancelRefreshShareLink({
    store,
    parentRunId: "parent-3",
    stepId: "step-rf",
    cooperate: async () => "forced",
  });
  assert.equal(r.status, "cancelled_forced");
});

test("export limit exceeded", async () => {
  const many = Array.from({ length: 10_001 }, (_, i) => ({
    alertId: `a-${i}`,
    type: "maintenance_degraded" as const,
    reportDate: "2026-07-17",
    occurredAt: `2026-07-17T10:00:00.${String(i).padStart(3, "0")}Z`,
    message: "x",
    acknowledgements: [],
    archived: true,
  }));
  const csv = exportAlertsCsv(many, { archived: true });
  assert.equal(csv.ok, false);
  if (!csv.ok) {
    assert.equal(csv.code, "export_result_limit_exceeded");
    assert.equal(csv.total, 10_001);
  }
});
