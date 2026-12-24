/**
 * 启动 Appium，并注入 ANDROID_HOME（Windows 下避免 shell 拆参）。
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyAndroidSdkEnv } from "./run-with-android-sdk.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../../..");

const sdk = applyAndroidSdkEnv();
if (!sdk) {
  console.error(
    "[android-sdk] 未找到 Android SDK。请安装 Android Studio，或设置 ANDROID_HOME / MOBILE_ANDROID_SDK。",
  );
  process.exit(1);
}
console.error(`[android-sdk] ANDROID_HOME=${sdk}`);

const appiumRunner = path.join(scriptDir, "run-appium-with-log.mjs");

const child = spawn(process.execPath, [appiumRunner, ...process.argv.slice(2)], {
  stdio: "inherit",
  env: process.env,
  cwd: repoRoot,
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
