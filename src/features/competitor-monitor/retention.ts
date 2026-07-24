/**
 * Retention dry-run: list evidence eligible for cleanup without deleting referenced items (6.5).
 */
import fs from "node:fs/promises";
import path from "node:path";
import type { CompetitorMonitorConfig } from "./config.js";
import type { ReportManifest } from "./domain/index.js";

export type RetentionCandidate = {
  path: string;
  kind: "run" | "evidence" | "report" | "isolated";
  ageDays: number;
  referenced: boolean;
  reason: string;
};

export type RetentionDryRunResult = {
  scannedAt: string;
  reportDays: number;
  candidates: RetentionCandidate[];
  wouldDeleteCount: number;
  protectedCount: number;
};

async function collectManifestRefs(reportsRoot: string): Promise<Set<string>> {
  const refs = new Set<string>();
  try {
    const entries = await fs.readdir(reportsRoot, { withFileTypes: true });
    for (const e of entries) {
      if (!e.isFile() || !e.name.endsWith(".manifest.json")) continue;
      try {
        const raw = JSON.parse(
          await fs.readFile(path.join(reportsRoot, e.name), "utf8"),
        ) as ReportManifest;
        for (const ref of raw.evidenceRefs ?? []) refs.add(ref);
        refs.add(raw.htmlRelativePath);
      } catch {
        /* skip corrupt manifest */
      }
    }
  } catch {
    /* no reports dir */
  }
  return refs;
}

function ageDaysFromMtime(mtimeMs: number, now: number): number {
  return Math.floor((now - mtimeMs) / 86_400_000);
}

export async function runRetentionDryRun(opts: {
  dataRoot?: string;
  reportsRoot?: string;
  config: CompetitorMonitorConfig;
  now?: Date;
}): Promise<RetentionDryRunResult> {
  const now = opts.now ?? new Date();
  const nowMs = now.getTime();
  const dataRoot =
    opts.dataRoot ?? path.resolve(process.cwd(), ".data", "competitor-monitor");
  const reportsRoot =
    opts.reportsRoot ?? path.resolve(process.cwd(), "reports", "competitor-monitor");
  const reportDays = opts.config.retention.reportDays;
  const manifestRefs = await collectManifestRefs(reportsRoot);

  const candidates: RetentionCandidate[] = [];
  const runsDir = path.join(dataRoot, "runs");

  try {
    const runIds = await fs.readdir(runsDir);
    for (const runId of runIds) {
      const runPath = path.join(runsDir, runId);
      const stat = await fs.stat(runPath);
      if (!stat.isDirectory()) continue;
      const age = ageDaysFromMtime(stat.mtimeMs, nowMs);
      const manifestPath = path.join(runPath, "report", "report-manifest.json");
      let referenced = false;
      try {
        const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8")) as ReportManifest;
        referenced = manifestRefs.has(manifest.htmlRelativePath);
        for (const ref of manifest.evidenceRefs ?? []) {
          if (ref.includes(runId)) referenced = true;
        }
      } catch {
        /* no manifest */
      }

      candidates.push({
        path: runPath,
        kind: "run",
        ageDays: age,
        referenced,
        reason: age > reportDays ? "report_retention_exceeded" : "within_retention",
      });
    }
  } catch {
    /* runs dir missing */
  }

  const wouldDelete = candidates.filter((c) => !c.referenced && c.ageDays > reportDays);
  return {
    scannedAt: now.toISOString(),
    reportDays,
    candidates,
    wouldDeleteCount: wouldDelete.length,
    protectedCount: candidates.filter((c) => c.referenced).length,
  };
}
