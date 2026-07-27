/**
 * Three-layer search queries with daily budget (4.2).
 */
import { randomUUID } from "node:crypto";
import { remote } from "webdriverio";
import {
  mobileAppiumHostname,
  mobileAppiumPath,
  mobileAppiumPort,
  mobileDeviceUdid,
  mobileDouyinPackage,
} from "../../../../mobile/config.js";
import { parseProductsFromPageSource } from "../../../../mobile/parse-products.js";
import { extractProductCardCenters } from "../../../../mobile/parse-products.js";
import { tryClickListRowFallback } from "../../../../mobile/list-fallback.js";
import type { ProductDetailResult } from "./product-detail.js";
import { parseDetailXml } from "./product-detail.js";

export type SearchLayer = 1 | 2 | 3;

export type SearchQueryPlan = {
  layer: SearchLayer;
  query: string;
  evidenceId: string;
};

export type SearchResultItem = {
  productId: string;
  shopId: string;
  shopName: string;
  title: string;
  priceFen: number | null;
  shareUrl?: string;
  queryLayer: SearchLayer;
  evidenceId: string;
};

export function buildSearchQueries(title: string, coreAttrs: string[] = []): SearchQueryPlan[] {
  const core = coreAttrs.filter(Boolean).slice(0, 3).join(" ");
  const plans: SearchQueryPlan[] = [
    { layer: 1, query: title.trim(), evidenceId: `sq-l1-${randomUUID().slice(0, 8)}` },
  ];
  if (core) {
    plans.push({
      layer: 2,
      query: core,
      evidenceId: `sq-l2-${randomUUID().slice(0, 8)}`,
    });
    const relaxed = core.split(/\s+/).slice(0, 2).join(" ");
    if (relaxed && relaxed !== core) {
      plans.push({
        layer: 3,
        query: relaxed,
        evidenceId: `sq-l3-${randomUUID().slice(0, 8)}`,
      });
    }
  }
  return plans;
}

/** Fixture search results — 12 strict_same peers for competition group tests. */
export function searchFixtureResults(
  candidateId: string,
  plans: SearchQueryPlan[],
  maxResults: number,
): SearchResultItem[] {
  const out: SearchResultItem[] = [];
  for (const plan of plans) {
    const perLayer = Math.min(6, Math.ceil(maxResults / plans.length));
    for (let i = 0; i < perLayer && out.length < maxResults; i++) {
      const idx = out.length + 1;
      out.push({
        productId: `${candidateId}-peer-${idx}`,
        shopId: `shop-peer-${idx}`,
        shopName: `Peer Shop ${idx}`,
        title: `同款挂件 ${idx}`,
        priceFen: 1800 + idx * 10,
        shareUrl: `https://v.douyin.com/Peer${String(idx).padStart(4, "0")}/`,
        queryLayer: plan.layer,
        evidenceId: `ev-search-${plan.evidenceId}-${idx}`,
      });
    }
  }
  return out.slice(0, maxResults);
}

export async function runDouyinSearch(opts: {
  candidateId: string;
  title: string;
  coreAttrs?: string[];
  maxQueries: number;
  maxResults: number;
  mode?: "fixture" | "live";
}): Promise<{ queries: SearchQueryPlan[]; results: SearchResultItem[]; warnings: string[]; openedDetail?: ProductDetailResult }> {
  const allPlans = buildSearchQueries(opts.title, opts.coreAttrs);
  const queries = allPlans.slice(0, opts.maxQueries);
  const warnings: string[] = [];
  if (allPlans.length > queries.length) {
    warnings.push("search_query_budget_truncated");
  }

  const mode = opts.mode ?? "fixture";
  if (mode === "live") {
    const driver = await remote({
      hostname: mobileAppiumHostname(),
      port: mobileAppiumPort(),
      path: mobileAppiumPath(),
      logLevel: "warn",
      connectionRetryTimeout: 30_000,
      capabilities: {
        platformName: "Android",
        "appium:automationName": "UiAutomator2",
        "appium:deviceName": "Android",
        "appium:appPackage": mobileDouyinPackage(),
        "appium:noReset": true,
        "appium:dontStopAppOnReset": true,
        "appium:newCommandTimeout": 180,
        ...(mobileDeviceUdid() ? { "appium:udid": mobileDeviceUdid() } : {}),
      },
    });
    try {
      await driver.execute("mobile: activateApp", { appId: mobileDouyinPackage() });
      await new Promise((resolve) => setTimeout(resolve, 1_200));
      const activity = await driver.getCurrentActivity().catch(() => "");
      if (/ProductDetail|product_detail|detail/i.test(activity)) {
        const closed = await clickOptional(driver, [
          '//*[@resource-id="com.ss.android.ugc.aweme:id/a-8"]',
          'android=new UiSelector().descriptionContains("鍏抽棴")',
          'android=new UiSelector().textContains("鍏抽棴")',
        ]);
        if (!closed) await pressBackKey(driver);
        await new Promise((resolve) => setTimeout(resolve, 1_000));
      }
      await clickOptional(driver, [
        'android=new UiSelector().text("商城")',
        'android=new UiSelector().descriptionContains("商城")',
        '//*[@text="商城"]',
      ]);
      await clickOptional(driver, [
        'android=new UiSelector().descriptionContains("搜索")',
        'android=new UiSelector().textContains("搜索")',
        '//*[contains(@content-desc,"搜索")]',
      ]);
      let input = await firstDisplayed(driver, [
        'android=new UiSelector().className("android.widget.EditText").focused(true)',
        'android=new UiSelector().className("android.widget.EditText")',
      ]);
      for (let backCount = 0; !input && backCount < 2; backCount += 1) {
        if (!(await pressBackKey(driver))) break;
        await new Promise((resolve) => setTimeout(resolve, 800));
        input = await firstDisplayed(driver, [
          'android=new UiSelector().className("android.widget.EditText").focused(true)',
          'android=new UiSelector().className("android.widget.EditText")',
        ]);
      }
      if (!input) {
        warnings.push("live_search_input_missing");
        return { queries, results: [], warnings };
      }
      await input.setValue(queries[0]?.query ?? opts.title);
      await driver.pressKeyCode(66).catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 2_500));
      await clickOptional(driver, [
        'android=new UiSelector().text("商品")',
        'android=new UiSelector().text("综合")',
        '//*[@text="商品" and @clickable="true"]',
      ]);
      await new Promise((resolve) => setTimeout(resolve, 1_000));
      const xml = await driver.getPageSource();
      const products = parseProductsFromPageSource(xml).filter((p) => p.title);
      await openFirstLiveResult(driver, xml);
      const openedDetail = parseDetailXml(await driver.getPageSource(), opts.title);
      const stableIds = [...new Set(
        [...xml.matchAll(/(?:product[_-]?id|item[_-]?id|aweme[_-]?id)[^\d]{0,8}(\d{16,20})/gi)]
          .map((m) => m[1])
          .filter(Boolean),
      )];
      if (!stableIds.length) {
        warnings.push("live_search_stable_product_id_missing");
        return { queries, results: [], warnings, openedDetail };
      }
      const results: SearchResultItem[] = products.slice(0, Math.min(opts.maxResults, stableIds.length)).map((p, i) => ({
        productId: stableIds[i]!,
        shopId: "",
        shopName: "",
        title: p.title!,
        priceFen: parsePriceFen(p.price),
        queryLayer: queries[0]?.layer ?? 1,
        evidenceId: `ev-live-search-${randomUUID().slice(0, 8)}`,
      }));
      return { queries, results, warnings, openedDetail };
    } finally {
      await driver.deleteSession().catch(() => {});
    }
  }

  const results = searchFixtureResults(opts.candidateId, queries, opts.maxResults);
  return { queries, results, warnings };
}

/** Search results are not detail; enter a real visible product card first. */
async function openFirstLiveResult(
  driver: Awaited<ReturnType<typeof remote>>,
  xml: string,
): Promise<void> {
  const first = extractProductCardCenters(xml)[0];
  if (first) {
    await driver
      .touchAction({ action: "tap", x: first.x, y: first.y })
      .catch(() => {});
    await driver.pause(5_000).catch(() => {});
    return;
  }
  if (await tryClickListRowFallback(driver, () => {})) {
    await driver.pause(5_000).catch(() => {});
  }
}

async function firstDisplayed(driver: Awaited<ReturnType<typeof remote>>, selectors: string[]) {
  for (const selector of selectors) {
    let el;
    try {
      el = await driver.$(selector);
    } catch {
      el = null;
    }
    if (el && await el.isDisplayed().catch(() => false)) return el;
  }
  return null;
}

async function clickOptional(driver: Awaited<ReturnType<typeof remote>>, selectors: string[]): Promise<boolean> {
  const el = await firstDisplayed(driver, selectors);
  if (!el) return false;
  await el.click().catch(() => {});
  return true;
}

/** Use Android keycode rather than WebDriver back; the latter can leave the
 * UiAutomator2 proxy hanging when a WebView detail sheet is being dismissed. */
async function pressBackKey(driver: Awaited<ReturnType<typeof remote>>): Promise<boolean> {
  try {
    await driver.pressKeyCode(4);
    return true;
  } catch {
    return false;
  }
}

function parsePriceFen(raw?: string): number | null {
  if (!raw) return null;
  const m = raw.match(/[¥￥]?\s*([\d,.]+)/);
  if (!m) return null;
  const yuan = Number(m[1]!.replace(/,/g, ""));
  return Number.isFinite(yuan) ? Math.round(yuan * 100) : null;
}
