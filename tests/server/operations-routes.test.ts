import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import express from "express";
import { createServer } from "node:http";
import {
  createJsonWorkflowStore,
  registerWorkflow,
  setDefaultStore,
  ensureDefaultCapabilities,
} from "../../src/operations/index.ts";
import { createCompetitorMonitorWorkflow } from "../../src/features/competitor-monitor/workflow.ts";
import { registerOperationsRoutes } from "../../src/server/operations-routes.ts";
import { OPERATION_WORKFLOW_SCHEMA_VERSION } from "../../src/operations/types.ts";

ensureDefaultCapabilities();
registerWorkflow(createCompetitorMonitorWorkflow());

async function withServer(
  fn: (base: string) => Promise<void>,
): Promise<void> {
  const root = mkdtempSync(path.join(tmpdir(), "cm-api-"));
  const store = createJsonWorkflowStore(root);
  setDefaultStore(store);
  await store.ensureLayout();

  const now = new Date().toISOString();
  await store.createRun({
    schemaVersion: OPERATION_WORKFLOW_SCHEMA_VERSION,
    runId: "run-test-1",
    workflowId: "competitor-monitor-daily",
    shopId: "shop-1",
    reportDate: "2026-07-22",
    trigger: "manual",
    mode: "observe",
    status: "partial",
    force: false,
    createdAt: now,
    updatedAt: now,
    policyVersion: "1",
    configVersion: "1",
    warnings: [],
    dataSources: {},
    formalReportSelected: false,
  });
  await store.setPointers({
    formalByDate: { "2026-07-21": "old-complete" },
    latestRunId: "run-test-1",
    latestCompleteRunId: "old-complete",
  });

  const app = express();
  app.use(express.json());
  registerOperationsRoutes(app);
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  if (!addr || typeof addr === "string") throw new Error("no port");
  const base = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(base);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((e) => (e ? reject(e) : resolve())),
    );
  }
}

test("8.5 operations API list/pointers/feedback", async () => {
  await withServer(async (base) => {
    const runsRes = await fetch(`${base}/api/operations/runs?reportDate=2026-07-22`);
    assert.equal(runsRes.status, 200);
    const runsBody = (await runsRes.json()) as { runs: Array<{ runId: string }> };
    assert.ok(runsBody.runs.some((r) => r.runId === "run-test-1"));

    const ptr = await fetch(`${base}/api/operations/pointers`);
    const pointers = (await ptr.json()) as {
      latestRunId?: string;
      latestCompleteRunId?: string;
    };
    assert.equal(pointers.latestRunId, "run-test-1");
    assert.equal(pointers.latestCompleteRunId, "old-complete");

    const detail = await fetch(`${base}/api/operations/runs/run-test-1`);
    assert.equal(detail.status, 200);

    const fb = await fetch(`${base}/api/operations/candidates/cand-x/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "follow",
        browserSessionId: "browser-1",
        note: "web feedback",
        runId: "run-test-1",
      }),
    });
    assert.equal(fb.status, 200);
    const fbBody = (await fb.json()) as { event: { action: string } };
    assert.equal(fbBody.event.action, "follow");

    const audit = await fetch(
      `${base}/api/operations/audit?type=human_review_feedback&candidateId=cand-x`,
    );
    const auditBody = (await audit.json()) as { events: unknown[] };
    assert.ok(auditBody.events.length >= 1);

    const bad = await fetch(`${base}/api/operations/candidates/cand-x/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "follow" }),
    });
    assert.equal(bad.status, 400);
  });
});
