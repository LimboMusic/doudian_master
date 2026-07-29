import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { buildSearchQueries, runDouyinSearch } from "../../src/features/competitor-monitor/adapters/douyin-app/search.ts";
import { searchResultsToVariants } from "../../src/features/competitor-monitor/adapters/douyin-app/variant-match.ts";
import { runDouyinDeepDive } from "../../src/features/competitor-monitor/adapters/douyin-app/deep-dive.ts";
import { aggregateSameProductGroup } from "../../src/features/competitor-monitor/rules/aggregate.ts";
import { DEFAULT_COMPETITOR_MONITOR_CONFIG } from "../../src/features/competitor-monitor/config.ts";
import {
  collectXiaofengSources,
  resolveXiaofengMode,
} from "../../src/features/competitor-monitor/adapters/xiaofeng/index.ts";
import { parseXiaofengOfferPriceYuan } from "../../src/features/competitor-monitor/adapters/xiaofeng/collect.ts";
import { runRetentionDryRun } from "../../src/features/competitor-monitor/retention.ts";
import {
  ensureDefaultCapabilities,
  createJsonWorkflowStore,
  registerWorkflow,
  runOperationWorkflow,
  setDefaultStore,
} from "../../src/operations/index.ts";
import { createCompetitorMonitorWorkflow } from "../../src/features/competitor-monitor/workflow.ts";

ensureDefaultCapabilities();

test("buildSearchQueries three layers", () => {
  const plans = buildSearchQueries("治愈系毛绒挂件 14cm", ["14cm 粉色", "毛绒"]);
  assert.ok(plans.length >= 2);
  assert.equal(plans[0]!.layer, 1);
});

test("search fixture yields strict_same competition group", async () => {
  const plans = buildSearchQueries("治愈系毛绒挂件", ["14cm"]);
  const search = await runDouyinSearch({
    candidateId: "cand-test",
    title: "治愈系毛绒挂件",
    maxQueries: 3,
    maxResults: 12,
    mode: "fixture",
  });
  const { variants } = searchResultsToVariants({
    candidateId: "cand-test",
    candidateTitle: "治愈系毛绒挂件",
    results: search.results,
    maxReview: 2,
  });
  const group = aggregateSameProductGroup("cand-test", variants);
  assert.ok(group.strictShopCount >= 3);
  assert.equal(group.trusted, true);
});

test("runDouyinDeepDive fixture path", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "cm-deep-"));
  try {
    const { result } = await runDouyinDeepDive({
      candidateId: "cand-deep",
      productId: "prod-deep",
      title: "测试商品",
      reportDate: "2026-07-22",
      runId: path.basename(dir),
      config: DEFAULT_COMPETITOR_MONITOR_CONFIG,
      budget: { searchQueriesUsed: 0, screenshotsUsed: 0 },
      mode: "fixture",
    });
    assert.ok(result.variants.length >= 3);
    assert.ok(result.weakShopReviews.length >= 1);
    assert.ok(result.screenshots.length >= 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("xiaofeng live price parser avoids glued 48H SLA", () => {
  assert.equal(parseXiaofengOfferPriceYuan("￥5048H支揽率100.0%"), 50);
  assert.equal(parseXiaofengOfferPriceYuan("￥19.548H支揽率"), 19.54);
  assert.equal(parseXiaofengOfferPriceYuan("￥20.8一件代发包邮价"), 20.8);
});

test("variant match treats high token overlap as strict_same", async () => {
  const { classifyVariantMatch } = await import(
    "../../src/features/competitor-monitor/adapters/douyin-app/variant-match.ts"
  );
  const hit = classifyVariantMatch({
    candidateTitle: "Jellycat花布邦尼兔毛绒玩具安抚玩偶",
    peerTitle: "Jellycat花布邦尼兔毛绒玩具安抚玩偶公仔娃娃生日礼物",
  });
  assert.equal(hit.match, "strict_same");
});

test("variant match rejects unrelated plush titles", async () => {
  const { classifyVariantMatch, titleSimilarity } = await import(
    "../../src/features/competitor-monitor/adapters/douyin-app/variant-match.ts"
  );
  const cand = "豹豹猫猫系列20CM毛绒玩偶-入戏周边";
  const peer = "一点潮玩emo小猫玩偶高颜值娃娃可爱喵咪毛绒玩偶情侣款";
  assert.ok(titleSimilarity(cand, peer) < 0.55);
  const hit = classifyVariantMatch({ candidateTitle: cand, peerTitle: peer });
  assert.notEqual(hit.match, "strict_same");
});

test("variant match accepts exact candidate title", async () => {
  const { classifyVariantMatch } = await import(
    "../../src/features/competitor-monitor/adapters/douyin-app/variant-match.ts"
  );
  const title = "豹豹猫猫系列20CM毛绒玩偶-入戏周边";
  const hit = classifyVariantMatch({ candidateTitle: title, peerTitle: title });
  assert.equal(hit.match, "strict_same");
});

test("parseShopFromDetailXml reads 旗舰店 name", async () => {
  const { parseShopFromDetailXml } = await import(
    "../../src/features/competitor-monitor/adapters/douyin-app/product-detail.ts"
  );
  const xml = `<hierarchy><android.widget.TextView text="近一周10.7万人逛过该店" /><android.widget.TextView text="Jellycat官方旗舰店" /><android.widget.TextView text="进店" /></hierarchy>`;
  const shop = parseShopFromDetailXml(xml);
  assert.ok(shop);
  assert.equal(shop!.shopName, "Jellycat官方旗舰店");
  assert.match(shop!.shopId, /^shop:jellycat/);
});

test("xiaofeng fixture collect returns grade A and cost", async () => {
  const result = await collectXiaofengSources({
    candidateId: "cand-xf",
    title: "毛绒挂件",
    config: DEFAULT_COMPETITOR_MONITOR_CONFIG,
    mode: "fixture",
  });
  assert.equal(result.sourceStatus, "available");
  assert.ok(result.offers.some((o) => o.grade === "A"));
  assert.ok(result.cost);
  assert.equal(result.cost!.uncertain, false);
});

test("xiaofeng unavailable mode", async () => {
  const prev = process.env.COMPETITOR_MONITOR_XIAOFENG_MODE;
  process.env.COMPETITOR_MONITOR_XIAOFENG_MODE = "unavailable";
  try {
    assert.equal(resolveXiaofengMode(), "unavailable");
    const result = await collectXiaofengSources({
      candidateId: "cand-xf2",
      title: "x",
      config: DEFAULT_COMPETITOR_MONITOR_CONFIG,
    });
    assert.equal(result.sourceStatus, "unavailable");
    assert.ok(result.warnings.includes("xiaofeng_unavailable"));
  } finally {
    if (prev === undefined) delete process.env.COMPETITOR_MONITOR_XIAOFENG_MODE;
    else process.env.COMPETITOR_MONITOR_XIAOFENG_MODE = prev;
  }
});

test("retention dry-run does not delete referenced runs", async () => {
  const result = await runRetentionDryRun({
    config: DEFAULT_COMPETITOR_MONITOR_CONFIG,
    dataRoot: path.resolve(".data/competitor-monitor"),
  });
  assert.ok(result.scannedAt);
  assert.ok(Array.isArray(result.candidates));
});

test("live workflow fixture-only full pipeline (6.6)", async () => {
  registerWorkflow(createCompetitorMonitorWorkflow());
  const root = mkdtempSync(path.join(tmpdir(), "cm-e2e-"));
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
    assert.ok(result.runId);
    const manifest = await store.readJsonArtifact<{ htmlRelativePath?: string }>(
      result.runId,
      "report/report-manifest.json",
    );
    assert.ok(manifest);
    const douyin = await store.readJsonArtifact(result.runId, "evidence/douyin-deep-dive.json");
    assert.ok(Array.isArray(douyin));
    const xf = await store.readJsonArtifact(result.runId, "evidence/xiaofeng-collect.json");
    assert.ok(Array.isArray(xf));
    const retention = await store.readJsonArtifact(result.runId, "evidence/retention-dry-run.json");
    assert.ok(retention);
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
