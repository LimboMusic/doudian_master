import { isFormalIntervalOk, localDateDiffDays } from "../../../operations/runtime/time.js";
import type { ProductSnapshot, SalesRange } from "../domain/index.js";

export const SNAPSHOT_RULE_VERSION = "snapshot-v1";

export type TrendConfidence = "high" | "medium" | "low" | "none";

export function snapshotsComparable(a: ProductSnapshot, b: ProductSnapshot): boolean {
  if (a.productId !== b.productId) return false;
  if (a.schemaWindowKey && b.schemaWindowKey && a.schemaWindowKey !== b.schemaWindowKey) {
    return false;
  }
  if (a.breakpoint || b.breakpoint) return false;
  return true;
}

/** Select one formal snapshot per reportDate (latest capturedAt wins). */
export function selectFormalSnapshots(snapshots: ProductSnapshot[]): ProductSnapshot[] {
  const byDate = new Map<string, ProductSnapshot>();
  for (const s of snapshots.filter((x) => x.role === "formal")) {
    const prev = byDate.get(s.reportDate);
    if (!prev || s.capturedAt > prev.capturedAt) byDate.set(s.reportDate, s);
  }
  return [...byDate.values()].sort((a, b) => a.reportDate.localeCompare(b.reportDate));
}

export function buildComparableChain(formal: ProductSnapshot[]): {
  chain: ProductSnapshot[];
  gaps: Array<{ from: string; to: string; reason: string }>;
} {
  const sorted = [...formal].sort((a, b) => a.reportDate.localeCompare(b.reportDate));
  const chain: ProductSnapshot[] = [];
  const gaps: Array<{ from: string; to: string; reason: string }> = [];
  for (const s of sorted) {
    if (!chain.length) {
      chain.push(s);
      continue;
    }
    const prev = chain[chain.length - 1]!;
    if (!snapshotsComparable(prev, s)) {
      gaps.push({ from: prev.reportDate, to: s.reportDate, reason: "not_comparable" });
      chain.length = 0;
      chain.push(s);
      continue;
    }
    if (!isFormalIntervalOk(prev.capturedAt, s.capturedAt, prev.reportDate, s.reportDate)) {
      gaps.push({ from: prev.reportDate, to: s.reportDate, reason: "interval_out_of_range" });
      // day gap > 1 breaks chain; same-day handled by selectFormal
      if (localDateDiffDays(prev.reportDate, s.reportDate) !== 1) {
        chain.length = 0;
        chain.push(s);
        continue;
      }
      gaps[gaps.length - 1]!.reason = "hours_out_of_18_30";
      chain.length = 0;
      chain.push(s);
      continue;
    }
    chain.push(s);
  }
  return { chain, gaps };
}

export function rangeBounds(r: SalesRange): { lower: number | null; upper: number | null } {
  return { lower: r.lower, upper: r.upper };
}

/** Never use midpoint as precise sales. */
export function rangeMovedUp(prev: SalesRange, next: SalesRange): boolean {
  if (prev.lower == null || next.lower == null) return false;
  if (next.lower > prev.lower) return true;
  if (prev.upper != null && next.upper != null && next.upper > prev.upper && next.lower >= prev.lower) {
    return true;
  }
  return false;
}

export function evaluateTrend(formal: ProductSnapshot[]): {
  confidence: TrendConfidence;
  reasonCode: string;
  comparableCount: number;
  firstFormalDate?: string;
  withinFiveDays: boolean;
  explanation: Record<string, unknown>;
} {
  const selected = selectFormalSnapshots(formal);
  const { chain, gaps } = buildComparableChain(selected);
  const first = chain[0];
  const withinFiveDays = first
    ? localDateDiffDays(first.reportDate, chain[chain.length - 1]!.reportDate) <= 5
    : false;

  if (chain.length < 4) {
    return {
      confidence: "none",
      reasonCode: "insufficient_history",
      comparableCount: chain.length,
      firstFormalDate: first?.reportDate,
      withinFiveDays,
      explanation: { gaps, required: 4, ruleVersion: SNAPSHOT_RULE_VERSION },
    };
  }

  let upMoves = 0;
  let rankOnly = 0;
  for (let i = 1; i < chain.length; i++) {
    const prev = chain[i - 1]!;
    const next = chain[i]!;
    if (rangeMovedUp(prev.salesRange, next.salesRange)) upMoves++;
    else if (
      prev.rank != null &&
      next.rank != null &&
      next.rank < prev.rank &&
      prev.salesRange.lower === next.salesRange.lower &&
      prev.salesRange.upper === next.salesRange.upper
    ) {
      rankOnly++;
    }
  }

  if (upMoves >= 2) {
    return {
      confidence: "high",
      reasonCode: "range_up_trend",
      comparableCount: chain.length,
      firstFormalDate: first!.reportDate,
      withinFiveDays,
      explanation: { upMoves, rankOnly, ruleVersion: SNAPSHOT_RULE_VERSION },
    };
  }
  if (upMoves >= 1 || rankOnly >= 2) {
    return {
      confidence: "medium",
      reasonCode: rankOnly >= 2 ? "rank_improve_only" : "weak_range_up",
      comparableCount: chain.length,
      firstFormalDate: first!.reportDate,
      withinFiveDays,
      explanation: { upMoves, rankOnly, ruleVersion: SNAPSHOT_RULE_VERSION },
    };
  }
  return {
    confidence: "low",
    reasonCode: "no_clear_trend",
    comparableCount: chain.length,
    firstFormalDate: first!.reportDate,
    withinFiveDays,
    explanation: { upMoves, rankOnly, ruleVersion: SNAPSHOT_RULE_VERSION },
  };
}
