/**
 * Browser-backed Compass collect: navigate 商品卡榜 and capture product_card_hot_v2 JSON.
 * Prefer this over raw fetch when a_bogus / msToken signing is required.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, type Page } from "playwright";
import { appConfig } from "../../../../utils/config.js";
import { launchEdgePersistentContext } from "../../../../utils/edge-persistent.js";
import {
  COMPASS_BASE_URL_DEFAULT,
  COMPASS_PRODUCT_RANK_DEFAULT_QUERY,
  COMPASS_PAGES,
  type CompassWindowKey,
} from "./contract.js";
import { parseRankRows, parseSearchTerms, parseOwnShopMetrics } from "./parse.js";

export type BrowserCaptureResult = {
  ok: boolean;
  rankPayload: unknown | null;
  rankPayloads: Partial<Record<CompassWindowKey, unknown>>;
  searchPayload: unknown | null;
  ownPayload: unknown | null;
  warnings: string[];
  pageTitles: string[];
};

function matchesApi(url: string, needles: string[]): boolean {
  const lower = url.toLowerCase();
  return needles.some((n) => lower.includes(n.toLowerCase()));
}

function compassRankRetryDelayMs(): number {
  const raw = Number(process.env.COMPETITOR_MONITOR_COMPASS_RANK_RETRY_DELAY_MS);
  if (!Number.isFinite(raw)) return 30_000;
  return Math.min(Math.max(Math.floor(raw), 1_000), 300_000);
}

async function waitForCompassRankCooldown(lastRequestAt: number | null): Promise<void> {
  if (lastRequestAt === null) return;
  const remaining = compassRankRetryDelayMs() - (Date.now() - lastRequestAt);
  if (remaining > 0) await new Promise<void>((resolve) => setTimeout(resolve, remaining));
}

async function waitForJson(
  page: Page,
  needles: string[],
  timeoutMs: number,
): Promise<unknown | null> {
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        resolve(null);
      }
    }, timeoutMs);

    const onResponse = async (res: import("playwright").Response) => {
      try {
        if (done) return;
        const req = res.request();
        const rt = req.resourceType();
        if (rt !== "xhr" && rt !== "fetch") return;
        if (!matchesApi(res.url(), needles)) return;
        const ct = res.headers()["content-type"] ?? "";
        if (!ct.includes("json") && !ct.includes("javascript")) return;
        const json = await res.json();
        if (
          json &&
          typeof json === "object" &&
          "code" in json &&
          Number((json as { code?: unknown }).code) === 11001
        ) {
          return;
        }
        done = true;
        clearTimeout(timer);
        page.off("response", onResponse);
        resolve(json);
      } catch {
        /* keep waiting */
      }
    };
    page.on("response", onResponse);
  });
}

const WINDOW_LABELS: Record<CompassWindowKey, string[]> = {
  "1d": ["近1天", "近 1 天"],
  "7d": ["近7天", "近 7 天"],
  "30d": ["近30天", "近 30 天"],
};

const CORRECT_WINDOW_LABELS: Record<CompassWindowKey, string[]> = {
  "1d": ["近1天", "近 1 天"],
  "7d": ["近7天", "近 7 天"],
  "30d": ["近30天", "近 30 天"],
};

async function selectRankWindow(page: Page, window: CompassWindowKey): Promise<boolean> {
  const labels = CORRECT_WINDOW_LABELS[window];
  for (const label of labels) {
    const textExact = page.getByText(label, { exact: true }).first();
    if ((await textExact.count().catch(() => 0)) > 0) {
      await textExact.click({ timeout: 5_000, force: true });
      return true;
    }
    const exact = page
      .locator("button:visible, [role='button']:visible, a:visible, li:visible, div:visible")
      .filter({ hasText: new RegExp(`^\\s*${label}\\s*$`) })
      .last();
    if (await exact.isVisible({ timeout: 800 }).catch(() => false)) {
      await exact.click({ timeout: 5_000 });
      return true;
    }
  }

  const dayCount = window === "30d" ? 30 : Number(window.slice(0, -1));
  const compact = page
    .locator("button, [role='button'], a, li")
    .filter({ hasText: new RegExp(`近\\s*${dayCount}\\s*天`) })
    .last();
  if (await compact.isVisible({ timeout: 1_000 }).catch(() => false)) {
    await compact.click({ timeout: 5_000 });
    return true;
  }

  // 30d may be hidden behind the ellipsis menu on narrower layouts.
  if (window === "30d") {
    const more = page.getByText("...", { exact: true }).last();
    if (await more.isVisible({ timeout: 800 }).catch(() => false)) {
      await more.click({ timeout: 5_000 }).catch(() => {});
      for (const label of labels) {
        const item = page.getByText(label, { exact: true }).last();
        if (await item.isVisible({ timeout: 1_500 }).catch(() => false)) {
          await item.click({ timeout: 5_000 });
          return true;
        }
      }
    }
  }
  return false;
}

export async function captureCompassViaBrowser(opts?: {
  baseUrl?: string;
  storageStatePath?: string;
  evidenceDir?: string;
  windows?: CompassWindowKey[];
  categoryIds?: string[];
}): Promise<BrowserCaptureResult> {
  const base = opts?.baseUrl ?? COMPASS_BASE_URL_DEFAULT;
  const storage = opts?.storageStatePath ?? appConfig.storageStatePath;
  const warnings: string[] = [];
  const pageTitles: string[] = [];

  if (!fs.existsSync(storage)) {
    return {
      ok: false,
      rankPayload: null,
      rankPayloads: {},
      searchPayload: null,
      ownPayload: null,
      warnings: ["storage_state_missing"],
      pageTitles,
    };
  }

  const useEdgeProfile = ["1", "true", "yes"].includes(
    (process.env.COMPETITOR_MONITOR_COMPASS_EDGE_PROFILE ?? "").trim().toLowerCase(),
  );
  const persistent = useEdgeProfile ? await launchEdgePersistentContext() : null;
  const browser = persistent ? null : await chromium.launch({ headless: !appConfig.headed });
  try {
    const context = persistent?.context ?? (await browser!.newContext({
      storageState: storage,
      locale: "zh-CN",
    }));
    const page = persistent?.page ?? (await context.newPage());

    // The first rank request is emitted during page bootstrap. Installing the
    // listener only after goto misses the successful response and leaves only
    // the later rate-limit (11001) responses from UI clicks.
    const earlyRankByWindow: Partial<Record<CompassWindowKey, unknown>> = {};
    const earlyRankMeta: Array<{ dateType: string | null; beginDate: string | null; endDate: string | null; classifiedWindow: CompassWindowKey | null }> = [];
    let earlyRankFallback: unknown | null = null;
    const classifyResponseWindow = (url: string): CompassWindowKey | null => {
      try {
        const params = new URL(url).searchParams;
        const type = params.get("date_type");
        if (type === "1" || type === "1d") return "1d";
        if (type === "7" || type === "7d") return "7d";
        if (type === "30" || type === "30d") return "30d";
        const begin = Date.parse(params.get("begin_date") ?? "");
        const end = Date.parse(params.get("end_date") ?? "");
        if (!Number.isFinite(begin) || !Number.isFinite(end)) return null;
        const days = Math.round((end - begin) / 86_400_000) + 1;
        return days <= 1 ? "1d" : days <= 7 ? "7d" : days <= 30 ? "30d" : null;
      } catch {
        return null;
      }
    };
    const onEarlyRankResponse = async (response: import("playwright").Response) => {
      try {
        if (!matchesApi(response.url(), ["product_card_hot_v2"])) return;
        const requestType = response.request().resourceType();
        if (requestType !== "xhr" && requestType !== "fetch") return;
        const contentType = response.headers()["content-type"] ?? "";
        if (!contentType.includes("json") && !contentType.includes("javascript")) return;
        const payload = await response.json();
        if (
          payload &&
          typeof payload === "object" &&
          Number((payload as { code?: unknown }).code) === 11001
        ) return;
        const window = classifyResponseWindow(response.url());
        const query = new URL(response.url()).searchParams;
        earlyRankMeta.push({
          dateType: query.get("date_type"),
          beginDate: query.get("begin_date"),
          endDate: query.get("end_date"),
          classifiedWindow: window,
        });
        earlyRankFallback ??= payload;
        if (window && !earlyRankByWindow[window]) earlyRankByWindow[window] = payload;
      } catch {
        // A response can be closed while the SPA navigates; keep observing.
      }
    };
    page.on("response", onEarlyRankResponse);

    const categoryIds = opts?.categoryIds?.length
      ? opts.categoryIds
      : COMPASS_PRODUCT_RANK_DEFAULT_QUERY.cate_id.split(",");
    const rankUrl = new URL(`${base}${COMPASS_PAGES.productRank}`);
    rankUrl.searchParams.set("cate_id", categoryIds.join(","));
    rankUrl.searchParams.set("rank_type", COMPASS_PRODUCT_RANK_DEFAULT_QUERY.rank_type);
    rankUrl.searchParams.set("date_type", "1");
    rankUrl.searchParams.set("from", "sy");
    rankUrl.searchParams.set("from_page", "/shop");
    await page.goto(rankUrl.toString(), {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    pageTitles.push(await page.title());
    await page.waitForTimeout(4_000);
    page.off("response", onEarlyRankResponse);
    // Compass rate-limits repeated rank requests. Keep a cooldown between
    // bootstrap traffic, window clicks, retries, and the next time window.
    let lastRankRequestAt: number | null = Date.now();
    const captureRankWindow = async (window: CompassWindowKey): Promise<unknown | null> => {
      for (let attempt = 0; attempt < 3; attempt++) {
        await waitForCompassRankCooldown(lastRankRequestAt);
        const rankWait = waitForJson(page, ["product_card_hot_v2"], 8_000);
        if (!(await selectRankWindow(page, window))) {
          if (attempt === 0) warnings.push(`rank_${window}_control_missing`);
          return null;
        }
        lastRankRequestAt = Date.now();
        const payload = await rankWait;
        if (payload) return payload;
      }
      return null;
    };
    const rankPayload = await captureRankWindow("1d");
    if (!rankPayload) warnings.push("rank_xhr_timeout");

    // Capture each requested time window from the live UI. Do not reuse a
    // different window's payload: doing so creates a plausible-looking but
    // semantically false daily report.
    const rankByWindow: Partial<Record<CompassWindowKey, unknown>> = { ...earlyRankByWindow };
    // Compass currently boots on the visible 7-day tab. Keep that real
    // bootstrap response when its date parameters are absent/unusual; never
    // relabel it as 1d.
    if (!rankByWindow["7d"] && earlyRankFallback) rankByWindow["7d"] = earlyRankFallback;
    if (rankPayload) rankByWindow["1d"] = rankPayload;
    for (const window of (opts?.windows ?? ["1d", "7d", "30d"])) {
      if (window === "1d") continue;
      if (rankByWindow[window]) continue;
      const payload = await captureRankWindow(window);
      if (payload) rankByWindow[window] = payload;
      else if (!warnings.includes(`rank_${window}_control_missing`)) {
        warnings.push(`rank_${window}_xhr_timeout`);
      }
    }

    const searchWait = waitForJson(
      page,
      ["industry_words/compass_rank", "industry_words"],
      20_000,
    );
    await page.goto(`${base}${COMPASS_PAGES.drainageTerms}`, {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    pageTitles.push(await page.title());
    const searchPayload = await searchWait;
    if (!searchPayload) warnings.push("search_xhr_timeout");

    const ownWait = waitForJson(page, ["product/product/product_list"], 20_000);
    await page.goto(`${base}${COMPASS_PAGES.ownProductList}`, {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    pageTitles.push(await page.title());
    const ownPayload = await ownWait;
    if (!ownPayload) warnings.push("own_xhr_timeout");

    if (opts?.evidenceDir) {
      await fs.promises.mkdir(opts.evidenceDir, { recursive: true });
      const redact = (v: unknown) =>
        JSON.parse(
          JSON.stringify(v, (k, val) =>
            /cookie|token|auth|password|secret|csrf|msToken|a_bogus|verifyFp/i.test(k)
              ? "[REDACTED]"
              : val,
          ),
        );
      if (rankPayload) {
        const rows = parseRankRows(rankPayload).slice(0, 5);
        await fs.promises.writeFile(
          path.join(opts.evidenceDir, "browser-rank-sample.json"),
          JSON.stringify({ rowCount: parseRankRows(rankPayload).length, rows }, null, 2),
          "utf8",
        );
        await fs.promises.writeFile(
          path.join(opts.evidenceDir, "browser-rank-raw-redacted.json"),
          JSON.stringify(redact(rankPayload), null, 2),
          "utf8",
        );
      }
      if (searchPayload) {
        await fs.promises.writeFile(
          path.join(opts.evidenceDir, "browser-search-sample.json"),
          JSON.stringify(parseSearchTerms(searchPayload, "7d").slice(0, 10), null, 2),
          "utf8",
        );
      }
      if (ownPayload) {
        await fs.promises.writeFile(
          path.join(opts.evidenceDir, "browser-own-sample.json"),
          JSON.stringify(parseOwnShopMetrics(ownPayload, "1d").slice(0, 5), null, 2),
          "utf8",
        );
      }
      await fs.promises.writeFile(
        path.join(opts.evidenceDir, "browser-rank-window-debug.json"),
        JSON.stringify(earlyRankMeta, null, 2),
        "utf8",
      );
    }

    await context.close();
    return {
      ok: Boolean(rankPayload),
      rankPayload: rankByWindow["1d"] ?? null,
      rankPayloads: rankByWindow,
      searchPayload,
      ownPayload,
      warnings,
      pageTitles,
    };
  } finally {
    await browser?.close();
  }
}
