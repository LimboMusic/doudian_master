#!/usr/bin/env node
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../../../..");
const runId = process.argv.find((a) => a.startsWith("--runId="))?.slice(8);
if (!runId) {
  console.error("Usage: node explain-run.mjs --runId=<id>");
  process.exit(1);
}
const child = spawn(
  "npm",
  [
    "run",
    "dev",
    "--",
    "--workflow=competitor-monitor-daily",
    "--mode=observe",
    "--action=explain",
    `--runId=${runId}`,
  ],
  { cwd: root, stdio: "inherit", shell: true, env: process.env },
);
child.on("exit", (code) => process.exit(code ?? 1));
