/**
 * Minimal Compass adapter: rank / search terms / own-shop metrics.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { shanghaiReportDate } from "../../../../operations/runtime/time.js";
import type { ProductSnapshot } from "../../domain/index.js";
import { loadCompassCredential, resolveCompassCredentialPath } from "./credentials.js";
import {
  compassFetch,
  loadContract,
  windowQueryParams,
  type CompassHttpResult,
} from "./client.js";
import { COMPASS_PAGES, type CompassWindowKey } from "./contract.js";
import {
  parseOwnShopMetrics,
  parseRankRows,
  parseSearchTerms,
  rankRowToSnapshot,
  type CompassSourceStatus,
  type ParsedOwnShopMetric,
  type ParsedRankRow,
  type ParsedSearchTerm,
} from "./parse.js";
import { upsertFormalSnapshot, getFormalHistory } from "./formal-snapshots.js";
import { captureCompassViaBrowser } from "./browser-collect.js";
import { COMPASS_BASE_URL_DEFAULT } from "./contract.js";
import { loadCompetitorMonitorConfig } from "../../config.js";

export type CompassCollectEvidence = {
  evidenceId: string;
  kind: "product_rank" | "search_terms" | "own_shop";
  window: CompassWindowKey;
  capturedAt: string;
  /** Relative path under run evidence or shared probe dir */
  redactedPath?: string;
  requestUrlRedacted?: string;
  httpStatus?: number;
};

export type CompassCandidateSummary = {
  productId: string;
  title: string;
  formalHistoryCount: number;
  rank?: number | null;
};

export type CompassAdapterResult = {
  sourceStatus: CompassSourceStatus;
  windows: Partial<Record<CompassWindowKey, ParsedRankRow[]>>;
  searchTerms7d: ParsedSearchTerm[];
  ownShop: ParsedOwnShopMetric[];
  snapshots: ProductSnapshot[];
  evidence: CompassCollectEvidence[];
  warnings: string[];
  /** Top rank candidate (first in candidates list) */
  primaryCandidate?: CompassCandidateSummary;
  /** Up to maxDeepCandidates from 1d rank (3.6 / 6.4) */
  candidates?: CompassCandidateSummary[];
};

function redactUrl(url: string): string {
  try {
    const u = new URL(url);
    // drop sensitive query values but keep keys
    const keys = [...u.searchParams.keys()];
    u.search = "";
    for (const k of keys) u.searchParams.set(k, "REDACTED");
    return u.toString();
  } catch {
    return "redacted-url";
  }
}

function redactJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.slice(0, 50).map(redactJson);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (/cookie|token|auth|password|secret|csrf/i.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = redactJson(v);
      }
    }
    return out;
  }
  return value;
}

async function writeRedactedEvidence(
  dir: string,
  name: string,
  payload: unknown,
): Promise<string> {
  await fs.promises.mkdir(dir, { recursive: true });
  const file = path.join(dir, name);
  await fs.promises.writeFile(file, JSON.stringify(redactJson(payload), null, 2), "utf8");
  return file;
}

async function fetchOrFixture(opts: {
  kind: "product_rank" | "search_terms" | "own_shop";
  window: CompassWindowKey;
  credentialPath: string;
  fixtureDir?: string;
}): Promise<{ result: CompassHttpResult | null; fromFixture: boolean; fixturePayload?: unknown }> {
  const fixtureName =
    opts.kind === "product_rank"
      ? `rank-${opts.window}.json`
      : opts.kind === "search_terms"
        ? `search-${opts.window}.json`
        : `own-${opts.window}.json`;
  const fixturePath = path.join(
    opts.fixtureDir ?? path.resolve(process.cwd(), "tests/competitor-monitor/fixtures/compass"),
    fixtureName,
  );

  try {
    const bundle = await loadCompassCredential(opts.credentialPath);
    const page =
      opts.kind === "product_rank"
        ? COMPASS_PAGES.productRank
        : opts.kind === "search_terms"
          ? COMPASS_PAGES.drainageTerms
          : COMPASS_PAGES.ownProductList;
    const result = await compassFetch(bundle, {
      pathOrUrl: page,
      query: windowQueryParams(opts.window),
    });
    if (result.authFailure) {
      return { result, fromFixture: false };
    }
    // Prefer JSON body; if HTML only, fall through to fixture for structural parse in offline/dev
    if (result.json) return { result, fromFixture: false };
  } catch {
    // fall through to fixture
  }

  if (fs.existsSync(fixturePath)) {
    const payload = JSON.parse(await fs.promises.readFile(fixturePath, "utf8")) as unknown;
    return {
      result: null,
      fromFixture: true,
      fixturePayload: payload,
    };
  }
  return { result: null, fromFixture: false };
}

/**
 * Collect minimal Compass signals for one deep-dive candidate (Top of rank 1d).
 */
export async function collectCompassCandidate(opts?: {
  credentialPath?: string;
  reportDate?: string;
  evidenceDir?: string;
  fixtureDir?: string;
  /** Force fixture-only (no network) — for tests / offline live-path simulation */
  fixtureOnly?: boolean;
  maxRankWindows?: CompassWindowKey[];
  /** Max 1d rank rows to formal-snapshot (default 1) */
  maxCandidates?: number;
}): Promise<CompassAdapterResult> {
  const credentialPath = opts?.credentialPath ?? resolveCompassCredentialPath();
  const reportDate = opts?.reportDate ?? shanghaiReportDate();
  const capturedAt = new Date().toISOString();
  const evidenceDir =
    opts?.evidenceDir ??
    path.resolve(process.cwd(), ".data", "competitor-monitor", "evidence", "compass-live");
  const windows: CompassWindowKey[] = opts?.maxRankWindows ?? ["1d", "7d", "30d"];
  const contract = loadContract();
  const evidence: CompassCollectEvidence[] = [];
  const warnings: string[] = [];
  const rankByWindow: Partial<Record<CompassWindowKey, ParsedRankRow[]>> = {};
  let sourceStatus: CompassSourceStatus = "available";

  // Prefer browser capture for live (anti-bot signed XHR); fixtureOnly skips network.
  let browserRank: unknown | null = null;
  let browserRanks: Partial<Record<CompassWindowKey, unknown>> = {};
  let browserSearch: unknown | null = null;
  let browserOwn: unknown | null = null;
  if (!opts?.fixtureOnly) {
    try {
      const browser = await captureCompassViaBrowser({
        baseUrl: COMPASS_BASE_URL_DEFAULT,
        evidenceDir,
        categoryIds: loadCompetitorMonitorConfig().categoryIds,
      });
      warnings.push(...browser.warnings.map((w) => `browser_${w}`));
      browserRank = browser.rankPayload;
      browserRanks = browser.rankPayloads;
      browserSearch = browser.searchPayload;
      browserOwn = browser.ownPayload;
      if (!browser.ok) {
        sourceStatus = "degraded";
        warnings.push("browser_collect_incomplete");
      }
    } catch (e) {
      warnings.push(`browser_collect_error:${e instanceof Error ? e.message.slice(0, 80) : "unknown"}`);
      sourceStatus = "degraded";
    }
  }

  if (opts?.fixtureOnly) {
    sourceStatus = "available";
  }

  for (const w of windows) {
    if (opts?.fixtureOnly) {
      const fixturePath = path.join(
        opts.fixtureDir ??
          path.resolve(process.cwd(), "tests/competitor-monitor/fixtures/compass"),
        `rank-${w}.json`,
      );
      if (!fs.existsSync(fixturePath)) {
        warnings.push(`fixture_missing_rank_${w}`);
        continue;
      }
      const payload = JSON.parse(await fs.promises.readFile(fixturePath, "utf8")) as unknown;
      const rows = parseRankRows(payload);
      rankByWindow[w] = rows;
      const evidenceId = `ev-rank-${w}-${createHash("sha256").update(JSON.stringify(redactJson(payload))).digest("hex").slice(0, 12)}`;
      const redactedPath = await writeRedactedEvidence(evidenceDir, `${evidenceId}.json`, {
        contractVersion: contract.contractVersion,
        window: w,
        rowCount: rows.length,
        sampleKeys: rows[0]?.rawKeys ?? [],
        rows: rows.slice(0, 5),
      });
      evidence.push({
        evidenceId,
        kind: "product_rank",
        window: w,
        capturedAt,
        redactedPath,
      });
      continue;
    }

    // Live: only accept a payload captured after selecting this exact window.
    const browserWindowPayload = browserRanks[w] ?? (w === "1d" ? browserRank : null);
    if (browserWindowPayload) {
      const rows = parseRankRows(browserWindowPayload);
      rankByWindow[w] = rows;
      const evidenceId = `ev-rank-${w}-${randomUUID().slice(0, 8)}`;
      const redactedPath = await writeRedactedEvidence(evidenceDir, `${evidenceId}.json`, {
        contractVersion: contract.contractVersion,
        window: w,
        rowCount: rows.length,
        sampleKeys: rows[0]?.rawKeys ?? [],
        rows: rows.slice(0, 5),
        source: "browser_xhr_window",
      });
      evidence.push({
        evidenceId,
        kind: "product_rank",
        window: w,
        capturedAt,
        redactedPath,
      });
      continue;
    }

    const { result, fromFixture, fixturePayload } = await fetchOrFixture({
      kind: "product_rank",
      window: w,
      credentialPath,
      fixtureDir: opts?.fixtureDir,
    });

    if (result?.authFailure) {
      sourceStatus = "credential_expired";
      warnings.push("compass_credential_expired");
      break;
    }

    const payload = result?.json ?? fixturePayload;
    if (!payload) {
      warnings.push(`rank_${w}_empty`);
      if (sourceStatus === "available") sourceStatus = "degraded";
      continue;
    }
    if (fromFixture) {
      // Live runs must never silently import test data. Fixture mode is
      // explicit at the workflow boundary; here a missing live window is a
      // degraded source and remains absent from the report.
      warnings.push(`rank_${w}_live_missing`);
      if (!opts?.fixtureOnly) {
        if (sourceStatus === "available") sourceStatus = "degraded";
        continue;
      }
      warnings.push(`rank_${w}_from_fixture`);
    }
    const rows = parseRankRows(payload);
    rankByWindow[w] = rows;
    const evidenceId = `ev-rank-${w}-${randomUUID().slice(0, 8)}`;
    const redactedPath = await writeRedactedEvidence(evidenceDir, `${evidenceId}.json`, {
      contractVersion: contract.contractVersion,
      window: w,
      rowCount: rows.length,
      requestUrl: result ? redactUrl(result.url) : "fixture",
      httpStatus: result?.status,
      sampleKeys: rows[0]?.rawKeys ?? [],
      rows: rows.slice(0, 5),
    });
    evidence.push({
      evidenceId,
      kind: "product_rank",
      window: w,
      capturedAt,
      redactedPath,
      requestUrlRedacted: result ? redactUrl(result.url) : undefined,
      httpStatus: result?.status,
    });
  }

  // Search terms 7d
  let searchTerms7d: ParsedSearchTerm[] = [];
  if (sourceStatus !== "credential_expired") {
    if (opts?.fixtureOnly) {
      const p = path.join(
        opts.fixtureDir ??
          path.resolve(process.cwd(), "tests/competitor-monitor/fixtures/compass"),
        "search-7d.json",
      );
      if (fs.existsSync(p)) {
        searchTerms7d = parseSearchTerms(JSON.parse(await fs.promises.readFile(p, "utf8")), "7d");
      }
    } else if (browserSearch) {
      searchTerms7d = parseSearchTerms(browserSearch, "7d");
      const evidenceId = `ev-search-7d-${randomUUID().slice(0, 8)}`;
      await writeRedactedEvidence(evidenceDir, `${evidenceId}.json`, {
        termCount: searchTerms7d.length,
        terms: searchTerms7d.slice(0, 10),
        source: "browser_xhr",
      });
      evidence.push({ evidenceId, kind: "search_terms", window: "7d", capturedAt });
    } else {
      const { result, fromFixture, fixturePayload } = await fetchOrFixture({
        kind: "search_terms",
        window: "7d",
        credentialPath,
        fixtureDir: opts?.fixtureDir,
      });
      if (result?.authFailure) {
        sourceStatus = "credential_expired";
        warnings.push("compass_credential_expired");
      } else {
        const payload = result?.json ?? fixturePayload;
        if (payload) {
          if (fromFixture && !opts?.fixtureOnly) {
            warnings.push("search_7d_live_missing");
            if (sourceStatus === "available") sourceStatus = "degraded";
            searchTerms7d = [];
          } else {
            searchTerms7d = parseSearchTerms(payload, "7d");
            if (fromFixture) warnings.push("search_7d_from_fixture");
            const evidenceId = `ev-search-7d-${randomUUID().slice(0, 8)}`;
            await writeRedactedEvidence(evidenceDir, `${evidenceId}.json`, {
              termCount: searchTerms7d.length,
              terms: searchTerms7d.slice(0, 10),
            });
            evidence.push({ evidenceId, kind: "search_terms", window: "7d", capturedAt });
          }
        } else {
          warnings.push("search_7d_empty");
        }
      }
    }
  }

  // Own shop 1d
  let ownShop: ParsedOwnShopMetric[] = [];
  if (sourceStatus !== "credential_expired") {
    if (opts?.fixtureOnly) {
      const p = path.join(
        opts.fixtureDir ??
          path.resolve(process.cwd(), "tests/competitor-monitor/fixtures/compass"),
        "own-1d.json",
      );
      if (fs.existsSync(p)) {
        ownShop = parseOwnShopMetrics(JSON.parse(await fs.promises.readFile(p, "utf8")), "1d");
      }
    } else if (browserOwn) {
      ownShop = parseOwnShopMetrics(browserOwn, "1d");
      const evidenceId = `ev-own-1d-${randomUUID().slice(0, 8)}`;
      await writeRedactedEvidence(evidenceDir, `${evidenceId}.json`, {
        rowCount: ownShop.length,
        rows: ownShop.slice(0, 5),
        source: "browser_xhr",
      });
      evidence.push({ evidenceId, kind: "own_shop", window: "1d", capturedAt });
    } else {
      const { result, fromFixture, fixturePayload } = await fetchOrFixture({
        kind: "own_shop",
        window: "1d",
        credentialPath,
        fixtureDir: opts?.fixtureDir,
      });
      if (result?.authFailure) {
        sourceStatus = "credential_expired";
      } else {
        const payload = result?.json ?? fixturePayload;
        if (payload) {
          if (fromFixture && !opts?.fixtureOnly) {
            warnings.push("own_1d_live_missing");
            if (sourceStatus === "available") sourceStatus = "degraded";
            ownShop = [];
          } else {
            ownShop = parseOwnShopMetrics(payload, "1d");
            if (fromFixture) warnings.push("own_1d_from_fixture");
            const evidenceId = `ev-own-1d-${randomUUID().slice(0, 8)}`;
            await writeRedactedEvidence(evidenceDir, `${evidenceId}.json`, {
              rowCount: ownShop.length,
              rows: ownShop.slice(0, 5),
            });
            evidence.push({ evidenceId, kind: "own_shop", window: "1d", capturedAt });
          }
        }
      }
    }
  }

  const maxCandidates = Math.max(1, opts?.maxCandidates ?? 1);
  const rankRows = rankByWindow["1d"] ?? [];
  const selected = rankRows.slice(0, maxCandidates);
  const snapshots: ProductSnapshot[] = [];
  const candidateSummaries: CompassCandidateSummary[] = [];

  if (selected.length && sourceStatus !== "credential_expired") {
    for (const row of selected) {
      const snap = rankRowToSnapshot({
        row,
        reportDate,
        capturedAt,
        window: "1d",
        role: "formal",
        snapshotId: `compass-${row.productId}-${reportDate}`,
      });
      const upserted = await upsertFormalSnapshot(snap);
      snapshots.push(upserted.stored);
      if (upserted.roleAssigned === "auxiliary") {
        warnings.push(`same_day_formal_already_exists:${row.productId}`);
      }
      candidateSummaries.push({
        productId: row.productId,
        title: row.title,
        formalHistoryCount: upserted.history.length,
        rank: row.rank,
      });
    }
  } else if (!selected.length) {
    warnings.push("no_rank_candidate");
    if (sourceStatus === "available") sourceStatus = "degraded";
  }

  const primary = candidateSummaries[0];

  return {
    sourceStatus,
    windows: rankByWindow,
    searchTerms7d,
    ownShop,
    snapshots,
    evidence,
    warnings,
    primaryCandidate: primary,
    candidates: candidateSummaries,
  };
}

/** Collect up to N rank candidates with formal snapshot upsert (6.4). */
export async function collectCompassCandidates(opts?: {
  credentialPath?: string;
  reportDate?: string;
  evidenceDir?: string;
  fixtureDir?: string;
  fixtureOnly?: boolean;
  maxRankWindows?: CompassWindowKey[];
  maxCandidates?: number;
}): Promise<CompassAdapterResult> {
  return collectCompassCandidate(opts);
}

export async function loadHistoryForProduct(productId: string): Promise<ProductSnapshot[]> {
  return getFormalHistory(productId);
}

export { getFormalHistory, upsertFormalSnapshot };
