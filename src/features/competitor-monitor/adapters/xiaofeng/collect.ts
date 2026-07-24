/**
 * Xiaofeng / 1688 source collect adapter (5.2–5.7).
 * Reuses Edge persistent capability without duplicating login logic.
 */
import { randomUUID } from "node:crypto";
import type { CompetitorMonitorConfig } from "../../config.js";
import type { CostEstimate, ShippingQuote, SourceOffer } from "../../domain/index.js";
import { classifySourceGrade } from "../../rules/aggregate.js";
import {
  launchXiaofengBrowser,
  navigateToXiaofengViaDoudian,
  type XiaofengBrowserSession,
} from "./capability.js";

export type XiaofengCollectResult = {
  sourceStatus: "available" | "degraded" | "unavailable";
  offers: SourceOffer[];
  similarOffers: SourceOffer[];
  shippingQuotes: ShippingQuote[];
  cost: CostEstimate | null;
  warnings: string[];
};

function fixtureOffers(candidateId: string, title: string): SourceOffer[] {
  const capturedAt = new Date().toISOString();
  const base = classifySourceGrade({
    skuExact: true,
    priceFen: 1500,
    medianPeerFen: 1990,
    freshHours: 2,
    abnormalLowPriceRatio: 0.3,
  });
  return [
    {
      schemaVersion: 1,
      offerId: `xf-${candidateId}-a`,
      candidateId,
      grade: base.grade,
    title: `1688 ${title}`,
    priceFen: 1500,
      url: "https://example.com/1688/offer-a",
      supplierName: "Fixture Supplier",
      skuLabel: "default",
      capturedAt,
    },
  ];
}

function fixtureSimilarOffers(candidateId: string): SourceOffer[] {
  return [
    {
      schemaVersion: 1,
      offerId: `xf-${candidateId}-c`,
      candidateId,
      grade: "C",
      title: "高相似候补货源",
      priceFen: 280,
      capturedAt: new Date().toISOString(),
      similarOnly: true,
    },
  ];
}

function buildCostEstimate(candidateId: string, offer: SourceOffer, freightFen: number): CostEstimate {
  const sourceFen = offer.priceFen;
  const platformFen = 40;
  const refundFen = 40;
  const lower = sourceFen + freightFen;
  const upper = lower + platformFen + refundFen;
  return {
    schemaVersion: 1,
    candidateId,
    lowerFen: lower,
    upperFen: upper,
    confidence: "medium",
    components: {
      source: { fen: sourceFen, source: "xiaofeng" },
      freight: { fen: freightFen, source: "quote_east" },
      platform: { fen: platformFen, source: "conservative" },
      refund: { fen: refundFen, source: "conservative" },
    },
    uncertain: false,
    reasonCodes: [],
  };
}

function titleTokens(value: string): string[] {
  const tokens = new Set<string>();
  for (const part of value.toLowerCase().match(/[a-z0-9]{2,}|[\u4e00-\u9fff]+/g) ?? []) {
    if (/^[a-z0-9]+$/.test(part)) {
      tokens.add(part);
      continue;
    }
    for (let index = 0; index < part.length - 1; index += 1) {
      tokens.add(part.slice(index, index + 2));
    }
  }
  return [...tokens].filter((token) => !["商品", "女装", "男装", "其他"].includes(token));
}

function fixtureShipping(offerId: string, config: CompetitorMonitorConfig): ShippingQuote[] {
  const capturedAt = new Date().toISOString();
  const freightByRegion: Record<string, number> = {
    east: 500,
    south: 600,
    southwest: 700,
  };
  return config.freightRegions.map((r) => ({
    schemaVersion: 1,
    offerId,
    region: r.id,
    freightFen: freightByRegion[r.id] ?? 800,
    capturedAt,
    adopted: r.id === "east",
  }));
}

async function collectFixture(input: {
  candidateId: string;
  title: string;
  config: CompetitorMonitorConfig;
  includeSimilar: boolean;
}): Promise<XiaofengCollectResult> {
  const offers = fixtureOffers(input.candidateId, input.title);
  const gradeA = offers.filter((o) => o.grade === "A");
  const shippingQuotes =
    gradeA.length > 0 ? fixtureShipping(gradeA[0]!.offerId, input.config) : [];
  const adopted = shippingQuotes.find((q) => q.adopted)?.freightFen ?? 0;
  const cost =
    gradeA.length > 0 ? buildCostEstimate(input.candidateId, gradeA[0]!, adopted) : null;

  return {
    sourceStatus: gradeA.length ? "available" : "degraded",
    offers,
    similarOffers: input.includeSimilar ? fixtureSimilarOffers(input.candidateId) : [],
    shippingQuotes,
    cost,
    warnings: gradeA.length ? [] : ["no_grade_a_source"],
  };
}

async function collectLive(input: {
  candidateId: string;
  title: string;
  config: CompetitorMonitorConfig;
}): Promise<XiaofengCollectResult> {
  let session: XiaofengBrowserSession | null = null;
  try {
    session = await launchXiaofengBrowser();
    const routed = await navigateToXiaofengViaDoudian(session);
    if (!routed.bound) {
      return {
        sourceStatus: "unavailable",
        offers: [],
        similarOffers: [],
        shippingQuotes: [],
        cost: null,
        warnings: ["xiaofeng_shop_binding_route_failed"],
      };
    }
    const page = routed.page;
    await page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => {});

    // The real goods table is hosted in an air.1688 iframe. Search is a
    // read-only operation; no select/import/publish controls are touched.
    let air = page.frames().find((frame) => frame.url().includes("air.1688.com"));
    for (let attempt = 0; !air && attempt < 15; attempt++) {
      await page.waitForTimeout(2_000);
      air = page.frames().find((frame) => frame.url().includes("air.1688.com"));
    }
    if (!air) {
      return {
        sourceStatus: "unavailable",
        offers: [],
        similarOffers: [],
        shippingQuotes: [],
        cost: null,
        warnings: ["xiaofeng_air_frame_missing"],
      };
    }

    const searchInput = air.locator("input[placeholder='请输入关键词']").first();
    let searchSubmitted = false;
    if (await searchInput.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await searchInput.fill(input.title.slice(0, 80), { timeout: 8_000 });
      const searchButton = air
        .getByRole("button", { name: "搜索", exact: true })
        .first();
      if (await searchButton.isVisible({ timeout: 2_000 }).catch(() => false)) {
        const clicked = await searchButton.click({ timeout: 8_000 }).then(() => true).catch(() => false);
        if (!clicked) {
          await searchInput.press("Enter").catch(() => {});
        }
        searchSubmitted = true;
      } else {
        await searchInput.press("Enter").catch(() => {});
        searchSubmitted = true;
      }
    }
    if (!searchSubmitted) {
      return {
        sourceStatus: "unavailable",
        offers: [],
        similarOffers: [],
        shippingQuotes: [],
        cost: null,
        warnings: ["xiaofeng_live_search_not_observed"],
      };
    }
    await page.waitForTimeout(4_000);

    const rows = await air.locator("a").evaluateAll((anchors) =>
      (anchors as unknown as Array<{
        href?: string;
        textContent?: string | null;
        parentElement?: { textContent?: string | null } | null;
      }>)
        .map((a) => {
          const href = a.href || "";
          const text = (a.textContent || "").replace(/\s+/g, " ").trim();
          const parent = (a.parentElement?.textContent || "").replace(/\s+/g, " ").trim();
          return { href, text, parent };
        })
        .filter((row) => /^https?:\/\/detail\.1688\.com\/offer\/\d+\.html(?:\?|$)/i.test(row.href))
        .filter((row, index, all) => all.findIndex((other) => other.href === row.href) === index)
        .slice(0, 40),
    );

    const offers: SourceOffer[] = [];
    const tokens = titleTokens(input.title);
    for (const row of rows) {
      const searchable = `${row.text} ${row.parent}`.toLowerCase();
      const matchedTokens = tokens.filter((token) => searchable.includes(token));
      const requiredMatches = tokens.length >= 3 ? 2 : 1;
      if (tokens.length > 0 && matchedTokens.length < requiredMatches) continue;
      const priceMatch = `${row.text} ${row.parent}`.match(
        /[¥￥]\s*([\d,.]+)|(?:^|\s)([\d]{1,5}(?:\.\d{1,2})?)(?:\s*元|\s*一件)/,
      );
      const priceYuan = priceMatch
        ? Number((priceMatch[1] ?? priceMatch[2])?.replace(/,/g, ""))
        : NaN;
      if (!Number.isFinite(priceYuan) || priceYuan <= 0) continue;
      const title = row.text.slice(0, 240);
      const sourceOfferId = row.href.match(/\/offer\/(\d+)/i)?.[1];
      const sourceId = sourceOfferId
        ? `xf-live-${sourceOfferId}`
        : `xf-live-${Buffer.from(row.href).toString("base64url")}`;
      offers.push({
        schemaVersion: 1,
        offerId: sourceId,
        candidateId: input.candidateId,
        grade: classifySourceGrade({
          skuExact: matchedTokens.length >= Math.max(1, Math.ceil(tokens.length / 2)),
          priceFen: Math.round(priceYuan * 100),
          medianPeerFen: null,
          freshHours: 24,
          abnormalLowPriceRatio: 0.3,
        }).grade,
        title,
        priceFen: Math.round(priceYuan * 100),
        url: row.href,
        supplierName: row.parent.slice(0, 160) || undefined,
        skuLabel: undefined,
        capturedAt: new Date().toISOString(),
      });
      if (offers.length >= 3) break;
    }

    return {
      sourceStatus: offers.length ? "available" : "degraded",
      offers,
      similarOffers: [],
      shippingQuotes: [],
      cost: null,
      warnings: offers.length ? ["xiaofeng_live_cost_not_observed"] : ["xiaofeng_live_no_offer_rows"],
    };
  } catch (err) {
    return {
      sourceStatus: "unavailable",
      offers: [],
      similarOffers: [],
      shippingQuotes: [],
      cost: null,
      warnings: [
        `xiaofeng_unavailable:${err instanceof Error ? err.message.slice(0, 80) : "unknown"}`,
      ],
    };
  } finally {
    await session?.close().catch(() => {});
  }
}

export async function collectXiaofengSources(opts: {
  candidateId: string;
  title: string;
  config: CompetitorMonitorConfig;
  mode?: "fixture" | "live" | "unavailable";
  includeSimilar?: boolean;
}): Promise<XiaofengCollectResult> {
  const mode = opts.mode ?? resolveXiaofengMode();
  if (mode === "unavailable") {
    return {
      sourceStatus: "unavailable",
      offers: [],
      similarOffers: [],
      shippingQuotes: [],
      cost: null,
      warnings: ["xiaofeng_unavailable"],
    };
  }
  if (mode === "live") return collectLive(opts);
  return collectFixture({
    ...opts,
    includeSimilar: opts.includeSimilar ?? true,
  });
}

export function resolveXiaofengMode(): "fixture" | "live" | "unavailable" {
  const env = (process.env.COMPETITOR_MONITOR_XIAOFENG_MODE ?? "").trim().toLowerCase();
  if (env === "live") return "live";
  if (env === "unavailable") return "unavailable";
  if (process.env.COMPETITOR_MONITOR_XIAOFENG_FIXTURE === "1") return "fixture";
  return "fixture";
}

export function makeUnavailableCost(candidateId: string, reason: string): CostEstimate {
  return {
    schemaVersion: 1,
    candidateId,
    lowerFen: null,
    upperFen: null,
    confidence: "none",
    components: {},
    uncertain: true,
    reasonCodes: [reason],
  };
}

export function offerEvidenceId(): string {
  return `ev-xf-${randomUUID().slice(0, 8)}`;
}
