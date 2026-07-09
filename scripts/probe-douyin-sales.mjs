/**
 * 探路脚本：抖音搜索商品 → 落盘各步骤 pageSource
 * 目标：确认"已售xx件"在哪一层 XML、与标题的位置关系
 *
 * 用法：node scripts/probe-douyin-sales.mjs 玩偶
 */
import fs from "node:fs";
import path from "node:path";
import { remote } from "webdriverio";

const QUERY = process.argv.slice(2).join(" ").trim() || "玩偶";
const HOST = process.env.MOBILE_APPIUM_HOST ?? "127.0.0.1";
const PORT = Number(process.env.MOBILE_APPIUM_PORT ?? "4723");
const UDID = (process.env.MOBILE_UDID ?? "").trim() || undefined;
const PKG = "com.ss.android.ugc.aweme";

const OUT = path.resolve(".data/probe-sales");
fs.mkdirSync(OUT, { recursive: true });

const log = (...a) => console.log("[probe]", ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function dump(d, name) {
  const xml = await d.getPageSource();
  const p = path.join(OUT, `${name}.xml`);
  fs.writeFileSync(p, xml, "utf8");
  log(`落盘 → ${p}  (${xml.length} bytes)`);
  return xml;
}

async function clickOptional(d, sels, label, timeout = 800) {
  for (const s of sels) {
    try {
      const el = await d.$(s);
      await el.waitForDisplayed({ timeout });
      await el.click();
      log(`点击「${label}」: ${s.slice(0, 60)}`);
      return true;
    } catch {}
  }
  return false;
}

async function main() {
  log(`搜索词="${QUERY}"  产物目录=${OUT}`);
  const d = await remote({
    hostname: HOST,
    port: PORT,
    path: "/",
    logLevel: "warn",
    connectionRetryTimeout: 120_000,
    capabilities: {
      platformName: "Android",
      "appium:automationName": "UiAutomator2",
      "appium:deviceName": "Android",
      "appium:noReset": true,
      "appium:dontStopAppOnReset": true,
      "appium:newCommandTimeout": 300,
      "appium:disableWindowAnimation": true,
      ...(UDID ? { "appium:udid": UDID } : {}),
    },
  });

  try {
    // 1. 打开抖音
    await d.execute("mobile: activateApp", { appId: PKG });
    await sleep(1500);
    await dump(d, "01-app-open");

    // 2. 进商城 Tab
    const mallOk = await clickOptional(d, [
      'android=new UiSelector().text("商城")',
      'android=new UiSelector().descriptionContains("商城")',
      '//*[@text="商城"]',
    ], "商城Tab", 5000);
    await sleep(1000);
    await dump(d, "02-mall-tab");

    // 3. 搜索入口
    await clickOptional(d, [
      'android=new UiSelector().descriptionContains("搜索")',
      'android=new UiSelector().textContains("搜索")',
      '//*[contains(@content-desc,"搜索")]',
      '//*[contains(@text,"搜索")]',
    ], "搜索入口", 5000);
    await sleep(600);
    await dump(d, "03-search-box");

    // 4. 输入关键词
    let typed = false;
    for (const s of [
      'android=new UiSelector().className("android.widget.EditText").focused(true)',
      'android=new UiSelector().className("android.widget.EditText")',
    ]) {
      try {
        const el = await d.$(s);
        await el.waitForDisplayed({ timeout: 3000 });
        await el.click();
        await el.setValue(QUERY);
        typed = true;
        log("输入关键词 OK");
        break;
      } catch {}
    }
    if (!typed) { log("警告：未能输入关键词"); }
    await sleep(400);

    // 5. 提交搜索
    try { await d.pressKeyCode(66); } catch {
      await clickOptional(d, ['android=new UiSelector().text("搜索")', '//*[@text="搜索"]'], "搜索按钮", 3000);
    }
    await sleep(2500);
    await dump(d, "04-search-result");

    // 6. 尝试点「商品」Tab（各种可能的文字）
    const productTabOk = await clickOptional(d, [
      'android=new UiSelector().text("商品")',
      'android=new UiSelector().text("综合")',
      '//android.widget.TextView[@text="商品"]',
      '//*[@text="商品" and @clickable="true"]',
      '//*[@text="综合" and @clickable="true"]',
    ], "商品/综合Tab", 3000);
    await sleep(1000);
    await dump(d, "05-product-tab");

    // 7. 滑一屏，再落盘（看 RecyclerView 回收情况）
    const { width, height } = await d.getWindowRect();
    await d.action("pointer")
      .move({ x: Math.round(width / 2), y: Math.round(height * 0.8) })
      .down().pause(80)
      .move({ x: Math.round(width / 2), y: Math.round(height * 0.25), duration: 500 })
      .up().perform();
    await sleep(900);
    await dump(d, "06-after-scroll");

    // 8. 尝试点第一个商品进详情页
    log("尝试点击第一个商品进详情页…");
    let clicked = false;
    for (const s of [
      '//*[@clickable="true" and @content-desc!="" and string-length(@content-desc) > 8]',
      'android=new UiSelector().clickable(true).descriptionMatches(".{8,}")',
    ]) {
      try {
        const els = await d.$$(s);
        if (els.length > 0) {
          await els[0].click();
          clicked = true;
          log(`点击了第一个商品元素`);
          break;
        }
      } catch {}
    }
    await sleep(2000);
    await dump(d, "07-product-detail");

    log("探路完成。产物：", fs.readdirSync(OUT).join(", "));
  } finally {
    try { await d.deleteSession(); } catch {}
  }
}

main().catch((e) => {
  console.error("[probe] 失败:", e?.message || e);
  process.exit(1);
});
