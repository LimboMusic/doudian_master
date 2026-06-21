// 独立的抖音商城「搜索 → 商品列表 → 解析」爬取脚本（仿 src/mobile 流程的精简版）。
//
// 前置：本机已启动 Appium（默认 http://127.0.0.1:4723），且已连接一台 Android 真机
//      （adb devices 能看到），抖音已登录。
//
// 用法：
//   node scripts/mobile-crawl.mjs 玩偶
//   MOBILE_UDID=xxxx node scripts/mobile-crawl.mjs 玩偶
//
// 产物：把解析到的商品打印到控制台，并把最终页 pageSource 落到
//      .data/mobile-crawl/last-page.xml 方便复核 XPath。

import fs from "node:fs";
import path from "node:path";
import { remote } from "webdriverio";

const QUERY = process.argv.slice(2).join(" ").trim() || "玩偶";
const HOST = process.env.MOBILE_APPIUM_HOST ?? "127.0.0.1";
const PORT = Number(process.env.MOBILE_APPIUM_PORT ?? "4723");
const UDID = (process.env.MOBILE_UDID ?? "").trim() || undefined;
const PKG = process.env.MOBILE_DOUYIN_APP_PACKAGE ?? "com.ss.android.ugc.aweme";

const log = (...a) => console.log("[crawl]", ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------------- 解析 ---- */

/** XML 实体解码：&#10; → 换行 等，否则价格滚轮会被误判成标题 */
function decodeXmlEntities(s) {
  return s
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function matchAttr(attrs, name) {
  const m = new RegExp(`${name}="([^"]*)"`).exec(attrs);
  return m ? decodeXmlEntities(m[1]) : undefined;
}

const isScrollWheel = (d) => /^[\d\n\s]+$/.test(d) && d.includes("\n");
const isPriceLabel = (d) => /券后价|到手价|促销价|活动价|秒杀价/.test(d);
// 列表里混入的统计行/店铺信息，不是商品标题
const isNoise = (d) =>
  /^(全店)?已售[\d.]+[万千]?\+?件?$/.test(d) ||
  /^[\d.]+[万千]?\+?人(付款|购买|想要)$/.test(d) ||
  /^(全店)?已售/.test(d);

// 同时兼容 Appium 的真实类名标签 <android.view.ViewGroup …> 与 dump 的 <node …>
const ELEMENT_TAG_RE = /<[A-Za-z_][\w.]*\b([^>]*?)\/?>/g;

function parseProducts(xml) {
  const items = [];
  const seen = new Set();
  let m;
  ELEMENT_TAG_RE.lastIndex = 0;
  while ((m = ELEMENT_TAG_RE.exec(xml)) !== null) {
    const attrs = m[1] ?? "";
    const cls = matchAttr(attrs, "class") ?? "";
    const desc = (matchAttr(attrs, "content-desc") ?? "").trim();
    const rid = matchAttr(attrs, "resource-id") ?? "";

    if (
      cls.endsWith("ViewGroup") &&
      rid === "" &&
      desc.length >= 8 &&
      desc.length <= 200 &&
      !isScrollWheel(desc) &&
      !isPriceLabel(desc) &&
      !isNoise(desc)
    ) {
      if (!seen.has("t|" + desc)) {
        seen.add("t|" + desc);
        items.push({ title: desc.slice(0, 120) });
      }
    }

    if (isPriceLabel(desc)) {
      const last = items[items.length - 1];
      if (last && !last.detail) last.detail = desc;
    }
  }

  // 兜底：@text 含 ¥（旧版/部分页面）
  ELEMENT_TAG_RE.lastIndex = 0;
  while ((m = ELEMENT_TAG_RE.exec(xml)) !== null) {
    const attrs = m[1] ?? "";
    const text = (matchAttr(attrs, "text") ?? "").trim();
    if (!text.includes("¥") && !text.includes("￥")) continue;
    const price = (text.match(/[¥￥][\d.,]+/) || [text])[0];
    if (!seen.has("p|" + price)) {
      seen.add("p|" + price);
      items.push({ price });
    }
  }
  return items;
}

/* ------------------------------------------------------------- 工具点击 ---- */

async function clickFirst(d, selectors, label, timeout = 5000) {
  const errs = [];
  for (const sel of selectors) {
    try {
      const el = await d.$(sel);
      await el.waitForDisplayed({ timeout });
      await el.click();
      log(`已点击「${label}」: ${sel.slice(0, 70)}`);
      return true;
    } catch (e) {
      errs.push(`${sel.slice(0, 40)}: ${e.message?.split("\n")[0]}`);
    }
  }
  throw new Error(`点击「${label}」失败:\n  ${errs.join("\n  ")}`);
}

async function clickOptional(d, selectors, label, timeout = 800) {
  for (const sel of selectors) {
    try {
      const el = await d.$(sel);
      await el.waitForDisplayed({ timeout });
      await el.click();
      log(`已关闭/点击「${label}」`);
      return true;
    } catch { /* next */ }
  }
  return false;
}

async function dismissPopups(d) {
  const sels = [
    'android=new UiSelector().text("知道了")',
    'android=new UiSelector().text("我知道了")',
    'android=new UiSelector().text("关闭")',
    'android=new UiSelector().textContains("不感兴趣")',
    'android=new UiSelector().text("以后再说")',
    '//*[contains(@content-desc,"关闭") and @clickable="true"]',
  ];
  for (let i = 0; i < 2; i++) {
    if (!(await clickOptional(d, sels, "弹窗", 700))) break;
    await sleep(500);
  }
}

/* ----------------------------------------------------------------- 主流程 --- */

async function main() {
  log(`搜索词="${QUERY}"  Appium=http://${HOST}:${PORT}  udid=${UDID ?? "(默认)"}`);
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
    // 1. 切到抖音
    log("activateApp", PKG);
    await d.execute("mobile: activateApp", { appId: PKG });
    await sleep(1500);

    // 2. 底部「商城」Tab（若停在子页先连按返回）
    const mallSels = [
      'android=new UiSelector().text("商城")',
      'android=new UiSelector().descriptionContains("商城")',
      '//*[@text="商城"]',
    ];
    const mallVisible = async () => {
      for (const s of mallSels) {
        try { if (await (await d.$(s)).isDisplayed()) return true; } catch {}
      }
      return false;
    };
    if (!(await mallVisible())) {
      log("底部商城Tab不可见，连按返回回主页…");
      for (let i = 0; i < 5 && !(await mallVisible()); i++) {
        try { await d.back(); } catch {}
        await sleep(600);
      }
    }
    await clickFirst(d, mallSels, "商城Tab");
    await sleep(800);

    // 3. 搜索入口
    await clickFirst(d, [
      'android=new UiSelector().descriptionContains("搜索")',
      'android=new UiSelector().textContains("搜索")',
      '//*[contains(@content-desc,"搜索")]',
      '//*[contains(@text,"搜索")]',
    ], "搜索入口");
    await sleep(600);

    // 4. 输入搜索词
    let typed = false;
    try {
      const focused = await d.$('android=new UiSelector().className("android.widget.EditText").focused(true)');
      await focused.waitForDisplayed({ timeout: 3000 });
      await focused.setValue(QUERY);
      typed = true;
    } catch {}
    if (!typed) {
      const box = await d.$('android=new UiSelector().className("android.widget.EditText")');
      await box.waitForDisplayed({ timeout: 4000 });
      await box.click();
      await box.setValue(QUERY);
    }
    log(`已输入搜索词: ${QUERY}`);
    await sleep(400);

    // 5. 提交搜索（回车）
    try { await d.pressKeyCode(66); } catch {
      await clickFirst(d, ['android=new UiSelector().text("搜索")', '//*[@text="搜索"]'], "搜索按钮");
    }
    await sleep(2000);

    // 6. 结果页点「商品」Tab
    await clickFirst(d, [
      'android=new UiSelector().text("商品")',
      '//android.widget.TextView[@text="商品"]',
      '//*[@text="商品" and @clickable="true"]',
    ], "商品Tab");
    await sleep(1000);
    await dismissPopups(d);
    await sleep(500);

    // 7. 滚动累积解析商品
    //    抖音结果是「双列瀑布流 RecyclerView」，只保留在屏视图、其余回收，
    //    所以单次 getPageSource 只能看到 ~3 张卡。需要边滚动边累积去重。
    const outDir = path.resolve(".data/mobile-crawl");
    fs.mkdirSync(outDir, { recursive: true });

    const seenTitles = new Set();
    const products = [];
    const SCROLLS = Number(process.env.MOBILE_CRAWL_SCROLLS ?? "6");
    let lastXml = "";

    for (let i = 0; i <= SCROLLS; i++) {
      const xml = await d.getPageSource();
      lastXml = xml;
      let added = 0;
      for (const p of parseProducts(xml)) {
        const key = p.title ?? p.price ?? "";
        if (!key || seenTitles.has(key)) continue;
        seenTitles.add(key);
        products.push(p);
        added++;
      }
      log(`第 ${i + 1}/${SCROLLS + 1} 屏：本屏新增 ${added} 条，累计 ${products.length} 条`);
      if (i < SCROLLS) {
        // 向上滑约 70% 屏高，露出下一批卡片
        const { width, height } = await d.getWindowRect();
        await d.action("pointer")
          .move({ x: Math.round(width / 2), y: Math.round(height * 0.82) })
          .down()
          .pause(100)
          .move({ x: Math.round(width / 2), y: Math.round(height * 0.22), duration: 600 })
          .up()
          .perform();
        await sleep(900);
      }
    }

    fs.writeFileSync(path.join(outDir, "last-page.xml"), lastXml, "utf8");
    log(`共解析到 ${products.length} 条商品：`);
    for (const p of products) console.log("   •", JSON.stringify(p, null, 0));
    log(`最后一屏 pageSource 已保存 → ${path.join(outDir, "last-page.xml")}`);
    return products;
  } finally {
    try { await d.deleteSession(); } catch {}
  }
}

main().catch((e) => {
  console.error("[crawl] 失败:", e?.message || e);
  process.exit(1);
});
