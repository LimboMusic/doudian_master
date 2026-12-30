/**
 * 启动 Appium，将 stdout/stderr 写入 logs/mobile-appium-process.log。
 */
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const logPath = path.join(repoRoot, "logs", "mobile-appium-process.log");

fs.mkdirSync(path.dirname(logPath), { recursive: true });
fs.writeFileSync(logPath, "", "utf8");

function resolveAppiumMain() {
  if (process.env.APPIUM_MAIN && fs.existsSync(process.env.APPIUM_MAIN)) {
    return process.env.APPIUM_MAIN;
  }

  /** @type {string[]} */
  const candidates = [];

  // 1. npm global root (macOS / Linux / Windows)
  try {
    const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
    const npmRoot = execFileSync(npmCmd, ["root", "-g"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (npmRoot) {
      candidates.push(path.join(npmRoot, "appium", "index.js"));
    }
  } catch {
    // ignore
  }

  // 2. Common macOS / Linux npm global locations
  if (process.env.HOME) {
    candidates.push(
      path.join(process.env.HOME, ".npm-global", "lib", "node_modules", "appium", "index.js"),
    );
  }
  candidates.push(
    "/usr/local/lib/node_modules/appium/index.js",
    "/opt/homebrew/lib/node_modules/appium/index.js",
  );

  // 3. pnpm global store (Windows / macOS)
  const pnpmDirs = [];
  if (process.env.LOCALAPPDATA) {
    pnpmDirs.push(path.join(process.env.LOCALAPPDATA, "pnpm", "global", "5", ".pnpm"));
  }
  if (process.env.HOME) {
    pnpmDirs.push(path.join(process.env.HOME, "Library", "pnpm", "global", "5", ".pnpm"));
  }
  for (const pnpmGlobal of pnpmDirs) {
    if (!fs.existsSync(pnpmGlobal)) continue;
    for (const name of fs
      .readdirSync(pnpmGlobal)
      .filter((n) => n.startsWith("appium@"))
      .sort()
      .reverse()) {
      candidates.push(path.join(pnpmGlobal, name, "node_modules", "appium", "index.js"));
    }
  }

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
