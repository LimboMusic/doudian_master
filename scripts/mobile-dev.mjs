/**
 * 同时启动 Appium + ui:dev，并注入 ANDROID_HOME（Windows 下避免 shell 拆参）。
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyAndroidSdkEnv } from "./run-with-android-sdk.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const sdk = applyAndroidSdkEnv();
if (!sdk) {
  console.error(
    "[android-sdk] 未找到 Android SDK。请安装 Android Studio，或设置 ANDROID_HOME / MOBILE_ANDROID_SDK。",
  );
  process.exit(1);
}
console.error(`[android-sdk] ANDROID_HOME=${sdk}`);

const concurrentlyJs = path.join(repoRoot, "node_modules", "concurrently", "dist", "bin", "concurrently.js");

const child = spawn(
  process.execPath,
  [
    concurrentlyJs,
    "-k",
    "-n",
    "appium,ui",
    "node scripts/run-appium-with-log.mjs",
    "npm run ui:dev",
  ],
  { stdio: "inherit", env: process.env, cwd: repoRoot },
);

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
