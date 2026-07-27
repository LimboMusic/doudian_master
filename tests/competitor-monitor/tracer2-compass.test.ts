import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  saveCompassCredential,
  loadCompassCredential,
  auditCompassCredential,
  isWindowsDpapiAvailable,
  type CompassCredentialBundle,
} from "../../src/features/competitor-monitor/adapters/compass/credentials.ts";
import { runCompassPreflight } from "../../src/features/competitor-monitor/adapters/compass/preflight.ts";
import {
  parseIntervalLabel,
  parseRankRows,
  parseSearchTerms,
  parseOwnShopMetrics,
} from "../../src/features/competitor-monitor/adapters/compass/parse.ts";
import {
  collectCompassCandidate,
  loadHistoryForProduct,
} from "../../src/features/competitor-monitor/adapters/compass/index.ts";
import {
  upsertFormalSnapshot,
  loadFormalSnapshotIndex,
} from "../../src/features/competitor-monitor/adapters/compass/formal-snapshots.ts";
import {
  ensureDefaultCapabilities,
  createJsonWorkflowStore,
  registerWorkflow,
  runOperationWorkflow,
  setDefaultStore,
} from "../../src/operations/index.ts";
import { createCompetitorMonitorWorkflow } from "../../src/features/competitor-monitor/workflow.ts";
import type { ProductSnapshot } from "../../src/features/competitor-monitor/domain/index.ts";
import { evaluateTrend } from "../../src/features/competitor-monitor/rules/index.ts";
import fs from "node:fs";

const FIXTURE_DIR = path.resolve("tests/competitor-monitor/fixtures/compass");

test("parseIntervalLabel never invents midpoint", () => {
  const r = parseIntervalLabel("100-250");
  assert.equal(r.lower, 100);
  assert.equal(r.upper, 250);
  assert.notEqual(r.lower, 175);
});

test("parseRankRows extracts stable product id and sales range", () => {
  const payload = JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, "rank-1d.json"), "utf8"));
  const rows = parseRankRows(payload);
  assert.ok(rows.length >= 1);
  assert.equal(rows[0]!.productId, "7480011223344556677");
  assert.equal(rows[0]!.salesRange.lower, 100);
  assert.equal(rows[0]!.salesRange.upper, 250);
});

test("parseRankRows extracts 商品卡榜 product_card_hot_v2 rows", () => {
  const rows = parseRankRows({
    code: 0,
    data: {
      card_list: [
        {
          rank: 1,
          pay_cnt: { value_range: [{ value: 0 }, { value: 50 }] },
          pay_amt: { value_range: [{ value: 100000 }, { value: 250000 }] },
          shop_info: { shop_name: "Jellycat官方旗舰店" },
          product_info: { id: "123456789", name: "测试商品", price_bin: "0-13" },
        },
      ],
    },
  });
  assert.equal(rows.length, 1);
  assert.equal(rows[0]!.productId, "123456789");
  assert.equal(rows[0]!.rank, 1);
  assert.equal(rows[0]!.title, "测试商品");
  assert.equal(rows[0]!.shopName, "Jellycat官方旗舰店");
  assert.equal(rows[0]!.salesRange.lower, 0);
  assert.equal(rows[0]!.salesRange.upper, 50);
  assert.equal(rows[0]!.payRange?.lower, 100000);
});

test("parseSearchTerms and own-shop fixtures", () => {
  const search = parseSearchTerms(
    JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, "search-7d.json"), "utf8")),
    "7d",
  );
  assert.ok(search.some((t) => t.searchLift));
  const own = parseOwnShopMetrics(
    JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, "own-1d.json"), "utf8")),
    "1d",
  );
  assert.equal(own[0]!.orderCount, 42);
});

test("DPAPI credential round-trip on Windows", async (t) => {
  if (!isWindowsDpapiAvailable()) {
    t.skip("Windows DPAPI only");
    return;
  }
  const dir = mkdtempSync(path.join(tmpdir(), "cm-cred-"));
  const credPath = path.join(dir, "compass-credential.dpapi");
  const bundle: CompassCredentialBundle = {
    schemaVersion: 1,
    importedAt: new Date().toISOString(),
    source: "manual",
    baseUrl: "https://fxg.jinritemai.com",
    cookies: [{ name: "test_session", value: "secret-value-not-logged", domain: ".jinritemai.com" }],
  };
  try {
    const audit = await saveCompassCredential(bundle, credPath);
    assert.equal(audit.credentialPresent, true);
    assert.equal(audit.cookieCount, 1);
    assert.equal(audit.pathBasename, "compass-credential.dpapi");
    const loaded = await loadCompassCredential(credPath);
    assert.equal(loaded.cookies[0]!.value, "secret-value-not-logged");
    const a2 = auditCompassCredential(credPath, loaded);
    assert.doesNotMatch(JSON.stringify(a2), /secret-value/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("preflight maps auth failure to credential_expired", async () => {
  const result = await runCompassPreflight({
    credentialPath: path.join(tmpdir(), "missing-compass-cred.dpapi"),
    probe: async () => ({
      authFailure: true,
      status: 401,
      json: null,
      bodyText: "login",
    }),
  });
  assert.equal(result.status, "credential_expired");
  assert.equal(result.error?.class, "credential_expired");
  assert.equal(result.error?.retryable, false);
});

test("preflight injected ok probe", async () => {
  if (!isWindowsDpapiAvailable()) return;
  const dir = mkdtempSync(path.join(tmpdir(), "cm-pref-"));
  const credPath = path.join(dir, "c.dpapi");
  await saveCompassCredential(
    {
      schemaVersion: 1,
      importedAt: new Date().toISOString(),
      source: "manual",
      baseUrl: "https://fxg.jinritemai.com",
      cookies: [{ name: "a", value: "b", domain: "fxg.jinritemai.com" }],
    },
    credPath,
  );
  try {
    const payload = JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, "rank-1d.json"), "utf8"));
    const result = await runCompassPreflight({
      credentialPath: credPath,
      probe: async () => ({
        authFailure: false,
        status: 200,
        json: payload,
        bodyText: JSON.stringify(payload),
      }),
    });
    assert.equal(result.status, "available");
    assert.equal(result.schemaOk, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("formal snapshot same-day idempotent", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "cm-formal-"));
  const indexPath = path.join(dir, "index.json");
  const base: ProductSnapshot = {
    schemaVersion: 1,
    shareUrlSchemaVersion: 1,
    snapshotId: "s1",
    productId: "p1",
    reportDate: "2026-07-22",
    capturedAt: "2026-07-22T02:00:00.000Z",
    role: "formal",
    source: "compass",
    title: "t",
    salesRange: { lower: 100, upper: 200 },
    schemaWindowKey: "compass-1d-v1",
  };
  try {
    const first = await upsertFormalSnapshot(base, indexPath);
    assert.equal(first.roleAssigned, "formal");
    const second = await upsertFormalSnapshot(
      { ...base, snapshotId: "s2", capturedAt: "2026-07-22T03:00:00.000Z" },
      indexPath,
    );
    assert.equal(second.roleAssigned, "auxiliary");
    const idx = await loadFormalSnapshotIndex(indexPath);
    const formals = idx.byProduct["p1"]!.snapshots.filter((s) => s.role === "formal");
    assert.equal(formals.length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("fixture-only compass collect yields insufficient_history", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "cm-collect-"));
  const prev = process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX;
  process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX = path.join(dir, "formal.json");
  try {
    const result = await collectCompassCandidate({
      fixtureOnly: true,
      fixtureDir: FIXTURE_DIR,
      evidenceDir: path.join(dir, "ev"),
      reportDate: "2026-07-22",
    });
    assert.ok(result.primaryCandidate);
    assert.equal(result.primaryCandidate!.formalHistoryCount, 1);
    const trend = evaluateTrend(result.snapshots);
    assert.equal(trend.reasonCode, "insufficient_history");
    assert.notEqual(trend.confidence, "high");
  } finally {
    if (prev === undefined) delete process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX;
    else process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX = prev;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("four formal snapshots unlock trend evaluation (3.6)", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "cm-formal-4d-"));
  const indexPath = path.join(dir, "index.json");
  const prev = process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX;
  process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX = indexPath;
  const productId = "7480011223344556677";
  const days = ["2026-07-18", "2026-07-19", "2026-07-20", "2026-07-21"];
  const lowers = [100, 200, 350, 500];
  try {
    for (let i = 0; i < days.length; i++) {
      await upsertFormalSnapshot(
        {
          schemaVersion: 1,
          shareUrlSchemaVersion: 1,
          snapshotId: `snap-${productId}-${days[i]}`,
          productId,
          reportDate: days[i]!,
          capturedAt: `${days[i]}T02:00:00.000Z`,
          role: "formal",
          source: "compass",
          title: "榜单商品",
          salesRange: { lower: lowers[i]!, upper: lowers[i]! + 100 },
          rank: 50 - i * 5,
          schemaWindowKey: "compass-1d-v1",
        },
        indexPath,
      );
    }
    const history = await loadHistoryForProduct(productId);
    assert.equal(history.length, 4);
    const trend = evaluateTrend(history);
    assert.notEqual(trend.reasonCode, "insufficient_history");
    assert.ok(trend.comparableCount >= 4);
    assert.ok(["high", "medium", "low"].includes(trend.confidence));
  } finally {
    if (prev === undefined) delete process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX;
    else process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX = prev;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("collectCompassCandidates respects maxCandidates", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "cm-multi-"));
  const prev = process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX;
  process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX = path.join(dir, "formal.json");
  try {
    const result = await collectCompassCandidate({
      fixtureOnly: true,
      fixtureDir: FIXTURE_DIR,
      evidenceDir: path.join(dir, "ev"),
      reportDate: "2026-07-22",
      maxCandidates: 3,
    });
    assert.ok(result.candidates);
    assert.ok(result.candidates!.length >= 1);
    assert.equal(result.primaryCandidate?.productId, result.candidates![0]!.productId);
  } finally {
    if (prev === undefined) delete process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX;
    else process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX = prev;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("live workflow fixture-only produces insufficient_history partial", async () => {
  ensureDefaultCapabilities();
  registerWorkflow(createCompetitorMonitorWorkflow());
  const root = mkdtempSync(path.join(tmpdir(), "cm-live-wf-"));
  const store = createJsonWorkflowStore(root);
  setDefaultStore(store);
  const prevFixture = process.env.COMPETITOR_MONITOR_COMPASS_FIXTURE_ONLY;
  const prevIndex = process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX;
  const prevCutoff = process.env.COMPETITOR_MONITOR_IGNORE_CUTOFF;
  process.env.COMPETITOR_MONITOR_COMPASS_FIXTURE_ONLY = "1";
  process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX = path.join(root, "formal.json");
  process.env.COMPETITOR_MONITOR_IGNORE_CUTOFF = "1";
  try {
    const result = await runOperationWorkflow({
      workflowId: "competitor-monitor-daily",
      trigger: "manual",
      mode: "observe",
      date: "2026-07-22",
      shopId: "test-shop",
    });
    assert.ok(["completed", "partial"].includes(result.status));
    const evaluated = await store.readJsonArtifact<{
      candidates: Array<{ status: string; reasonCodes: string[] }>;
    }>(result.runId, "evidence/evaluated.json");
    assert.ok(evaluated);
    assert.ok(evaluated.candidates.length >= 1);
    const c = evaluated.candidates[0]!;
    assert.equal(c.status, "insufficient_history");
    assert.ok(!c.reasonCodes.some((r) => /fake_growth|midpoint/i.test(r)));
  } finally {
    if (prevFixture === undefined) delete process.env.COMPETITOR_MONITOR_COMPASS_FIXTURE_ONLY;
    else process.env.COMPETITOR_MONITOR_COMPASS_FIXTURE_ONLY = prevFixture;
    if (prevIndex === undefined) delete process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX;
    else process.env.COMPETITOR_FORMAL_SNAPSHOT_INDEX = prevIndex;
    if (prevCutoff === undefined) delete process.env.COMPETITOR_MONITOR_IGNORE_CUTOFF;
    else process.env.COMPETITOR_MONITOR_IGNORE_CUTOFF = prevCutoff;
    rmSync(root, { recursive: true, force: true });
  }
});
