#!/usr/bin/env node
/**
 * Local schedule entry for competitor-monitor-daily (Asia/Shanghai).
 *
 * Intended for Codex / Task Scheduler / cron wrappers:
 * - Start window: after 10:00 Shanghai
 * - Cutoff: runner refuses new Steps at/after 17:00 (unless COMPETITOR_MONITOR_IGNORE_CUTOFF=1)
 * - Same-day resume via WorkflowStore idempotency
 *
 * Enable only after Gate A–C + Web/Skill + quality gates pass.
 * Set COMPETITOR_MONITOR_SCHEDULE_ENABLED=1 to actually start; otherwise dry-run status.
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

function shanghaiParts(d = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(d).filter((p) => p.type !== "literal").map((p) => [p.type, p.value]),
  );
  return {
    reportDate: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

const enabled = process.env.COMPETITOR_MONITOR_SCHEDULE_ENABLED === "1";
const { reportDate, hour, minute } = shanghaiParts();
const afterStart = hour > 10 || (hour === 10 && minute >= 0);
const afterCutoff = hour >= 17;

const summary = {
  reportDate,
  localTime: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
  afterStart,
  afterCutoff,
  enabled,
  action: !enabled
    ? "dry_run_disabled"
    : !afterStart
      ? "wait_until_10"
      : afterCutoff
        ? "missed_or_partial_no_new_start"
        : "start_or_resume",
};

console.log(JSON.stringify(summary, null, 2));

if (summary.action !== "start_or_resume") {
  process.exit(0);
}

const child = spawn(
  "npm",
  ["run", "dev", "--", "--workflow=competitor-monitor-daily", "--mode=observe", "--action=start"],
  { cwd: root, stdio: "inherit", shell: true, env: process.env },
);
child.on("exit", (code) => process.exit(code ?? 1));
