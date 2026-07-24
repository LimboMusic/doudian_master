import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import fs from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  createJsonWorkflowStore,
  ensureDefaultCapabilities,
  registerWorkflow,
  runOperationWorkflow,
  setDefaultStore,
} from "../../src/operations/index.ts";
import { createCompetitorMonitorWorkflow } from "../../src/features/competitor-monitor/workflow.ts";

ensureDefaultCapabilities();
registerWorkflow(createCompetitorMonitorWorkflow());

function tmpStore() {
  const root = mkdtempSync(path.join(tmpdir(), "cm-pointers-"));
  const store = createJsonWorkflowStore(root);
  setDefaultStore(store);
  return store;
}

const SIMILAR_COPY = "相似货源仅作旁证，不能参与成本、利润、促销门槛与晋级判断";

test("formal latestComplete not overwritten by force Top0 observe-only run", async () => {
  const store = tmpStore();
  process.env.COMPETITOR_MONITOR_IGNORE_CUTOFF = "1";
  const reportDate = "2099-01-15";

  const normal = await runOperationWorkflow(
    {
      workflowId: "competitor-monitor-daily",
      trigger: "manual",
      mode: "observe",
      fixtureId: "normal",
      shopId: "pointers-shop",
      date: reportDate,
      force: true,
    },
    store,
  );
  assert.ok(["completed", "partial"].includes(normal.status), normal.status);
  assert.ok(normal.reportPath);

  const afterNormal = await store.getPointers();
  assert.equal(afterNormal.formalByDate[reportDate], normal.runId);
  assert.equal(afterNormal.latestCompleteRunId, normal.runId);

  const normalManifest = await store.readJsonArtifact<{ status: string }>(
    normal.runId,
    "report/report-manifest.json",
  );
  assert.ok(normalManifest);
  assert.notEqual(normalManifest.status, "preflight");
  assert.ok(["completed", "partial", "failed"].includes(normalManifest.status));

  const normalHtml = await fs.readFile(normal.reportPath!, "utf8");
  assert.ok(normalHtml.includes(SIMILAR_COPY), "normal report missing similar-source policy copy");
  assert.ok(!normalHtml.includes("状态 preflight"));

  const weak = await runOperationWorkflow(
    {
      workflowId: "competitor-monitor-daily",
      trigger: "manual",
      mode: "observe",
      fixtureId: "weak-same-product",
      shopId: "pointers-shop",
      date: reportDate,
      force: true,
    },
    store,
  );
  assert.ok(["completed", "partial"].includes(weak.status), weak.status);
  assert.notEqual(weak.runId, normal.runId);

  const afterWeak = await store.getPointers();
  assert.equal(afterWeak.latestRunId, weak.runId, "latest should move to newest run");
  assert.equal(
    afterWeak.latestCompleteRunId,
    normal.runId,
    "latestComplete must stay on formal complete",
  );
  assert.equal(afterWeak.formalByDate[reportDate], normal.runId);

  const weakRun = await store.getRun(weak.runId);
  assert.equal(weakRun?.formalReportSelected, false);

  const weakManifest = await store.readJsonArtifact<{ status: string; top5CandidateIds: string[] }>(
    weak.runId,
    "report/report-manifest.json",
  );
  assert.ok(weakManifest);
  assert.notEqual(weakManifest.status, "preflight");
  assert.equal(weakManifest.top5CandidateIds.length, 0);

  const weakHtml = await fs.readFile(weak.reportPath!, "utf8");
  assert.ok(weakHtml.includes(SIMILAR_COPY));

  const dateIndexPath = path.join(
    process.cwd(),
    "reports",
    "competitor-monitor",
    reportDate,
    "index.html",
  );
  const dateIndex = await fs.readFile(dateIndexPath, "utf8");
  assert.ok(
    dateIndex.includes(normal.runId),
    "date formal index must still point at normal run",
  );
  assert.ok(!dateIndex.includes(weak.runId) || dateIndex.includes(`./${normal.runId}/`));
});
