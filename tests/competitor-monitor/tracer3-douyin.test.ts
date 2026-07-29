import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  createJsonWorkflowStore,
  ensureDefaultCapabilities,
  setDefaultStore,
} from "../../src/operations/index.ts";
import {
  buildShareIdentityResult,
  extractConfirmedProductId,
  parsePackageFromPageSource,
  extractShortUrlFromClipboard,
  collectShareLinkFixture,
  collectDouyinProductIdentity,
  planShopIdentityAttempt,
  createProvisionalShop,
  finalizeFailedIdentityAttempt,
  reactivateExhaustedShop,
  executeRefreshShareLinkCollect,
  MAX_IDENTITY_ATTEMPT_DAYS,
} from "../../src/features/competitor-monitor/adapters/douyin-app/index.ts";
import { runDouyinDeepDive } from "../../src/features/competitor-monitor/adapters/douyin-app/deep-dive.ts";
import { DEFAULT_COMPETITOR_MONITOR_CONFIG } from "../../src/features/competitor-monitor/config.ts";
import { requestRefreshShareLink } from "../../src/features/competitor-monitor/refresh-share-link.ts";

ensureDefaultCapabilities();

test("extractShortUrlFromClipboard normalizes trailing slash", () => {
  const url = extractShortUrlFromClipboard("分享看看 https://v.douyin.com/AbCdEf 好东西");
  assert.equal(url, "https://v.douyin.com/AbCdEf/");
});

test("parsePackageFromPageSource reads current app package", () => {
  const xml = '<hierarchy package="com.ss.android.ugc.aweme"><node /></hierarchy>';
  assert.equal(parsePackageFromPageSource(xml), "com.ss.android.ugc.aweme");
  assert.equal(parsePackageFromPageSource("<hierarchy></hierarchy>"), null);
});

test("extractConfirmedProductId requires two matching whitelist keys", () => {
  const short = "https://v.douyin.com/AbCdEf/";
  const ok = extractConfirmedProductId(
    `https://www.douyin.com/x?id=3827278785355579818&product_id=3827278785355579818`,
    short,
  );
  assert.equal(ok.productId, "3827278785355579818");
  assert.deepEqual(ok.matchedIdFields, ["id", "product_id"]);

  assert.throws(() =>
    extractConfirmedProductId(`https://www.douyin.com/x?id=3827278785355579818`, short),
  );
});

test("buildShareIdentityResult never invents shopId", () => {
  const result = buildShareIdentityResult({
    shareUrlRaw: "https://v.douyin.com/AbCdEf/",
    location:
      "https://www.douyin.com/x?id=3827278785355579818&product_id=3827278785355579818",
    copyMethod: "native_node",
  });
  assert.equal(result.identityStatus, "confirmed");
  assert.equal(result.shopId, null);
  assert.equal(result.copyMethod, "native_node");
});

test("extractShopIdFromShareLocation reads sec_author_id when alone", async () => {
  const { extractShopIdFromShareLocation, buildShareIdentityResult } = await import(
    "../../src/features/competitor-monitor/adapters/douyin-app/identity.ts"
  );
  const sec = "MS4wLjABAAAA2I9Nabcdefghijklmnopqrstuv";
  const location = `https://haohuo.jinritemai.com/ecommerce/trade/detail/index.html?id=1&product_id=1&sec_author_id=${sec}`;
  const shop = extractShopIdFromShareLocation(location);
  assert.ok(shop);
  assert.equal(shop!.shopId, `secuid:${sec}`);
  assert.equal(shop!.shopIdSource, "sec_author_id");
  const built = buildShareIdentityResult({
    shareUrlRaw: "https://v.douyin.com/AbCdEf/",
    location,
    copyMethod: "native_node",
  });
  assert.equal(built.shopId, `secuid:${sec}`);
});

test("extractShopIdFromShareLocation prefers ecom_share_track secuid over sec_author_id", async () => {
  const { extractShopIdFromShareLocation } = await import(
    "../../src/features/competitor-monitor/adapters/douyin-app/identity.ts"
  );
  const author = "MS4wLjABAAAA2I9Nabcdefghijklmnopqrstuv";
  const shopSec = "MS4wLjABAAAAC77Gxyzshopuniqueidhere12";
  const location = `https://haohuo.jinritemai.com/ecommerce/trade/detail/index.html?id=1&product_id=1&sec_author_id=${author}&ecom_share_track_params=${encodeURIComponent(JSON.stringify({ secuid: shopSec, is_ec_shopping: 1 }))}`;
  const shop = extractShopIdFromShareLocation(location);
  assert.ok(shop);
  assert.equal(shop!.shopId, `secuid:${shopSec}`);
  assert.equal(shop!.shopIdSource, "ecom_track_secuid");
});

test("extractShopIdFromShareLocation prefers numeric shop_id", async () => {
  const { extractShopIdFromShareLocation } = await import(
    "../../src/features/competitor-monitor/adapters/douyin-app/identity.ts"
  );
  const location =
    "https://www.douyin.com/shop?shop_id=1234567890&sec_author_id=MS4wLjABAAAAabcdefghijklmnop";
  const shop = extractShopIdFromShareLocation(location);
  assert.ok(shop);
  assert.equal(shop!.shopId, "1234567890");
  assert.equal(shop!.shopIdSource, "numeric_shop_id");
});

test("shop identity: one attempt per formal day, exhaust after 3", () => {
  let shop = createProvisionalShop();
  const d1 = planShopIdentityAttempt(shop, "2026-07-22");
  assert.equal(d1.kind, "attempt");
  shop = d1.kind === "attempt" ? d1.shop : shop;

  const sameDay = planShopIdentityAttempt(shop, "2026-07-22");
  assert.equal(sameDay.kind, "skip");
  assert.equal(sameDay.kind === "skip" && sameDay.reason, "same_day_already_attempted");

  shop = finalizeFailedIdentityAttempt(shop);
  assert.equal(shop.identityStatus, "provisional");

  for (const day of ["2026-07-23", "2026-07-24"]) {
    const p = planShopIdentityAttempt(shop, day);
    assert.equal(p.kind, "attempt");
    if (p.kind === "attempt") shop = p.shop;
    shop = finalizeFailedIdentityAttempt(shop);
  }
  assert.equal(shop.identityAttemptDays.length, MAX_IDENTITY_ATTEMPT_DAYS);
  assert.equal(shop.identityStatus, "exhausted");

  const blocked = planShopIdentityAttempt(shop, "2026-07-25");
  assert.equal(blocked.kind, "skip");

  const denied = reactivateExhaustedShop(shop, {
    kind: "human_repair",
    fingerprint: "",
    auditEventId: "a1",
  });
  // empty fingerprint still has audit — canReactivateExhausted checks fingerprint Boolean
  assert.equal(denied.ok, false);

  const ok = reactivateExhaustedShop(shop, {
    kind: "capability_or_schema_upgrade",
    fingerprint: "schema-v2",
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.shop.identityStatus, "provisional");
    assert.equal(ok.shop.identityAttemptDays.length, 0);
  }
});

test("fixture collect + default refresh_share_link executor", async () => {
  const fx = collectShareLinkFixture({ candidateId: "3757309060886692329" });
  assert.equal(fx.identityStatus, "confirmed");
  assert.match(fx.shareUrl, /^https:\/\/v\.douyin\.com\//);
  assert.equal(fx.copyMethod, "fixture");

  const exec = await executeRefreshShareLinkCollect({
    candidateId: "3757309060886692329",
    mode: "fixture",
    signal: new AbortController().signal,
  });
  assert.match(exec.shareUrl, /^https:\/\/v\.douyin\.com\//);

  const root = mkdtempSync(path.join(tmpdir(), "cm-douyin-"));
  const store = createJsonWorkflowStore(root);
  setDefaultStore(store);
  await store.createRun({
    schemaVersion: 1,
    runId: "parent-douyin-1",
    workflowId: "competitor-monitor-daily",
    shopId: "test-shop",
    reportDate: "2026-07-22",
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
  });

  const result = await requestRefreshShareLink({
    store,
    parentRunId: "parent-douyin-1",
    candidateId: "3757309060886692329",
    mode: "fixture",
  });
  assert.equal(result.status, "succeeded");
  assert.equal(result.reused, false);
  assert.ok(result.newShareUrl);

  const reused = await requestRefreshShareLink({
    store,
    parentRunId: "parent-douyin-1",
    candidateId: "3757309060886692329",
    mode: "fixture",
  });
  assert.equal(reused.reused, true);
  assert.equal(reused.stepId, result.stepId);
});

test("collectDouyinProductIdentity keeps shop provisional without shopId", async () => {
  const result = await collectDouyinProductIdentity({
    candidateId: "3827278785355579818",
    title: "测试商品",
    reportDate: "2026-07-22",
    mode: "fixture",
  });
  assert.equal(result.sourceStatus, "available");
  assert.equal(result.identity.identityStatus, "confirmed");
  assert.equal(result.shop.identityStatus, "provisional");
  assert.equal(result.shop.shopId, undefined);
  assert.ok(result.warnings.some((w) => w.includes("shop_id_unresolved")));
  assert.ok(result.snapshot);
  assert.equal(result.snapshot?.source, "douyin-app");
  assert.equal(result.snapshot?.copyMethod, "fixture");
});

test("tracer3 fixture competition group integration (4.7)", async () => {
  const { result } = await runDouyinDeepDive({
    candidateId: "cand-tracer3",
    productId: "7480011223344556677",
    title: "榜单商品",
    reportDate: "2026-07-22",
    runId: "tracer3-run",
    config: DEFAULT_COMPETITOR_MONITOR_CONFIG,
    budget: { searchQueriesUsed: 0, screenshotsUsed: 0 },
    mode: "fixture",
  });
  assert.ok(result.group.strictShopCount >= 3, "expected 10-20 shop group; fixture provides 12");
  assert.ok(result.variants.filter((v) => v.match === "strict_same").length >= 3);
  assert.ok(result.variants.every((v) => v.match === "strict_same" ? Boolean(v.shopId) : true));
});