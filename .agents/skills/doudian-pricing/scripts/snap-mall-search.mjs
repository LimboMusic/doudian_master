// 真机抖音商城关键词搜索双屏截屏脚本（绕过新版抖音列表价格整数位 Canvas 防爬）
// 用法：
//   node .agents/skills/doudian-pricing/scripts/snap-mall-search.mjs "红枣花生压床娃娃" "奶白卷毛wink小羊挂件"
//
// 环境变量：
//   MOBILE_UDID         指定 adb 设备号（默认自动检测）
//   MOBILE_APPIUM_HOST  默认 127.0.0.1
//   MOBILE_APPIUM_PORT  默认 4723
//   OUT_DIR             截图输出目录，默认 data/reports/pricing/snaps/YYYY-MM-DD_search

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

const KEYWORDS = process.argv.slice(2).map((s) => s.trim()).filter(Boolean);
if (KEYWORDS.length === 0) {
  console.error("用法: node snap-mall-search.mjs <关键词1> [关键词2 ...]");
  process.exit(1);
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function sanitize(s) {
  return s.replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 32) || "kw";
}

function detectUdid() {
  if (process.env.MOBILE_UDID?.trim()) return process.env.MOBILE_UDID.trim();
  const out = execSync("adb devices", { encoding: "utf-8" });
  const line = out.split(/\r?\n/).find((l) => /\tdevice\b/.test(l));
  if (!line) throw new Error("未检测到在线 Android 真机（请检查 adb devices）");
  return line.split("\t")[0].trim();
}

const OUT_DIR = process.env.OUT_DIR
  ? path.resolve(process.env.OUT_DIR)
  : path.join(ROOT_DIR, "data", "reports", "pricing", "snaps", `${todayStr()}_search`);
fs.mkdirSync(OUT_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const udid = detectUdid();
  const host = process.env.MOBILE_APPIUM_HOST ?? "127.0.0.1";
  const port = Number(process.env.MOBILE_APPIUM_PORT ?? "4723");
  console.log(`[snap-mall-search] udid=${udid} Appium=http://${host}:${port} out=${OUT_DIR}`);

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
    await driver.activateApp("com.ss.android.ugc.aweme");
    await sleep(1500);

    for (let idx = 0; idx < KEYWORDS.length; idx++) {
      const kw = KEYWORDS[idx];
      const prefix = `p${idx + 1}_${sanitize(kw)}`;
      console.log(`[snap-mall-search] === ${prefix} ===`);

      let editBox = null;
      try {
        const eb = await driver.$('android=new UiSelector().className("android.widget.EditText")');
        if (await eb.isExisting()) editBox = eb;
      } catch {}

      if (!editBox) {
        for (let i = 0; i < 4; i++) {
          const mall = await driver.$('android=new UiSelector().text("商城")');
          if (await mall.isExisting()) {
            await mall.click();
            await sleep(1200);
            break;
          }
          await driver.pressKeyCode(4);
          await sleep(800);
        }
        const searchBtn = await driver.$('android=new UiSelector().descriptionContains("搜索")');
        if (await searchBtn.isExisting()) {
          await searchBtn.click();
          await sleep(1000);
        } else {
          // 兜底点击商城页顶部搜索栏区域
          await driver.performActions([
            {
              type: "pointer",
              id: "finger_tap",
              parameters: { pointerType: "touch" },
              actions: [
                { type: "pointerMove", duration: 0, x: Math.round(width * 0.45), y: Math.round(height * 0.085) },
                { type: "pointerDown", button: 0 },
                { type: "pause", duration: 80 },
                { type: "pointerUp", button: 0 },
              ],
            },
          ]);
          await sleep(1000);
        }
        editBox = await driver.$('android=new UiSelector().className("android.widget.EditText")');
      }

      await editBox.click();
      await sleep(400);
      await editBox.setValue(kw);
      await sleep(400);
      const submitBtn = await driver.$('android=new UiSelector().text("搜索")');
      if (await submitBtn.isExisting()) await submitBtn.click();
      else await driver.pressKeyCode(66);
      await sleep(2500);

      try {
        const goodsTab = await driver.$('android=new UiSelector().text("商品")');
        if (await goodsTab.isExisting()) {
          await goodsTab.click();
          await sleep(1800);
        }
      } catch {}

      const p1 = path.join(OUT_DIR, `${prefix}_1.png`);
      fs.writeFileSync(p1, Buffer.from(await driver.takeScreenshot(), "base64"));
      console.log(`[snap-mall-search] saved ${p1}`);

      await driver.performActions([
        {
          type: "pointer",
          id: "finger1",
          parameters: { pointerType: "touch" },
          actions: [
            { type: "pointerMove", duration: 0, x: Math.round(width * 0.5), y: Math.round(height * 0.78) },
            { type: "pointerDown", button: 0 },
            { type: "pause", duration: 100 },
            { type: "pointerMove", duration: 500, x: Math.round(width * 0.5), y: Math.round(height * 0.22) },
            { type: "pointerUp", button: 0 },
          ],
        },
      ]);
      await sleep(1500);

      const p2 = path.join(OUT_DIR, `${prefix}_2.png`);
      fs.writeFileSync(p2, Buffer.from(await driver.takeScreenshot(), "base64"));
      console.log(`[snap-mall-search] saved ${p2}`);

      // 返回到带 EditText 的搜索页，方便下一个词直接输入
      if (idx < KEYWORDS.length - 1) {
        await driver.pressKeyCode(4);
        await sleep(900);
      }
    }
  } finally {
    await driver.deleteSession();
  }
}

main().catch((err) => {
  console.error("[snap-mall-search] FAILED:", err);
  process.exit(1);
});
