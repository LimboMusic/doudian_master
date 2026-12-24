/**
 * 为子进程设置 ANDROID_HOME / ANDROID_SDK_ROOT（Appium UiAutomator2 必需）。
 * 用法: node tools/mobile/scripts/run-with-android-sdk.mjs <command> [args...]
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** @returns {string | undefined} */
export function resolveAndroidSdkRoot() {
  for (const raw of [
    process.env.MOBILE_ANDROID_SDK,
    process.env.ANDROID_SDK_ROOT,
    process.env.ANDROID_HOME,
  ]) {
    if (!raw?.trim()) continue;
    const p = path.resolve(raw.trim());
    if (existsSync(p)) return p;
  }
  /** @type {string[]} */
  const candidates = [];
  if (process.platform === "win32" && process.env.LOCALAPPDATA) {
    candidates.push(path.join(process.env.LOCALAPPDATA, "Android", "Sdk"));
  }
  if (process.env.HOME) {
    candidates.push(
      path.join(process.env.HOME, "Library", "Android", "sdk"),
      path.join(process.env.HOME, "Android", "Sdk"),
    );
  }
  return candidates.find((p) => existsSync(p));
}

/** @returns {string | undefined} */
export function applyAndroidSdkEnv() {
  const sdk = resolveAndroidSdkRoot();
  if (!sdk) return undefined;
  process.env.ANDROID_HOME = sdk;
  process.env.ANDROID_SDK_ROOT = sdk;
  const platformTools = path.join(sdk, "platform-tools");
  if (existsSync(platformTools)) {
    const pathKey = process.platform === "win32" ? "Path" : "PATH";
    const sep = path.delimiter;
    const cur = process.env[pathKey] ?? "";
    const absPt = path.resolve(platformTools);
    if (!cur.split(sep).some((d) => d && path.resolve(d) === absPt)) {
      process.env[pathKey] = `${platformTools}${sep}${cur}`;
    }
  }
  return sdk;
}

const isMain =
  process.argv[1] != null && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const sdk = applyAndroidSdkEnv();
  if (!sdk) {
    console.error(
      "[android-sdk] 未找到 Android SDK。请安装 Android Studio，或设置环境变量 ANDROID_HOME / MOBILE_ANDROID_SDK。",
    );
    process.exit(1);
  }
  console.error(`[android-sdk] ANDROID_HOME=${sdk}`);

  const argv = process.argv.slice(2);
  if (argv.length === 0) {
    console.error("用法: node tools/mobile/scripts/run-with-android-sdk.mjs <command> [args...]");
    process.exit(1);
  }

  const [cmd, ...args] = argv;
  const child = spawn(cmd, args, { stdio: "inherit", env: process.env });
  child.on("exit", (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    process.exit(code ?? 1);
  });
}
