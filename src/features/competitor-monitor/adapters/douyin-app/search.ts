/**
 * Three-layer search queries with daily budget (4.2).
 * Live path: scroll search cards → open multiple peer details → collect shopIds.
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
import {
  extractProductCards,
  parseProductsFromPageSource,
  type ProductCardTarget,
} from "../../../../mobile/parse-products.js";
import { tryClickListRowFallback } from "../../../../mobile/list-fallback.js";
import type { ProductDetailResult } from "./product-detail.js";
import { assertStillInDouyinApp } from "./foreground.js";
import { parseDetailXml, resolveShopViaEnterStore } from "./product-detail.js";
import { collectShareLinkLiveFromDriver } from "./share-collect.js";
import type { ShareIdentityResult } from "./identity.js";
import { titleSimilarity, coreTokenOverlap } from "./variant-match.js";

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
  candidateTitle = "治愈系毛绒挂件",
): SearchResultItem[] {
  const base = candidateTitle.trim() || "治愈系毛绒挂件";
  const out: SearchResultItem[] = [];
  for (const plan of plans) {
    const perLayer = Math.min(6, Math.ceil(maxResults / plans.length));
    for (let i = 0; i < perLayer && out.length < maxResults; i++) {
      const idx = out.length + 1;
      out.push({
        productId: `${candidateId}-peer-${idx}`,
        shopId: `shop-peer-${idx}`,
        shopName: `Peer Shop ${idx}`,
        title: `${base} 同款店${idx}`,
        priceFen: 1800 + idx * 10,
        shareUrl: `https://v.douyin.com/Peer${String(idx).padStart(4, "0")}/`,
        queryLayer: plan.layer,
        evidenceId: `ev-search-${plan.evidenceId}-${idx}`,
      });
    }
  }
  return out.slice(0, maxResults);
}

function resolveMaxPeerDetails(explicit?: number): number {
  if (explicit != null && Number.isFinite(explicit) && explicit > 0) {
    return Math.min(12, Math.floor(explicit));
  }
  const env = Number(process.env.COMPETITOR_MONITOR_MAX_PEER_DETAILS ?? "");
  if (Number.isFinite(env) && env > 0) return Math.min(12, Math.floor(env));
  return 5;
}

export async function runDouyinSearch(opts: {
  candidateId: string;
  title: string;
  coreAttrs?: string[];
  maxQueries: number;
  maxResults: number;
  /** How many distinct search cards to open for peer/shop evidence (live). */
  maxPeerDetails?: number;
  mode?: "fixture" | "live";
}): Promise<{
  queries: SearchQueryPlan[];
  results: SearchResultItem[];
  warnings: string[];
  openedDetail?: ProductDetailResult;
  openedIdentity?: ShareIdentityResult;
}> {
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
        "appium:newCommandTimeout": 300,
        ...(mobileDeviceUdid() ? { "appium:udid": mobileDeviceUdid() } : {}),
      },
    });
    try {
      await driver.execute("mobile: activateApp", { appId: mobileDouyinPackage() });
      await new Promise((resolve) => setTimeout(resolve, 1_200));
      await assertStillInDouyinApp(driver, "after_activate_app");
      const activity = await driver.getCurrentActivity().catch(() => "");
      if (/ProductDetail|product_detail|detail/i.test(activity)) {
        const closed = await clickOptional(driver, [
          '//*[@resource-id="com.ss.android.ugc.aweme:id/a-8"]',
          'android=new UiSelector().descriptionContains("关闭")',
          'android=new UiSelector().textContains("关闭")',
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
      // Prefer 商城/商品结果，避免综合流里的视频/直播卡。
      await clickOptional(driver, [
        'android=new UiSelector().text("商城")',
        '//*[@text="商城" and @clickable="true"]',
      ]);
      await new Promise((resolve) => setTimeout(resolve, 800));
      await clickOptional(driver, [
        'android=new UiSelector().text("商品")',
        '//*[@text="商品" and @clickable="true"]',
      ]);
      await new Promise((resolve) => setTimeout(resolve, 1_200));
      await assertStillInDouyinApp(driver, "after_enter_search_results");

      const maxPeers = Math.min(
        resolveMaxPeerDetails(opts.maxPeerDetails),
        Math.max(1, opts.maxResults),
      );
      const results: SearchResultItem[] = [];
      const seenTitles = new Set<string>();
      const seenShops = new Set<string>();
      let openedDetail: ProductDetailResult | undefined;
      let openedIdentity: ShareIdentityResult | undefined;
      let peersOpened = 0;
      let openAttempts = 0;
      const maxAttempts = Math.max(maxPeers * 3, maxPeers + 5);
      let scrollsForMore = 0;

      while (peersOpened < maxPeers && openAttempts < maxAttempts) {
        // Only parse the current viewport — scrolling while accumulating keeps stale
        // coordinates that miss the on-screen second seller after a big jump.
        const cards = await collectSearchCards(driver, {
          want: Math.max(maxPeers + 4, 10),
          maxScrolls: 0,
        });
        if (!cards.length) {
          if (!results.length) warnings.push("live_search_cards_missing");
          break;
        }

        const ranked = [...cards]
          .map((card) => ({
            card,
            sim: titleSimilarity(opts.title, card.title ?? ""),
            titleKey: (card.title ?? "").replace(/[\u200b-\u200d\ufeff]/g, "").trim(),
            openKey: `${(card.title ?? "").replace(/[\u200b-\u200d\ufeff]/g, "").trim()}@${card.bounds}`,
          }))
          .filter((row) => row.titleKey && !seenTitles.has(row.openKey))
          .sort((a, b) => b.sim - a.sim || a.card.y - b.card.y);

        // Prefer near-exact title matches on the current viewport first.
        const preferHighSim = peersOpened < 2 || seenShops.size < 2;
        const exactish = ranked.filter((row) => row.sim >= 0.82);
        const highSim = ranked.filter((row) => row.sim >= 0.45);
        let next = exactish[0] ?? highSim[0];
        if (!next && preferHighSim) {
          // Gentle scrolls: first screen often already has 2+ same-title sellers.
          if (scrollsForMore < 8) {
            scrollsForMore += 1;
            await scrollSearchList(driver);
            continue;
          }
          warnings.push("live_high_sim_peers_exhausted");
          break;
        }
        next = next ?? ranked[0];
        if (!next) {
          if (scrollsForMore >= 8) break;
          scrollsForMore += 1;
          await scrollSearchList(driver);
          continue;
        }

        openAttempts += 1;
        const opened = await openCardAt(driver, next.card);
        await assertStillInDouyinApp(driver, "after_open_card_attempt");
        if (!opened) {
          seenTitles.add(next.openKey);
          warnings.push(`live_peer_open_failed:${next.titleKey.slice(0, 24)}`);
          await returnToSearch(driver);
          continue;
        }
        peersOpened += 1;
        seenTitles.add(next.openKey);

        const detailXml = await waitForDetailSource(driver);
        let detail = parseDetailXml(detailXml, next.card.title ?? opts.title);
        const title = (() => {
          const fromDetail = (detail.title || "").replace(/[\u200b-\u200d\ufeff]/g, "").trim();
          const fromCard = (next.card.title || "").replace(/[\u200b-\u200d\ufeff]/g, "").trim();
          const garbage =
            /抖音商城App专享|App专享价|材质|规格|图案|型号|生产企业|龘|爨|齄|---+|☆{3,}|活動倒計時|倒计时/.test(
              fromDetail,
            );
          const detailSim = titleSimilarity(opts.title, fromDetail);
          const cardSim = titleSimilarity(opts.title, fromCard);
          if (fromDetail && !garbage && detailSim >= Math.max(0.45, cardSim - 0.1)) return fromDetail;
          return fromCard || fromDetail || opts.title;
        })();
        const peerSim = titleSimilarity(opts.title, title);
        // Ignore opens that only looked similar on a stale coordinate but landed elsewhere.
        if (peerSim < 0.45 && !coreTokenOverlap(opts.title, title)) {
          warnings.push(`live_peer_sim_too_low:${title.slice(0, 24)}`);
          await returnToSearch(driver);
          continue;
        }
        let productId = `provisional-${Buffer.from(title).toString("base64url").slice(0, 16)}`;
        let shareUrl: string | undefined;

        // Product-share redirect carries sec_author_id / shop ids (store-page share has no 复制链接).
        if (peerSim >= 0.55) {
          try {
            const identity = await collectShareLinkLiveFromDriver(driver, {
              candidateId: opts.candidateId,
              expectedTitle: opts.title,
              expectedProductId: opts.candidateId.replace(/^cand-/, ""),
              mode: "live",
            });
            if (!openedIdentity) openedIdentity = identity;
            if (identity.shareUrl) shareUrl = identity.shareUrl;
            if (identity.identityStatus === "confirmed" && identity.productId && peerSim >= 0.82) {
              productId = identity.productId;
              const expectedProductId = opts.candidateId.replace(/^cand-/, "");
              if (identity.productId !== expectedProductId) {
                warnings.push(`share_product_id_differs_from_candidate:${identity.productId}`);
              }
            }
            if (identity.shopId) {
              detail = {
                ...detail,
                shopId: identity.shopId,
                shopName: detail.shopName,
              };
              warnings.push(
                `live_shop_via_product_share:${identity.shopIdSource ?? "share"}`,
              );
            }
          } catch (err) {
            warnings.push(
              `live_share_identity_failed:${err instanceof Error ? err.message : String(err)}`,
            );
          }
          if (!openedDetail) openedDetail = detail;
        } else if (!openedDetail && peerSim >= 0.82) {
          openedDetail = detail;
        }

        // Enter store for a stable shop:name key. Share sec_author_id often collides
        // across shops; name-based ids from the store front are preferred for uniqueness.
        if (peerSim >= 0.55 && (!detail.shopName || !detail.shopId || detail.shopId.startsWith("secuid:"))) {
          const viaStore = await resolveShopViaEnterStore(driver);
          if (viaStore) {
            const preferName = !detail.shopId || detail.shopId.startsWith("secuid:");
            detail = {
              ...detail,
              shopName: viaStore.shopName || detail.shopName,
              shopId: preferName ? viaStore.shopId : detail.shopId,
            };
            warnings.push(
              preferName
                ? `live_shop_via_enter_store:${viaStore.shopName}`
                : `live_shop_name_via_enter_store:${viaStore.shopName}`,
            );
          }
        }

        const shopId = detail.shopId ?? "";
        const shopName = detail.shopName ?? "";
        // Prefer new shops, but never drop a high-similarity title match.
        if (
          shopId &&
          seenShops.has(shopId) &&
          peerSim < 0.82 &&
          seenShops.size < maxPeers &&
          peersOpened < maxPeers
        ) {
          await returnToSearch(driver);
          if (results.length > 0) continue;
        }
        if (shopId) seenShops.add(shopId);

        results.push({
          productId,
          shopId,
          shopName,
          title,
          priceFen: detail.priceFen,
          shareUrl,
          queryLayer: queries[0]?.layer ?? 1,
          evidenceId: `ev-live-peer-${randomUUID().slice(0, 8)}`,
        });

        await returnToSearch(driver);
      }

      if (!results.length) {
        warnings.push("live_product_detail_not_opened");
        return { queries, results: [], warnings, openedDetail, openedIdentity };
      }
      warnings.push(`live_peers_opened:${peersOpened}`);
      warnings.push(`live_shops_observed:${seenShops.size}`);
      if (seenShops.size < 2) warnings.push("live_peer_shops_insufficient");

      return { queries, results, warnings, openedDetail, openedIdentity };
    } finally {
      await driver.deleteSession().catch(() => {});
    }
  }

  const results = searchFixtureResults(
    opts.candidateId,
    queries,
    opts.maxResults,
    opts.title,
  );
  return { queries, results, warnings };
}

async function collectSearchCards(
  driver: Awaited<ReturnType<typeof remote>>,
  opts: { want: number; maxScrolls: number },
): Promise<ProductCardTarget[]> {
  const byBounds = new Map<string, ProductCardTarget>();
  for (let scroll = 0; scroll <= opts.maxScrolls; scroll += 1) {
    const xml = await waitForSearchResults(driver);
    for (const card of extractProductCards(xml, { maxCards: 12 })) {
      if (!byBounds.has(card.bounds)) byBounds.set(card.bounds, card);
    }
    // Also keep title-only products as soft targets when bounds parser misses.
    for (const product of parseProductsFromPageSource(xml).filter((p) => p.title)) {
      const key = `title:${product.title}`;
      if (![...byBounds.values()].some((c) => c.title === product.title)) {
        // No coordinates — skip; cards without coords cannot be opened reliably.
        void key;
      }
    }
    if (byBounds.size >= opts.want) break;
    if (scroll < opts.maxScrolls) await scrollSearchList(driver);
  }
  return [...byBounds.values()];
}

async function scrollSearchList(driver: Awaited<ReturnType<typeof remote>>): Promise<void> {
  const { width, height } = await driver.getWindowRect();
  const x = Math.round(width / 2);
  // ~15% screen (~half a waterfall row). 40% (0.72→0.32) jumps past the
  // on-screen second same-title seller (screenshot-verified 2026-07-28).
  const y1 = Math.round(height * 0.7);
  const y2 = Math.round(height * 0.55);
  try {
    await driver
      .action("pointer", { parameters: { pointerType: "touch" } })
      .move({ x, y: y1 })
      .down()
      .pause(80)
      .move({ x, y: y2, duration: 500 })
      .up()
      .perform();
  } catch {
    await driver
      .execute("mobile: swipeGesture", {
        left: Math.round(width * 0.2),
        top: Math.round(height * 0.35),
        width: Math.round(width * 0.6),
        height: Math.round(height * 0.35),
        direction: "up",
        percent: 0.35,
      })
      .catch(() => {});
  }
  await driver.pause(900).catch(() => {});
  await assertStillInDouyinApp(driver, "after_scroll_search_list");
}

async function openCardAt(
  driver: Awaited<ReturnType<typeof remote>>,
  card: ProductCardTarget,
): Promise<boolean> {
  await tapAt(driver, card.x, card.y);
  if (await waitForProductDetailActivity(driver)) return true;
  if (await tryClickListRowFallback(driver, () => {})) {
    if (await waitForProductDetailActivity(driver)) return true;
  }
  return false;
}

async function returnToSearch(driver: Awaited<ReturnType<typeof remote>>): Promise<void> {
  for (let i = 0; i < 3; i += 1) {
    const activity = await driver.getCurrentActivity().catch(() => "");
    if (/SearchResult|search_result|Search/i.test(activity) && !/ProductDetail|detail/i.test(activity)) {
      await waitForSearchResults(driver);
      return;
    }
    await pressBackKey(driver);
    await driver.pause(700).catch(() => {});
  }
  await waitForSearchResults(driver);
}

/** Search results are not detail; enter a real visible product card first. */
async function openFirstLiveResult(
  driver: Awaited<ReturnType<typeof remote>>,
  xml: string,
): Promise<boolean> {
  let currentXml = xml;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const targets = extractProductCards(currentXml, { maxCards: 6 });
    for (const target of targets) {
      await tapAt(driver, target.x, target.y);
      if (await waitForProductDetailActivity(driver)) return true;
    }
    if (await tryClickListRowFallback(driver, () => {})) {
      if (await waitForProductDetailActivity(driver)) return true;
    }
    if (attempt === 0) {
      await driver.pause(1_200).catch(() => {});
      currentXml = await waitForSearchResults(driver);
    }
  }
  return false;
}

async function tapAt(
  driver: Awaited<ReturnType<typeof remote>>,
  x: number,
  y: number,
): Promise<void> {
  try {
    await driver
      .action("pointer", { parameters: { pointerType: "touch" } })
      .move({ x, y })
      .down()
      .pause(100)
      .up()
      .perform();
    return;
  } catch {
    await driver.touchAction({ action: "tap", x, y }).catch(() => {});
  }
}

async function waitForProductDetailActivity(
  driver: Awaited<ReturnType<typeof remote>>,
): Promise<boolean> {
  for (let i = 0; i < 8; i += 1) {
    const activity = await driver.getCurrentActivity().catch(() => "");
    if (/ProductDetail|product_detail|detail/i.test(activity)) return true;
    await driver.pause(750).catch(() => {});
  }
  return false;
}

async function waitForDetailSource(
  driver: Awaited<ReturnType<typeof remote>>,
): Promise<string> {
  let source = await driver.getPageSource();
  for (let i = 0; i < 10; i += 1) {
    const parsed = parseDetailXml(source);
    if (parsed.priceFen != null || parsed.salesLower != null || parsed.shopId) {
      for (let scroll = 0; scroll < 3 && !parseDetailXml(source).shopId; scroll += 1) {
        await scrollDetailForShop(driver);
        source = await driver.getPageSource();
      }
      return source;
    }
    await driver.pause(500).catch(() => {});
    source = await driver.getPageSource();
  }
  await scrollDetailForShop(driver);
  return driver.getPageSource();
}

async function scrollDetailForShop(driver: Awaited<ReturnType<typeof remote>>): Promise<void> {
  const { width, height } = await driver.getWindowRect();
  const x = Math.round(width / 2);
  try {
    await driver
      .action("pointer", { parameters: { pointerType: "touch" } })
      .move({ x, y: Math.round(height * 0.7) })
      .down()
      .pause(60)
      .move({ x, y: Math.round(height * 0.42), duration: 350 })
      .up()
      .perform();
  } catch {
    /* ignore */
  }
  await driver.pause(700).catch(() => {});
}

async function waitForSearchResults(
  driver: Awaited<ReturnType<typeof remote>>,
): Promise<string> {
  let source = await driver.getPageSource();
  for (let i = 0; i < 10; i += 1) {
    if (
      parseProductsFromPageSource(source).some((item) => item.title) &&
      extractProductCards(source).length > 0
    ) {
      return source;
    }
    await driver.pause(500).catch(() => {});
    source = await driver.getPageSource();
  }
  return source;
}

async function firstDisplayed(driver: Awaited<ReturnType<typeof remote>>, selectors: string[]) {
  for (const selector of selectors) {
    let el;
    try {
      el = await driver.$(selector);
    } catch {
      el = null;
    }
    if (el && (await el.isDisplayed().catch(() => false))) return el;
  }
  return null;
}

async function clickOptional(
  driver: Awaited<ReturnType<typeof remote>>,
  selectors: string[],
): Promise<boolean> {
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

// Keep helper referenced for older call paths / local probes.
void openFirstLiveResult;
