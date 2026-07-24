#!/usr/bin/env node
/**
 * Thin wrapper: start competitor-monitor-daily observe run.
 * Usage: node start-daily.mjs [--fixture=normal] [--force] [--date=YYYY-MM-DD]
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../../../..");
const extra = process.argv.slice(2);
const args = [
  "run",
  "dev",
  "--",
  "--workflow=competitor-monitor-daily",
  "--mode=observe",
  "--action=start",
  ...extra,
];

const env = {
  ...process.env,
  COMPETITOR_MONITOR_IGNORE_CUTOFF:
    process.env.COMPETITOR_MONITOR_IGNORE_CUTOFF ?? "1",
};

const child = spawn("npm", args, { cwd: root, stdio: "inherit", env, shell: true });
child.on("exit", (code) => process.exit(code ?? 1));
