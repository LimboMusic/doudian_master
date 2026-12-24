// 真机 ADB Deep Link 秒开精确对标竞店商品详情页 & SKU 面板截屏脚本
// 用法：
//   node .agents/skills/doudian-pricing/scripts/snap-exact-skus.mjs 3848230359561013030 3856392547681305250
//   OUT_DIR=data/reports/pricing/snaps node .agents/skills/doudian-pricing/scripts/snap-exact-skus.mjs <id1> <id2>
//
// 环境变量：
//   MOBILE_UDID         指定 adb 设备号（默认自动读取 adb devices 第一台在线设备）
//   MOBILE_APPIUM_HOST  默认 127.0.0.1
//   MOBILE_APPIUM_PORT  默认 4723
//   OUT_DIR             截图输出目录，默认 data/reports/pricing/snaps/YYYY-MM-DD_exact

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "../../../..");
const wdioEntry = pathToFileURL(
  path.join(ROOT_DIR, "node_modules", "webdriverio", "build", "node.js")
).href;
const { remote } = await import(wdioEntry);

const PRODUCT_IDS = process.argv.slice(2).map((s) => s.trim()).filter(Boolean);
if (PRODUCT_IDS.length === 0) {
  console.error("用法: node snap-exact-skus.mjs <product_id1> [product_id2 ...]");
  process.exit(1);
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function detectUdid() {
  if (process.env.MOBILE_UDID?.trim()) return process.env.MOBILE_UDID.trim();
  const out = execSync("adb devices", { encoding: "utf-8" });
  const line = out.split(/\r?\n/).find((l) => /\tdevice\b/.test(l));
  if (!line) throw new Error("未检测到在线 Android 真机（请检查 USB/无线调试 adb devices）");
  return line.split("\t")[0].trim();
}

const OUT_DIR = process.env.OUT_DIR
  ? path.resolve(process.env.OUT_DIR)
  : path.join(ROOT_DIR, "data", "reports", "pricing", "snaps", `${todayStr()}_exact`);
fs.mkdirSync(OUT_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const udid = detectUdid();
  const host = process.env.MOBILE_APPIUM_HOST ?? "127.0.0.1";
  const port = Number(process.env.MOBILE_APPIUM_PORT ?? "4723");
  console.log(`[snap-exact-skus] udid=${udid} Appium=http://${host}:${port} out=${OUT_DIR}`);

  const driver = await remote({
    hostname: host,
    port,
    path: "/",
    logLevel: "error",
    capabilities: {
      platformName: "Android",
      "appium:automationName": "UiAutomator2",
      "appium:udid": udid,
      "appium:noReset": true,
      "appium:skipDeviceInitialization": true,
      "appium:skipServerInstallation": true,
      "appium:forceAppLaunch": false,
      "appium:newCommandTimeout": 180,
    },
  });

  try {
    const { width, height } = await driver.getWindowSize();
    for (const pid of PRODUCT_IDS) {
      console.log(`[snap-exact-skus] === ${pid} ===`);
      execSync(
        `adb -s ${udid} shell "am start -a android.intent.action.VIEW -d 'snssdk1128://goods/seeding?promotion_id=${pid}' -p com.ss.android.ugc.aweme"`,
        { stdio: "ignore" }
      );
      await sleep(3200);

      const detailPath = path.join(OUT_DIR, `${pid}_detail.png`);
      fs.writeFileSync(detailPath, Buffer.from(await driver.takeScreenshot(), "base64"));
      console.log(`[snap-exact-skus] saved ${detailPath}`);

      // 点击底部右侧购买/领券按钮呼出 SKU 面板
      await driver.performActions([
        {
          type: "pointer",
          id: "finger1",
          parameters: { pointerType: "touch" },
          actions: [
            { type: "pointerMove", duration: 0, x: Math.round(width * 0.8), y: Math.round(height * 0.945) },
            { type: "pointerDown", button: 0 },
            { type: "pause", duration: 80 },
            { type: "pointerUp", button: 0 },
          ],
        },
      ]);
      await sleep(1800);

      const skuPath = path.join(OUT_DIR, `${pid}_sku.png`);
      fs.writeFileSync(skuPath, Buffer.from(await driver.takeScreenshot(), "base64"));
      console.log(`[snap-exact-skus] saved ${skuPath}`);

      await driver.pressKeyCode(4);
      await sleep(500);
      await driver.pressKeyCode(4);
      await sleep(500);
    }
  } finally {
    await driver.deleteSession();
  }
}

main().catch((err) => {
  console.error("[snap-exact-skus] FAILED:", err);
  process.exit(1);
});
