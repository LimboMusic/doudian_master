/**
 * Probe 电商罗盘 pages with Playwright storage-state; capture XHR URL patterns
 * and redacted field inventories (no cookies/tokens).
 *
 * Usage:
 *   npx tsx scripts/probe-compass-rank.ts
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { appConfig } from "../src/utils/config.ts";
import {
  COMPASS_BASE_URL_DEFAULT,
  COMPASS_PAGES,
  DEFAULT_COMPASS_ENDPOINT_CONTRACT,
  COMPASS_CONTRACT_VERSION,
} from "../src/features/competitor-monitor/adapters/compass/contract.ts";

const OUT = path.resolve(".data/competitor-monitor/evidence/compass-probe");
const SUMMARY = path.join(OUT, "probe-summary.json");
const CONTRACT_OUT = path.join(OUT, "contract-discovered.json");
const BASE = process.env.COMPASS_BASE_URL?.trim() || COMPASS_BASE_URL_DEFAULT;

function redactUrl(u: string): string {
  try {
    const url = new URL(u);
    const keys = [...url.searchParams.keys()];
    url.search = "";
    for (const k of keys) url.searchParams.set(k, "REDACTED");
    return url.toString();
  } catch {
    return "invalid-url";
  }
}

function topKeys(obj: unknown, depth = 0): string[] {
  if (!obj || typeof obj !== "object" || depth > 2) return [];
  if (Array.isArray(obj)) {
    return obj[0] ? topKeys(obj[0], depth + 1) : [];
  }
  const keys = Object.keys(obj as object);
  const nested = keys.flatMap((k) => {
    const v = (obj as Record<string, unknown>)[k];
    if (v && typeof v === "object") {
      return topKeys(v, depth + 1).map((n) => `${k}.${n}`);
    }
    return [];
  });
  return [...keys, ...nested].slice(0, 80);
}

async function main(): Promise<void> {
  fs.mkdirSync(OUT, { recursive: true });
  if (!fs.existsSync(appConfig.storageStatePath)) {
    console.error("[probe-compass] missing storage-state:", appConfig.storageStatePath);
    process.exitCode = 1;
    return;
  }

  const captured: Array<{
    urlRedacted: string;
    method: string;
    status: number;
    contentType: string;
    fieldKeys: string[];
    page: string;
    pathname?: string;
  }> = [];
  const bodySamples: Record<string, unknown> = {};

  const browser = await chromium.launch({ headless: !appConfig.headed });
  const context = await browser.newContext({
    storageState: appConfig.storageStatePath,
    locale: "zh-CN",
  });
  const page = await context.newPage();

  page.on("response", async (res) => {
    try {
      const req = res.request();
      const rt = req.resourceType();
      if (rt !== "xhr" && rt !== "fetch") return;
      const ct = res.headers()["content-type"] ?? "";
      if (!ct.includes("json") && !ct.includes("javascript")) return;
      let json: unknown = null;
      try {
        json = await res.json();
      } catch {
        return;
      }
      const pageUrl = page.url();
      const which = pageUrl.includes("product-rank")
        ? "product-rank"
        : pageUrl.includes("drainage")
          ? "drainage-terms"
          : pageUrl.includes("product-list")
            ? "product-list"
            : "other";
      let pathname = "";
      try {
        pathname = new URL(res.url()).pathname;
      } catch {
        /* ignore */
      }
      captured.push({
        urlRedacted: redactUrl(res.url()),
        method: req.method(),
        status: res.status(),
        contentType: ct,
        fieldKeys: topKeys(json),
        page: which,
        pathname,
      });

      const keep =
        /market_hot_sale|price_bin|industry_words|compass_rank|product\/product\/product_list|product_list/i.test(
          pathname,
        );
      if (keep && (!bodySamples[pathname] || (bodySamples[pathname] as { code?: unknown })?.code === 11001)) {
        const redacted = JSON.parse(
          JSON.stringify(json, (k, v) =>
            /cookie|token|auth|password|secret|csrf|msToken|a_bogus|verifyFp/i.test(k)
              ? "[REDACTED]"
              : v,
          ),
        ) as unknown;
        // Cap list size
        const root = redacted as Record<string, unknown>;
        const data = root?.data as Record<string, unknown> | undefined;
        if (data && Array.isArray(data.data_result)) {
          data.data_result = data.data_result.slice(0, 3);
        }
        if (data && Array.isArray(data.list)) {
          data.list = data.list.slice(0, 3);
        }
        bodySamples[pathname] = redacted;
      }
    } catch {
      /* ignore */
    }
  });

  const targets = [
    { name: "product-rank", path: COMPASS_PAGES.productRank },
    { name: "drainage-terms", path: COMPASS_PAGES.drainageTerms },
    { name: "product-list", path: COMPASS_PAGES.ownProductList },
  ];

  const pageResults: Array<{
    name: string;
    finalUrl: string;
    title: string;
    loginWall: boolean;
    is404: boolean;
  }> = [];

  for (const t of targets) {
    const url = `${BASE}${t.path}`;
    console.log("[probe-compass] navigate", url);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForTimeout(10_000);
    const finalUrl = page.url();
    const title = await page.title();
    const bodyText = await page.locator("body").innerText().catch(() => "");
    const loginWall =
      /login|passport|sso/i.test(finalUrl) ||
      (await page.locator("text=请登录").count().catch(() => 0)) > 0;
    const is404 = /404/.test(bodyText);
    pageResults.push({
      name: t.name,
      finalUrl: redactUrl(finalUrl),
      title,
      loginWall,
      is404,
    });
    await page.screenshot({
      path: path.join(OUT, `${t.name}.png`),
      fullPage: false,
    });
  }

  await browser.close();

  const byUrl = new Map<string, (typeof captured)[0]>();
  for (const c of captured) {
    if (!byUrl.has(c.urlRedacted)) byUrl.set(c.urlRedacted, c);
  }
  const unique = [...byUrl.values()];

  const productRankUrls = unique
    .filter((c) => c.page === "product-rank")
    .map((c) => c.urlRedacted);
  const searchUrls = unique
    .filter((c) => c.page === "drainage-terms")
    .map((c) => c.urlRedacted);
  const ownUrls = unique.filter((c) => c.page === "product-list").map((c) => c.urlRedacted);

  const pathHint = (u: string) => {
    try {
      return new URL(u).pathname.split("/").filter(Boolean).slice(-3).join("/");
    } catch {
      return "";
    }
  };

  const discovered = {
    ...DEFAULT_COMPASS_ENDPOINT_CONTRACT,
    contractVersion: COMPASS_CONTRACT_VERSION,
    updatedAt: new Date().toISOString(),
    baseUrl: BASE,
    productRankUrlIncludes: [
      ...new Set([
        ...DEFAULT_COMPASS_ENDPOINT_CONTRACT.productRankUrlIncludes,
        ...productRankUrls.map(pathHint).filter(Boolean),
      ]),
    ],
    searchTermsUrlIncludes: [
      ...new Set([
        ...DEFAULT_COMPASS_ENDPOINT_CONTRACT.searchTermsUrlIncludes,
        ...searchUrls.map(pathHint).filter(Boolean),
      ]),
    ],
    ownShopUrlIncludes: [
      ...new Set([
        ...DEFAULT_COMPASS_ENDPOINT_CONTRACT.ownShopUrlIncludes,
        ...ownUrls.map(pathHint).filter(Boolean),
      ]),
    ],
    notes: [
      ...DEFAULT_COMPASS_ENDPOINT_CONTRACT.notes,
      `Probe base=${BASE}; captured ${unique.length} unique JSON XHR/fetch responses.`,
      `Login walls: ${pageResults.filter((p) => p.loginWall).map((p) => p.name).join(",") || "none"}`,
      `404: ${pageResults.filter((p) => p.is404).map((p) => p.name).join(",") || "none"}`,
    ],
  };

  const summary = {
    probedAt: new Date().toISOString(),
    baseUrl: BASE,
    contractVersion: COMPASS_CONTRACT_VERSION,
    pageResults,
    xhrCount: unique.length,
    xhrSample: unique.slice(0, 40),
    fieldInventory: {
      productRank: [
        ...new Set(
          unique.filter((c) => c.page === "product-rank").flatMap((c) => c.fieldKeys),
        ),
      ],
      searchTerms: [
        ...new Set(
          unique.filter((c) => c.page === "drainage-terms").flatMap((c) => c.fieldKeys),
        ),
      ],
      ownShop: [
        ...new Set(unique.filter((c) => c.page === "product-list").flatMap((c) => c.fieldKeys)),
      ],
    },
  };

  fs.writeFileSync(SUMMARY, JSON.stringify(summary, null, 2), "utf8");
  fs.writeFileSync(CONTRACT_OUT, JSON.stringify(discovered, null, 2), "utf8");
  fs.writeFileSync(
    path.join(OUT, "xhr-all.json"),
    JSON.stringify(unique, null, 2),
    "utf8",
  );
  fs.writeFileSync(
    path.join(OUT, "body-samples-redacted.json"),
    JSON.stringify(bodySamples, null, 2),
    "utf8",
  );
  console.log("[probe-compass] wrote", SUMMARY);
  console.log("[probe-compass] wrote", CONTRACT_OUT);
  console.log(
    "[probe-compass] xhr=",
    unique.length,
    "bodySamples=",
    Object.keys(bodySamples).length,
    "loginWalls=",
    pageResults.filter((p) => p.loginWall).length,
  );
}

main().catch((e) => {
  console.error("[probe-compass] failed:", e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
