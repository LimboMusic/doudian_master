import fs from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import type { WorkflowStore } from "../../operations/runtime/store.js";
import type { AuditEvent } from "../../operations/types.js";
import { formatShanghaiCompact, shanghaiReportDate } from "../../operations/runtime/time.js";

const ISOLATED_RETENTION_DAYS = 30;
const ALERT_RETENTION_DAYS = 365;
const EXPORT_LIMIT = 10_000;

export type IsolatedEvidence = {
  evidenceId: string;
  stepId: string;
  runId: string;
  capturedAt: string;
  type: "clipboard_fragment" | "redirect" | "page_fragment";
  raw?: string;
  contentHash?: string;
  cleared?: boolean;
  reason: string;
};

export type MaintenanceResult = {
  status: "ok" | "maintenance_partial";
  pendingCleanupCount: number;
  cleaned: number;
  errorSummary?: string;
  retried: boolean;
};

export type AlertRecord = {
  alertId: string;
  type: "maintenance_degraded";
  reportDate: string;
  occurredAt: string;
  message: string;
  candidateId?: string;
  archived?: boolean;
  acknowledgements: Array<{
    browserSessionId: string;
    displayName?: string;
    acknowledgedAt: string;
    note?: string;
  }>;
};

async function readJsonl<T>(file: string): Promise<T[]> {
  try {
    const raw = await fs.readFile(file, "utf8");
    return raw
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l) as T);
  } catch {
    return [];
  }
}

export async function writeIsolatedEvidence(
  store: WorkflowStore,
  ev: IsolatedEvidence,
): Promise<string> {
  const dir = store.paths.isolatedEvidenceDir;
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, `${ev.evidenceId}.json`);
  await fs.writeFile(file, `${JSON.stringify(ev, null, 2)}\n`, "utf8");
  return file;
}

export async function cleanupIsolatedEvidence(
  store: WorkflowStore,
  now = new Date(),
): Promise<{ cleaned: number; pending: number; errors: string[] }> {
  const dir = store.paths.isolatedEvidenceDir;
  await fs.mkdir(dir, { recursive: true });
  const files = (await fs.readdir(dir)).filter((f) => f.endsWith(".json"));
  const cutoff = now.getTime() - ISOLATED_RETENTION_DAYS * 86_400_000;
  let cleaned = 0;
  let pending = 0;
  const errors: string[] = [];
  for (const f of files) {
    const abs = path.join(dir, f);
    try {
      const ev = JSON.parse(await fs.readFile(abs, "utf8")) as IsolatedEvidence;
      const t = Date.parse(ev.capturedAt);
      if (!Number.isFinite(t) || t > cutoff) {
        if (ev.raw && !ev.cleared) pending++;
        continue;
      }
      if (ev.raw && !ev.cleared) {
        const hash = createHash("sha256").update(ev.raw).digest("hex");
        const next: IsolatedEvidence = {
          ...ev,
          raw: undefined,
          contentHash: hash,
          cleared: true,
        };
        await fs.writeFile(abs, `${JSON.stringify(next, null, 2)}\n`, "utf8");
        cleaned++;
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
      pending++;
    }
  }
  return { cleaned, pending, errors };
}

/** One bounded retry; failure -> maintenance_partial, does not throw. */
export async function runMaintenanceCleanupStep(
  store: WorkflowStore,
): Promise<MaintenanceResult> {
  let result = await cleanupIsolatedEvidence(store);
  let retried = false;
  if (result.errors.length) {
    retried = true;
    result = await cleanupIsolatedEvidence(store);
  }
  if (result.errors.length) {
    return {
      status: "maintenance_partial",
      pendingCleanupCount: result.pending,
      cleaned: result.cleaned,
      errorSummary: result.errors.slice(0, 3).join("; "),
      retried,
    };
  }
  return {
    status: "ok",
    pendingCleanupCount: result.pending,
    cleaned: result.cleaned,
    retried,
  };
}

export async function loadMaintenanceStreak(store: WorkflowStore): Promise<{
  streak: number;
  lastPartialDates: string[];
}> {
  const file = path.join(store.paths.rootDir, "maintenance-streak.json");
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as {
      streak: number;
      lastPartialDates: string[];
    };
  } catch {
    return { streak: 0, lastPartialDates: [] };
  }
}

export async function recordMaintenanceDay(
  store: WorkflowStore,
  reportDate: string,
  partial: boolean,
): Promise<{ streak: number; degraded: boolean; alert?: AlertRecord }> {
  const state = await loadMaintenanceStreak(store);
  let streak = state.streak;
  const dates = new Set(state.lastPartialDates);
  if (partial) {
    if (!dates.has(reportDate)) {
      dates.add(reportDate);
      streak += 1;
    }
  } else {
    streak = 0;
    dates.clear();
  }
  const next = { streak, lastPartialDates: [...dates].sort() };
  await fs.mkdir(store.paths.rootDir, { recursive: true });
  await fs.writeFile(
    path.join(store.paths.rootDir, "maintenance-streak.json"),
    `${JSON.stringify(next, null, 2)}\n`,
    "utf8",
  );

  if (partial && streak >= 3) {
    const alert = await upsertAlert(store, {
      alertId: `maintenance_degraded-${reportDate}`,
      type: "maintenance_degraded",
      reportDate,
      occurredAt: new Date().toISOString(),
      message: `连续 ${streak} 个正式日报日维护 partial`,
      acknowledgements: [],
    });
    return { streak, degraded: true, alert };
  }
  return { streak, degraded: false };
}

async function alertsFile(store: WorkflowStore): Promise<string> {
  await fs.mkdir(store.paths.alertsDir, { recursive: true });
  return path.join(store.paths.alertsDir, "alerts.json");
}

export async function listAlerts(store: WorkflowStore): Promise<AlertRecord[]> {
  const file = await alertsFile(store);
  try {
    const data = JSON.parse(await fs.readFile(file, "utf8")) as { alerts: AlertRecord[] };
    return data.alerts ?? [];
  } catch {
    return [];
  }
}

async function saveAlerts(store: WorkflowStore, alerts: AlertRecord[]): Promise<void> {
  const file = await alertsFile(store);
  await fs.writeFile(file, `${JSON.stringify({ alerts }, null, 2)}\n`, "utf8");
}

export async function upsertAlert(
  store: WorkflowStore,
  alert: AlertRecord,
): Promise<AlertRecord> {
  const alerts = await listAlerts(store);
  const idx = alerts.findIndex((a) => a.alertId === alert.alertId);
  if (idx >= 0) alerts[idx] = { ...alerts[idx], ...alert };
  else alerts.push(alert);
  await saveAlerts(store, alerts);
  return alert;
}

/** Idempotent ack by alertId + browserSessionId */
export async function acknowledgeAlert(
  store: WorkflowStore,
  input: {
    alertId: string;
    browserSessionId: string;
    displayName?: string;
    note?: string;
  },
): Promise<{ alert: AlertRecord; duplicateEvent: boolean }> {
  const alerts = await listAlerts(store);
  const alert = alerts.find((a) => a.alertId === input.alertId);
  if (!alert) throw new Error(`alert_not_found:${input.alertId}`);
  const existing = alert.acknowledgements.find(
    (a) => a.browserSessionId === input.browserSessionId,
  );
  const now = new Date().toISOString();
  if (existing) {
    existing.note = input.note ?? existing.note;
    existing.acknowledgedAt = now;
    if (input.displayName) existing.displayName = input.displayName;
    await saveAlerts(store, alerts);
    await store.appendAudit({
      type: "alert_ack_updated",
      alertId: alert.alertId,
      occurredAt: now,
      payload: { browserSessionId: input.browserSessionId, note: input.note },
    });
    return { alert, duplicateEvent: true };
  }
  alert.acknowledgements.push({
    browserSessionId: input.browserSessionId,
    displayName: input.displayName,
    acknowledgedAt: now,
    note: input.note,
  });
  await saveAlerts(store, alerts);
  await store.appendAudit({
    type: "alert_acknowledged",
    alertId: alert.alertId,
    occurredAt: now,
    payload: { browserSessionId: input.browserSessionId, note: input.note },
  });
  return { alert, duplicateEvent: false };
}

export async function archiveExpiredAlerts(
  store: WorkflowStore,
  now = new Date(),
): Promise<number> {
  const cutoff = now.getTime() - ALERT_RETENTION_DAYS * 86_400_000;
  const alerts = await listAlerts(store);
  let n = 0;
  for (const a of alerts) {
    if (!a.archived && Date.parse(a.occurredAt) < cutoff) {
      a.archived = true;
      n++;
    }
  }
  await saveAlerts(store, alerts);
  return n;
}

export type AlertQuery = {
  from?: string;
  to?: string;
  type?: string;
  candidateId?: string;
  archived?: boolean;
  cursor?: string;
  limit?: number;
};

export function queryAlerts(
  alerts: AlertRecord[],
  q: AlertQuery,
): { items: AlertRecord[]; nextCursor?: string; total: number } {
  let filtered = alerts.filter((a) => {
    if (q.archived != null && Boolean(a.archived) !== q.archived) return false;
    if (q.type && a.type !== q.type) return false;
    if (q.candidateId && a.candidateId !== q.candidateId) return false;
    if (q.from && a.reportDate < q.from) return false;
    if (q.to && a.reportDate > q.to) return false;
    return true;
  });
  filtered = filtered.sort((a, b) => {
    const c = b.occurredAt.localeCompare(a.occurredAt);
    if (c !== 0) return c;
    return b.alertId.localeCompare(a.alertId);
  });

  const filterKey = JSON.stringify({
    from: q.from ?? null,
    to: q.to ?? null,
    type: q.type ?? null,
    candidateId: q.candidateId ?? null,
    archived: q.archived ?? null,
  });

  let start = 0;
  if (q.cursor) {
    try {
      const parsed = JSON.parse(Buffer.from(q.cursor, "base64url").toString("utf8")) as {
        filterKey: string;
        offset: number;
      };
      if (parsed.filterKey !== filterKey) {
        throw new Error("cursor_filter_mismatch");
      }
      start = parsed.offset;
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : "invalid_cursor");
    }
  }

  const limit = q.limit ?? 50;
  const slice = filtered.slice(start, start + limit);
  const nextOffset = start + slice.length;
  const nextCursor =
    nextOffset < filtered.length
      ? Buffer.from(JSON.stringify({ filterKey, offset: nextOffset }), "utf8").toString(
          "base64url",
        )
      : undefined;
  return { items: slice, nextCursor, total: filtered.length };
}

export type ExportResult =
  | { ok: true; filename: string; csv: string; resultHash: string; total: number }
  | { ok: false; code: "export_result_limit_exceeded"; total: number };

const CSV_COLUMNS = [
  "alertId",
  "type",
  "reportDate",
  "occurredAt",
  "message",
  "candidateId",
  "archived",
  "acknowledgements",
] as const;

export function exportAlertsCsv(
  alerts: AlertRecord[],
  q: AlertQuery,
  exportedAt = new Date(),
): ExportResult {
  const { items, total } = queryAlerts(alerts, { ...q, cursor: undefined, limit: EXPORT_LIMIT + 1 });
  if (total > EXPORT_LIMIT) {
    return { ok: false, code: "export_result_limit_exceeded", total };
  }
  const from = q.from ? q.from.replace(/-/g, "") : "all";
  const to = q.to ? q.to.replace(/-/g, "") : "all";
  const filename = `competitor-alerts_${from}_${to}_${formatShanghaiCompact(exportedAt)}.csv`;

  const lines = [CSV_COLUMNS.join(",")];
  for (const a of items) {
    const ackJson = JSON.stringify(
      [...a.acknowledgements].sort((x, y) =>
        x.browserSessionId.localeCompare(y.browserSessionId),
      ),
    );
    const row = [
      a.alertId,
      a.type,
      a.reportDate,
      a.occurredAt,
      a.message,
      a.candidateId ?? "",
      String(Boolean(a.archived)),
      ackJson,
    ].map(csvEscape);
    lines.push(row.join(","));
  }
  const csv = `\uFEFF${lines.join("\n")}\n`;
  const resultHash = createHash("sha256").update(csv).digest("hex");
  return { ok: true, filename, csv, resultHash, total };
}

function csvEscape(v: string): string {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

export { EXPORT_LIMIT, ISOLATED_RETENTION_DAYS, ALERT_RETENTION_DAYS };
