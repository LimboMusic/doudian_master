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

function resolveAppiumMain() {
  if (process.env.APPIUM_MAIN && fs.existsSync(process.env.APPIUM_MAIN)) {
    return process.env.APPIUM_MAIN;
  }
  const pnpmGlobal = path.join(
    process.env.LOCALAPPDATA ?? "",
    "pnpm",
    "global",
    "5",
    ".pnpm",
  );
  const candidates = fs.existsSync(pnpmGlobal)
    ? fs
        .readdirSync(pnpmGlobal)
        .filter((name) => name.startsWith("appium@"))
        .sort()
        .reverse()
        .map((name) => path.join(pnpmGlobal, name, "node_modules", "appium", "index.js"))
    : [];
  const main = candidates.find((candidate) => fs.existsSync(candidate));
  if (!main) throw new Error("appium_main_not_found_set_APPIUM_MAIN");
  return main;
}

const logFd = fs.openSync(logPath, "a");
const child = spawn(process.execPath, [resolveAppiumMain(), ...process.argv.slice(2)], {
  env: { ...process.env, FORCE_COLOR: "0" },
  cwd: repoRoot,
  shell: false,
  windowsHide: true,
  stdio: ["ignore", logFd, logFd],
});

child.on("exit", (code, signal) => {
  fs.closeSync(logFd);
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
