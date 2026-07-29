import type {
  DiscoveryFunnelAudit,
  DiscoveryRecord,
  QUALITY_CONTRACT_SCHEMA_VERSION,
} from "../domain/index.js";
import type { CompetitorMonitorConfig } from "../config.js";

const SV = 1 as typeof QUALITY_CONTRACT_SCHEMA_VERSION;

export type RawDiscoveryInput = {
  discoveryId: string;
  productId?: string;
  title: string;
  sourceId: string;
  sourceKind: DiscoveryRecord["sourceKind"];
  queryOrPage?: string;
  capturedAt: string;
  priceBandFen?: number | null;
  /** Title core tokens / image / sku fingerprint for conservative merge. */
  fingerprint?: string;
  evidenceRefs?: string[];
  /** Optional ranking inputs for lexicographic shortlist. */
  marketGrowth?: number;
  searchDemand?: number;
  priceFit?: number;
  riskCompleteness?: number;
};

export type DiscoveryFunnelResult = {
  audit: DiscoveryFunnelAudit;
  shortlist: RawDiscoveryInput[];
  deep: RawDiscoveryInput[];
};

function coreTitleTokens(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .slice(0, 6)
    .join("|");
}

function priceBand(fen: number | null | undefined): string {
  if (fen == null) return "unknown";
  const yuan = Math.round(fen / 100);
  const bucket = Math.floor(yuan / 5) * 5;
  return String(bucket);
}

function conservativeMergeKey(r: RawDiscoveryInput): string | null {
  if (r.productId) return `id:${r.productId}`;
  const title = coreTitleTokens(r.title);
  const band = priceBand(r.priceBandFen);
  const fp = r.fingerprint?.trim();
  if (!title || band === "unknown" || !fp) return null;
  return `combo:${title}|${band}|${fp}`;
}

export function lightweightShortlistSize(rawCount: number, maxShortlist: number): number {
  if (rawCount <= 0) return 0;
  return Math.min(maxShortlist, Math.ceil(rawCount * 0.2));
}

export function deepPoolSize(shortlistCount: number, maxDeep: number): number {
  return Math.min(maxDeep, shortlistCount);
}

/**
 * High-capacity discovery funnel:
 * raw (≤1000) → dedupe + risk filter + 40% source quota → shortlist (≤100, 20%) → deep (≤5).
 */
export function runDiscoveryFunnel(
  raw: RawDiscoveryInput[],
  config: Pick<CompetitorMonitorConfig, "budgets">,
  opts?: { generatedAt?: string },
): DiscoveryFunnelResult {
  const generatedAt = opts?.generatedAt ?? new Date().toISOString();
  const maxRaw = config.budgets.maxRawDiscoveredCandidates;
  const maxShortlist = config.budgets.maxLightweightShortlist;
  const maxDeep = config.budgets.maxDeepCandidatesPerDay;
  const maxShare = config.budgets.maxSingleSourceShareOfRaw;

  const records: DiscoveryRecord[] = [];
  const sourceExhausted: string[] = [];
  const quotaBackfills: DiscoveryFunnelAudit["quotaBackfills"] = [];

  const capped = raw.slice(0, maxRaw);
  if (raw.length > maxRaw) {
    for (const r of raw.slice(maxRaw)) {
      records.push({
        schemaVersion: SV,
        discoveryId: r.discoveryId,
        productId: r.productId,
        title: r.title,
        sourceId: r.sourceId,
        sourceKind: r.sourceKind,
        queryOrPage: r.queryOrPage,
        capturedAt: r.capturedAt,
        priceBandFen: r.priceBandFen,
        fingerprint: r.fingerprint,
        disposition: "quota_capped",
        dispositionReasonZh: `超过原始发现上限 ${maxRaw}`,
        evidenceRefs: r.evidenceRefs ?? [],
      });
    }
  }

  // Stable-ID-first dedupe; conservative combo merge only when all signals present.
  const byKey = new Map<string, RawDiscoveryInput>();
  const survivors: RawDiscoveryInput[] = [];

  for (const r of capped) {
    const key = conservativeMergeKey(r);
    if (key && byKey.has(key)) {
      const kept = byKey.get(key)!;
      records.push({
        schemaVersion: SV,
        discoveryId: r.discoveryId,
        productId: r.productId,
        title: r.title,
        sourceId: r.sourceId,
        sourceKind: r.sourceKind,
        queryOrPage: r.queryOrPage,
        capturedAt: r.capturedAt,
        priceBandFen: r.priceBandFen,
        fingerprint: r.fingerprint,
        disposition: "merged",
        dispositionReasonZh: `与 ${kept.discoveryId} 合并（${key.startsWith("id:") ? "稳定商品ID" : "保守组合键"}）`,
        mergedIntoDiscoveryId: kept.discoveryId,
        evidenceRefs: r.evidenceRefs ?? [],
      });
      continue;
    }
    if (key) byKey.set(key, r);
    survivors.push(r);
  }

  // Per-source 40% quota of the actual raw pool (after maxRaw cap), with backfill.
  const poolSize = Math.max(survivors.length, 1);
  const maxPerSource = Math.max(1, Math.floor(poolSize * maxShare));
  const bySource = new Map<string, RawDiscoveryInput[]>();
  for (const r of survivors) {
    const list = bySource.get(r.sourceId) ?? [];
    list.push(r);
    bySource.set(r.sourceId, list);
  }

  const quotaKept: RawDiscoveryInput[] = [];
  let unusedSlots = 0;
  for (const [sourceId, list] of bySource) {
    if (list.length > maxPerSource) {
      sourceExhausted.push(sourceId);
      const kept = list.slice(0, maxPerSource);
      const dropped = list.slice(maxPerSource);
      quotaKept.push(...kept);
      for (const r of kept) {
        records.push({
          schemaVersion: SV,
          discoveryId: r.discoveryId,
          productId: r.productId,
          title: r.title,
          sourceId: r.sourceId,
          sourceKind: r.sourceKind,
          queryOrPage: r.queryOrPage,
          capturedAt: r.capturedAt,
          priceBandFen: r.priceBandFen,
          fingerprint: r.fingerprint,
          disposition: "kept_raw",
          dispositionReasonZh: "配额内保留",
          evidenceRefs: r.evidenceRefs ?? [],
        });
      }
      for (const r of dropped) {
        records.push({
          schemaVersion: SV,
          discoveryId: r.discoveryId,
          productId: r.productId,
          title: r.title,
          sourceId: r.sourceId,
          sourceKind: r.sourceKind,
          queryOrPage: r.queryOrPage,
          capturedAt: r.capturedAt,
          priceBandFen: r.priceBandFen,
          fingerprint: r.fingerprint,
          disposition: "exhausted_source",
          dispositionReasonZh: `discovery_source_exhausted：来源超过池占比 ${(maxShare * 100).toFixed(0)}%`,
          evidenceRefs: r.evidenceRefs ?? [],
        });
      }
    } else {
      unusedSlots += maxPerSource - list.length;
      quotaKept.push(...list);
      for (const r of list) {
        records.push({
          schemaVersion: SV,
          discoveryId: r.discoveryId,
          productId: r.productId,
          title: r.title,
          sourceId: r.sourceId,
          sourceKind: r.sourceKind,
          queryOrPage: r.queryOrPage,
          capturedAt: r.capturedAt,
          priceBandFen: r.priceBandFen,
          fingerprint: r.fingerprint,
          disposition: "kept_raw",
          dispositionReasonZh: "配额内保留",
          evidenceRefs: r.evidenceRefs ?? [],
        });
      }
    }
  }

  // Backfill unused quota from capped sources (audited).
  if (unusedSlots > 0) {
    for (const sourceId of sourceExhausted) {
      if (unusedSlots <= 0) break;
      const list = bySource.get(sourceId) ?? [];
      const extra = list.slice(maxPerSource, maxPerSource + unusedSlots);
      if (!extra.length) continue;
      quotaKept.push(...extra);
      quotaBackfills.push({
        sourceId,
        reasonZh: "其他来源不足，回填未使用配额",
        added: extra.length,
      });
      unusedSlots -= extra.length;
      for (const r of extra) {
        const idx = records.findIndex(
          (x) => x.discoveryId === r.discoveryId && x.disposition === "exhausted_source",
        );
        if (idx >= 0) {
          records[idx] = {
            ...records[idx]!,
            disposition: "kept_raw",
            dispositionReasonZh: "配额回填入池",
          };
        }
      }
    }
  }

  // Lexicographic shortlist (no black-box score that offsets hard risk).
  const sorted = [...quotaKept].sort((a, b) => {
    const mg = (b.marketGrowth ?? 0) - (a.marketGrowth ?? 0);
    if (mg) return mg;
    const sd = (b.searchDemand ?? 0) - (a.searchDemand ?? 0);
    if (sd) return sd;
    const pf = (b.priceFit ?? 0) - (a.priceFit ?? 0);
    if (pf) return pf;
    const rc = (b.riskCompleteness ?? 0) - (a.riskCompleteness ?? 0);
    if (rc) return rc;
    // Source diversity tie-break: prefer underrepresented sourceId order by id.
    const src = a.sourceId.localeCompare(b.sourceId);
    if (src) return src;
    return a.discoveryId.localeCompare(b.discoveryId);
  });

  const shortlistN = lightweightShortlistSize(quotaKept.length, maxShortlist);
  const shortlist = sorted.slice(0, shortlistN);
  const shortlistIds = new Set(shortlist.map((s) => s.discoveryId));

  for (const r of sorted) {
    if (shortlistIds.has(r.discoveryId)) {
      records.push({
        schemaVersion: SV,
        discoveryId: r.discoveryId,
        productId: r.productId,
        title: r.title,
        sourceId: r.sourceId,
        sourceKind: r.sourceKind,
        queryOrPage: r.queryOrPage,
        capturedAt: r.capturedAt,
        priceBandFen: r.priceBandFen,
        fingerprint: r.fingerprint,
        disposition: "shortlisted",
        dispositionReasonZh: "轻量词典式排序入选",
        evidenceRefs: r.evidenceRefs ?? [],
      });
    } else {
      records.push({
        schemaVersion: SV,
        discoveryId: r.discoveryId,
        productId: r.productId,
        title: r.title,
        sourceId: r.sourceId,
        sourceKind: r.sourceKind,
        queryOrPage: r.queryOrPage,
        capturedAt: r.capturedAt,
        priceBandFen: r.priceBandFen,
        fingerprint: r.fingerprint,
        disposition: "deep_deferred",
        dispositionReasonZh: "未进入轻量 shortlist",
        evidenceRefs: r.evidenceRefs ?? [],
      });
    }
  }

  const deepN = deepPoolSize(shortlist.length, maxDeep);
  const deep = shortlist.slice(0, deepN);
  const deepIds = new Set(deep.map((d) => d.discoveryId));
  for (const r of shortlist) {
    records.push({
      schemaVersion: SV,
      discoveryId: r.discoveryId,
      productId: r.productId,
      title: r.title,
      sourceId: r.sourceId,
      sourceKind: r.sourceKind,
      queryOrPage: r.queryOrPage,
      capturedAt: r.capturedAt,
      priceBandFen: r.priceBandFen,
      fingerprint: r.fingerprint,
      disposition: deepIds.has(r.discoveryId) ? "deep_selected" : "deep_deferred",
      dispositionReasonZh: deepIds.has(r.discoveryId)
        ? "分配深挖预算"
        : "shortlist 内但超出每日深挖预算",
      evidenceRefs: r.evidenceRefs ?? [],
    });
  }

  return {
    audit: {
      schemaVersion: SV,
      generatedAt,
      rawCount: capped.length,
      afterDedupeCount: survivors.length,
      shortlistCount: shortlist.length,
      deepCount: deep.length,
      sourceExhausted: [...new Set(sourceExhausted)],
      quotaBackfills,
      records,
    },
    shortlist,
    deep,
  };
}
