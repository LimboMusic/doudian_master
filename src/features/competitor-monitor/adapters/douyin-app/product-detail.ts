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
import { assertStillInDouyinApp } from "./foreground.js";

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
  shopName?: string;
  shopId?: string;
  sourceStatus: "available" | "degraded" | "unavailable";
  warnings: string[];
};

/** Normalize observed shop display name into a stable shop key when numeric IDs are absent. */
export function shopIdFromName(shopName: string): string {
  const key = shopName
    .toLowerCase()
    .replace(/[\s\u200b-\u200d\ufeff]+/g, "")
    .replace(/[^\u4e00-\u9fffa-z0-9]/gi, "")
    .slice(0, 40);
  return key ? `shop:${key}` : "";
}

/**
 * Pull shop identity from a verified product-detail accessibility tree.
 * Prefers TextView names ending with 旗舰店/专卖店/… near the 进店 entry.
 */
export function parseShopFromDetailXml(xml: string): { shopName: string; shopId: string } | null {
  const decode = (s: string) =>
    s
      .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/[\u200b-\u200d\ufeff]/g, "");

  const strong: string[] = [];
  const weak: string[] = [];
  const strongSuffix = /(?:旗舰店|专卖店|官方店|官方旗舰店|折扣店|专营店|企业店)$/;
  const weakSuffix = /(?:小店|商店|商行|工作室|百货|母婴店|玩具店|服饰店|店)$/;
  const weakKeyword = /精选|优选|百货|旗舰|专营|专卖|官方/;
  const noise =
    /进店|店铺|销量|粉丝|逛过该店|人逛过|看过该店|关注|加购|客服|购物车|立即购买|领券|评价|详情|参数|推荐|抖音商城|App专享|材质|图案|型号|产地|品牌|搜索|筛选|双列|首页|联系客服|人逛过|人加购/;
  const productLike =
    /玩偶|挂件|公仔|毛绒|包邮|钥匙扣|生日|礼物|娃娃|玩具|【|】|优惠|券后|现价|已售/;

  const looksLikeShop = (raw: string): boolean => {
    if (!raw || raw.length < 2 || raw.length > 24) return false;
    if (noise.test(raw) || productLike.test(raw) || /^[\d.万千+\s¥￥]+$/.test(raw)) return false;
    return strongSuffix.test(raw) || weakSuffix.test(raw) || weakKeyword.test(raw);
  };

  const textRe = /(?:text|content-desc)="([^"]{2,60})"/g;
  let match: RegExpExecArray | null;
  while ((match = textRe.exec(xml)) !== null) {
    const raw = decode(match[1] ?? "").replace(/\s+/g, " ").trim();
    if (!looksLikeShop(raw)) continue;
    if (strongSuffix.test(raw)) strong.push(raw);
    else weak.push(raw);
  }

  // Prefer shop name sitting next to the 进店 affordance.
  const nearEnter = [
    ...xml.matchAll(
      /(?:text|content-desc)="([^"]{2,40})"[^>]{0,240}(?:text|content-desc)="进店"/g,
    ),
    ...xml.matchAll(
      /(?:text|content-desc)="进店"[^>]{0,240}(?:text|content-desc)="([^"]{2,40})"/g,
    ),
  ]
    .map((m) => decode(m[1] ?? "").replace(/\s+/g, " ").trim())
    .filter((raw) => looksLikeShop(raw));

  strong.sort((a, b) => b.length - a.length);
  weak.sort((a, b) => b.length - a.length);
  const shopName = nearEnter.find(looksLikeShop) ?? strong[0] ?? weak[0];
  if (!shopName) return null;
  const shopId = shopIdFromName(shopName);
  return shopId ? { shopName, shopId } : null;
}

/**
 * Some detail trees only expose "进店" without the shop name.
 * Open the store page, read the shop title, then return to the product detail.
 *
 * Store-page share sheets currently have no「复制链接」(live-verified 2026-07-28);
 * stable shop ids come from product-share redirect fields instead.
 */
export async function resolveShopViaEnterStore(
  driver: Awaited<ReturnType<typeof remote>>,
): Promise<{ shopName: string; shopId: string } | null> {
  await assertStillInDouyinApp(driver, "before_enter_store");
  const before = await driver.getCurrentActivity().catch(() => "");
  const selectors = [
    'android=new UiSelector().text("进店")',
    'android=new UiSelector().text("进店逛逛")',
    'android=new UiSelector().descriptionContains("进店")',
    '//*[@text="进店"]',
  ];
  let clicked = false;
  for (const selector of selectors) {
    try {
      const el = await driver.$(selector);
      if (await el.isDisplayed().catch(() => false)) {
        await el.click();
        await assertStillInDouyinApp(driver, "after_enter_store_click");
        clicked = true;
        break;
      }
    } catch {
      /* try next */
    }
  }
  if (!clicked) return null;

  let shop: { shopName: string; shopId: string } | null = null;
  for (let i = 0; i < 10; i += 1) {
    await driver.pause(400).catch(() => {});
    await assertStillInDouyinApp(driver, "while_waiting_store_page");
    const activity = await driver.getCurrentActivity().catch(() => "");
    if (!/ECStore|StoreActivity|shop|Shop/i.test(activity)) continue;
    shop = parseShopFromDetailXml(await driver.getPageSource());
    if (shop) break;
  }

  // Return to product detail.
  for (let i = 0; i < 3; i += 1) {
    await assertStillInDouyinApp(driver, "before_return_from_store");
    const activity = await driver.getCurrentActivity().catch(() => "");
    if (/ProductDetail|detail/i.test(activity)) break;
    await driver.pressKeyCode(4).catch(() => {});
    await driver.pause(600).catch(() => {});
  }
  return shop;
}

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

function isPromoDetailTitle(title: string): boolean {
  const t = title.replace(/[\u200b-\u200d\ufeff]/g, "").trim();
  return (
    !t ||
    t.length < 8 ||
    /抖音商城App专享|App专享价|立即购买|加入购物车|领券|客服|分享|店铺|评价|详情|参数|推荐|热搜度/.test(
      t,
    ) ||
    /^现价[\d.]+元/.test(t) ||
    /优惠价|券后价|到手价/.test(t)
  );
}

function pickDetailTitle(products: Array<{ title?: string }>, titleHint?: string): string {
  const hint = (titleHint ?? "").replace(/[\u200b-\u200d\ufeff]/g, "").trim();
  const candidates = products
    .map((p) => (p.title ?? "").replace(/[\u200b-\u200d\ufeff]/g, "").trim())
    .filter((t) => !isPromoDetailTitle(t));
  if (hint) {
    const exact = candidates.find((t) => t === hint || t.includes(hint) || hint.includes(t));
    if (exact) return exact;
  }
  // Prefer longer catalog-like titles over short chrome labels.
  candidates.sort((a, b) => b.length - a.length);
  return candidates[0] ?? hint;
}

export function parseDetailXml(xml: string, titleHint?: string): ProductDetailResult {
  const products = parseProductsFromPageSource(xml);
  const title = pickDetailTitle(products, titleHint);
  const rawPrices = [...xml.matchAll(/(?:text|content-desc)="([^\"]*(?:¥|￥)\s*[\d,.]+)/g)]
    .map((m) => Number((m[1] ?? "").replace(/[^\d.]/g, "")) * 100)
    .filter((n) => Number.isFinite(n) && n > 0)
    .map(Math.round);
  const sales = [...xml.matchAll(/(?:已售|月售|销量)\s*([\d,.]+\s*[万千]?)/g)]
    .map((m) => parseCount(m[1] ?? ""))
    .filter((n): n is number => n !== null);
  const appPriceMatch = xml.match(/App专享价[\s\S]{0,3000}?text="([\d,.]+)"/);
  if (appPriceMatch?.[1]) {
    const appPrice = Number(appPriceMatch[1].replace(/,/g, "")) * 100;
    if (Number.isFinite(appPrice) && appPrice > 0) rawPrices.push(Math.round(appPrice));
  }
  // Douyin accessibility trees often expose ¥0.01 / single-digit scroll fragments.
  // Keep only prices that can plausibly be a product listing (>= ¥1).
  const prices = rawPrices.filter((n) => n >= 100);
  const sorted = [...prices].sort((a, b) => a - b);
  const priceFen = sorted.length ? sorted[Math.floor(sorted.length / 2)]! : null;
  const uniquePrices = [...new Set(sorted)].slice(0, 20);
  const shop = parseShopFromDetailXml(xml);
  return {
    title,
    skus: uniquePrices.map((p, i) => ({ label: `observed-${i + 1}`, priceFen: p })),
    priceFen,
    salesLower: sales.length ? Math.min(...sales) : null,
    salesUpper: sales.length ? Math.max(...sales) : null,
    shopName: shop?.shopName,
    shopId: shop?.shopId,
    sourceStatus: title ? "available" : "degraded",
    warnings: [
      ...(title ? [] : ["live_detail_title_missing"]),
      ...(priceFen === null ? ["live_detail_price_missing"] : []),
      ...(sales.length ? [] : ["live_detail_sales_missing"]),
      ...(rawPrices.length && !prices.length ? ["live_detail_price_noise_filtered"] : []),
      ...(shop ? [] : ["live_detail_shop_missing"]),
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
  matchedIdFields?: string[];
  copyMethod?: ProductSnapshot["copyMethod"];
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
    matchedIdFields: input.matchedIdFields,
    copyMethod: input.copyMethod ?? (input.shareUrl ? "native_node" : "unknown"),
    schemaWindowKey: "douyin-detail-v1",
  };
}
