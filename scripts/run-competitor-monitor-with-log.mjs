/** Run the observe CLI without npm/cmd wrappers and retain lifecycle evidence. */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const logPath = path.join(repoRoot, ".data", "competitor-monitor-live.log");
const tsxMain = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");

fs.mkdirSync(path.dirname(logPath), { recursive: true });
const logFd = fs.openSync(logPath, "w");
const write = (line) => fs.writeSync(logFd, `${new Date().toISOString()} ${line}\n`);

if (!fs.existsSync(tsxMain)) {
  write(`tsx_not_found:${tsxMain}`);
  fs.closeSync(logFd);
  process.exit(1);
}

const child = spawn(
  process.execPath,
  [tsxMain, "src/cli.ts", ...process.argv.slice(2)],
  {
    cwd: repoRoot,
    env: process.env,
    shell: false,
    windowsHide: true,
    detached: false,
    stdio: ["ignore", logFd, logFd],
  },
);

child.once("error", (error) => write(`spawn_error:${error.message}`));
child.once("spawn", () => write(`started pid=${child.pid}`));
child.once("exit", (code, signal) => {
  write(`exited code=${code ?? "null"} signal=${signal ?? "null"}`);
  fs.closeSync(logFd);
  process.exit(code ?? 1);
});
