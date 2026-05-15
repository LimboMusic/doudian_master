/**
 * 启动 Appium，将 stdout/stderr 写入 .data/mobile-appium-process.log（供控制台 SSE 尾随）。
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const logPath = path.join(repoRoot, ".data", "mobile-appium-process.log");

fs.mkdirSync(path.dirname(logPath), { recursive: true });
fs.writeFileSync(logPath, "", "utf8");

function appendLog(chunk) {
  fs.appendFileSync(logPath, chunk);
}

const child = spawn("appium", [], {
  env: process.env,
  cwd: repoRoot,
  shell: true,
  stdio: ["inherit", "pipe", "pipe"],
});

child.stdout?.on("data", (chunk) => {
  appendLog(chunk);
  process.stdout.write(chunk);
});
child.stderr?.on("data", (chunk) => {
  appendLog(chunk);
  process.stderr.write(chunk);
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
