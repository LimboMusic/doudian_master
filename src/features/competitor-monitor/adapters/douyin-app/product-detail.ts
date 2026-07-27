/**
 * Product detail collect: title, main image, SKU list, price, sales (fixture + live stub).
 */
import { DOMAIN_SCHEMA_VERSION, SHARE_URL_SCHEMA_VERSION } from "../../domain/index.js";
import type { ProductSnapshot } from "../../domain/index.js";
import { shanghaiReportDate } from "../../../../operations/runtime/time.js";
import { remote } from "webdriverio";
import {
  mobileAppiumHostname,
  mobileAppiumPath,
  mobileAppiumPort,
  mobileDeviceUdid,
  mobileDouyinPackage,
} from "../../../../mobile/config.js";
import { parseProductsFromPageSource } from "../../../../mobile/parse-products.js";

export type ProductSku = {
  label: string;
  priceFen: number;
};

export type ProductDetailResult = {
  title: string;
  mainImageUrl?: string;
  skus: ProductSku[];
  priceFen: number | null;
  salesLower: number | null;
  salesUpper: number | null;
  sourceStatus: "available" | "degraded" | "unavailable";
  warnings: string[];
};

const FIXTURE_DETAILS: Record<string, ProductDetailResult> = {
  default: {
    title: "治愈系毛绒挂件 14cm",
    mainImageUrl: "https://example.com/main.jpg",
    skus: [
      { label: "14cm 粉色", priceFen: 1990 },
      { label: "14cm 蓝色", priceFen: 1990 },
    ],
    priceFen: 1990,
    salesLower: 500,
    salesUpper: 750,
    sourceStatus: "available",
    warnings: [],
  },
};

function resolveMode(explicit?: "fixture" | "live"): "fixture" | "live" {
  if (explicit) return explicit;
  const env = (process.env.COMPETITOR_MONITOR_DOUYIN_MODE ?? "").trim().toLowerCase();
  if (env === "live") return "live";
  return "fixture";
}

export function collectProductDetailFixture(input: {
  candidateId: string;
  productId: string;
  titleHint?: string;
}): ProductDetailResult {
  const base = FIXTURE_DETAILS.default!;
  return {
    ...base,
    title: input.titleHint ?? base.title,
    warnings: ["fixture_product_detail"],
  };
}

function parseCount(raw: string): number | null {
  const m = raw.replace(/,/g, "").match(/([\d.]+)(万|千)?/);
  if (!m) return null;
  const n = Number(m[1]);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * (m[2] === "万" ? 10_000 : m[2] === "千" ? 1_000 : 1));
}

export function parseDetailXml(xml: string, titleHint?: string): ProductDetailResult {
  const products = parseProductsFromPageSource(xml);
  const title = products.find((p) => p.title && p.title.length >= 8)?.title ?? titleHint ?? "";
  const prices = [...xml.matchAll(/(?:text|content-desc)="([^\"]*(?:¥|￥)\s*[\d,.]+)/g)]
    .map((m) => Number((m[1] ?? "").replace(/[^\d.]/g, "")) * 100)
    .filter((n) => Number.isFinite(n) && n > 0)
    .map(Math.round);
  const sales = [...xml.matchAll(/(?:已售|月售|销量)\s*([\d,.]+\s*[万千]?)/g)]
    .map((m) => parseCount(m[1] ?? ""))
    .filter((n): n is number => n !== null);
  const appPriceMatch = xml.match(/App专享价[\s\S]{0,3000}?text="([\d,.]+)"/);
  if (!prices.length && appPriceMatch?.[1]) {
    const appPrice = Number(appPriceMatch[1].replace(/,/g, "")) * 100;
    if (Number.isFinite(appPrice) && appPrice > 0) prices.push(Math.round(appPrice));
  }
  const priceFen = prices[0] ?? null;
  const uniquePrices = [...new Set(prices)].slice(0, 20);
  return {
    title,
    skus: uniquePrices.map((p, i) => ({ label: `observed-${i + 1}`, priceFen: p })),
    priceFen,
    salesLower: sales.length ? Math.min(...sales) : null,
    salesUpper: sales.length ? Math.max(...sales) : null,
    sourceStatus: title ? "available" : "degraded",
    warnings: [
      ...(title ? [] : ["live_detail_title_missing"]),
      ...(priceFen === null ? ["live_detail_price_missing"] : []),
      ...(sales.length ? [] : ["live_detail_sales_missing"]),
    ],
  };
}

/** Live path: read the currently opened Douyin product detail through Appium. */
export async function collectProductDetailLive(_input: {
  candidateId: string;
  productId: string;
  titleHint?: string;
  signal?: AbortSignal;
}): Promise<ProductDetailResult> {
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
      "appium:autoLaunch": false,
      "appium:noReset": true,
      "appium:dontStopAppOnReset": true,
      "appium:newCommandTimeout": 120,
      ...(mobileDeviceUdid() ? { "appium:udid": mobileDeviceUdid() } : {}),
    },
  });
  try {
    if (_input.signal?.aborted) throw new Error("aborted");
    const activity = await driver.getCurrentActivity().catch(() => "");
    if (!/ProductDetail|product_detail|detail/i.test(activity)) {
      return {
        title: "",
        skus: [],
        priceFen: null,
        salesLower: null,
        salesUpper: null,
        sourceStatus: "unavailable",
        warnings: ["not_on_verified_product_detail"],
      };
    }
    return parseDetailXml(await driver.getPageSource(), _input.titleHint);
  } finally {
    await driver.deleteSession().catch(() => {});
  }
}

export async function collectProductDetail(opts: {
  candidateId: string;
  productId: string;
  titleHint?: string;
  mode?: "fixture" | "live";
  signal?: AbortSignal;
}): Promise<ProductDetailResult> {
  const mode = resolveMode(opts.mode);
  if (mode === "fixture") return collectProductDetailFixture(opts);
  return collectProductDetailLive(opts);
}

export function detailToSnapshot(input: {
  productId: string;
  reportDate?: string;
  detail: ProductDetailResult;
  shareUrl?: string;
  shareCode?: string;
  shop?: ProductSnapshot["shop"];
}): ProductSnapshot {
  const reportDate = input.reportDate ?? shanghaiReportDate();
  return {
    schemaVersion: DOMAIN_SCHEMA_VERSION,
    shareUrlSchemaVersion: SHARE_URL_SCHEMA_VERSION,
    snapshotId: `douyin-detail-${input.productId}-${reportDate}`,
    productId: input.productId,
    shop: input.shop,
    reportDate,
    capturedAt: new Date().toISOString(),
    role: "auxiliary",
    source: "douyin-app",
    title: input.detail.title,
    salesRange: {
      lower: input.detail.salesLower,
      upper: input.detail.salesUpper,
    },
    priceFen: input.detail.priceFen,
    shareUrl: input.shareUrl,
    shareCode: input.shareCode,
    copyMethod: input.shareUrl ? "native_node" : "unknown",
    schemaWindowKey: "douyin-detail-v1",
  };
}
