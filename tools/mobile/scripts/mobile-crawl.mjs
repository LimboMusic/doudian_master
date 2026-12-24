// 抖音商城「同款同行巡检」脚本（基于 Appium / UiAutomator2）。
//
// 前置：本机已启动 Appium（默认 http://127.0.0.1:4723，可用 npm run mobile:dev 启动），
//      且已连接 Android 真机（adb devices 可见），抖音已登录。
//
// 用法：
//   npm run mobile:competitor                     # 按 config/shop-rules.json 的 watched_products 巡检
//   npm run mobile:competitor:dry                 # 离线自检（不连手机，验证解析与报告生成）
//   node tools/mobile/scripts/mobile-crawl.mjs 奶芙小羊抱枕
//   MOBILE_UDID=xxxx node tools/mobile/scripts/mobile-crawl.mjs --watched
//
// 产物：
//   data/reports/competitor/YYYY-MM-DD_<关键词>.json
//   data/reports/competitor/YYYY-MM-DD_同行巡检.md
//   logs/mobile-crawl/last-page.xml

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { remote } from "webdriverio";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "../../..");
const SHOP_RULES_PATH = path.join(ROOT_DIR, "config", "shop-rules.json");
const REPORT_DIR = path.join(ROOT_DIR, "data", "reports", "competitor");
const LOG_DIR = path.join(ROOT_DIR, "logs", "mobile-crawl");

const ARGS = process.argv.slice(2);
const DRY_RUN = ARGS.includes("--dry-run");
const USE_WATCHED = ARGS.includes("--watched");
const POSITIONAL_QUERY = ARGS.filter((a) => !a.startsWith("--")).join(" ").trim();

const HOST = process.env.MOBILE_APPIUM_HOST ?? "127.0.0.1";
const PORT = Number(process.env.MOBILE_APPIUM_PORT ?? "4723");
const UDID = (process.env.MOBILE_UDID ?? "").trim() || undefined;
const PKG = process.env.MOBILE_DOUYIN_APP_PACKAGE ?? "com.ss.android.ugc.aweme";
const SCROLLS = Number(process.env.MOBILE_CRAWL_SCROLLS ?? "6");

const log = (...a) => console.log("[mobile-competitor]", ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function todayStr() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function sanitizeFilename(s) {
  return s.replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 40) || "query";
}

/* ---------------------------------------------------------------- 解析 ---- */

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
const isPriceLabel = (d) => /券后价|到手价|促销价|活动价|秒杀价|[¥￥]\s*\d/.test(d);
const isSoldLabel = (d) => /^(?:全店)?已售[\d.]+[万千]?\+?件?$/.test(d);
const isNoise = (d) =>
  /^(全店)?已售[\d.]+[万千]?\+?件?$/.test(d) ||
  /^[\d.]+[万千]?\+?人(付款|购买|想要)$/.test(d) ||
  /^(全店)?已售/.test(d);

const ELEMENT_TAG_RE = /<[A-Za-z_][\w.]*\b([^>]*?)\/?>/g;

export function extractPriceNumber(text) {
  if (!text) return null;
  const m = String(text).match(/(?:[¥￥]|券后价|到手价|活动价|秒杀价|促销价)\s*[¥￥]?\s*(\d+(?:\.\d{1,2})?)/);
  if (m) return Number(m[1]);
  const fallback = String(text).match(/(\d+(?:\.\d{1,2})?)/);
  return fallback ? Number(fallback[1]) : null;
}

export function parseProducts(xml) {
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
      if (last && !last.detail) {
        last.detail = desc;
        last.priceValue = extractPriceNumber(desc);
      }
    }

    if (isSoldLabel(desc)) {
      const last = items[items.length - 1];
      if (last && !last.sales) last.sales = desc;
    }
  }

  // 兜底：@text 含 ¥
  ELEMENT_TAG_RE.lastIndex = 0;
  while ((m = ELEMENT_TAG_RE.exec(xml)) !== null) {
    const attrs = m[1] ?? "";
    const text = (matchAttr(attrs, "text") ?? "").trim();
    if (!text.includes("¥") && !text.includes("￥")) continue;
    const price = (text.match(/[¥￥][\d.,]+/) || [text])[0];
    if (!seen.has("p|" + price)) {
      seen.add("p|" + price);
      items.push({ price, priceValue: extractPriceNumber(price) });
    }
  }
  return items;
}

function summarizePrices(products, costReference) {
  const prices = products
    .map((p) => (typeof p.priceValue === "number" && Number.isFinite(p.priceValue) ? p.priceValue : extractPriceNumber(p.detail || p.price)))
    .filter((v) => typeof v === "number" && Number.isFinite(v) && v > 0)
    .sort((a, b) => a - b);

  if (prices.length === 0) {
    return {
      pricedCount: 0,
      min: null,
      median: null,
      avg: null,
      max: null,
      verdict: "未提取到有效价格样本，建议人工复核 logs/mobile-crawl/last-page.xml",
    };
  }

  const min = prices[0];
  const max = prices[prices.length - 1];
  const avg = Number((prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2));
  const mid = Math.floor(prices.length / 2);
  const median =
    prices.length % 2 === 1
      ? prices[mid]
      : Number(((prices[mid - 1] + prices[mid]) / 2).toFixed(2));

  let verdict = "已获取同款价格带，请结合自身拿货价评估利润空间。";
  if (typeof costReference === "number" && costReference > 0) {
    const minMargin = Number((((min - costReference) / min) * 100).toFixed(1));
    const medMargin = Number((((median - costReference) / median) * 100).toFixed(1));
    if (median <= costReference * 1.1) {
      verdict = `高危卷价：同款中位价 ¥${median} 已逼近参考成本 ¥${costReference}（毛利率约 ${medMargin}%），建议准备下一个接力品。`;
    } else if (min <= costReference * 1.1) {
      verdict = `局部低价内卷：最低价 ¥${min}（毛利率 ${minMargin}%），但中位价 ¥${median} 仍有约 ${medMargin}% 空间，可继续观察或做差异化图文。`;
    } else {
      verdict = `利润空间健康：中位价 ¥${median}（相对参考成本 ¥${costReference} 约 ${medMargin}% 毛利空间），可继续稳住流量。`;
    }
  }

  return { pricedCount: prices.length, min, median, avg, max, verdict };
}

function loadTargets() {
  if (POSITIONAL_QUERY && !USE_WATCHED) {
    return [{ alias: POSITIONAL_QUERY, keyword: POSITIONAL_QUERY, productId: null, costReference: null }];
  }
  if (!fs.existsSync(SHOP_RULES_PATH)) {
    return [{ alias: "默认搜索", keyword: POSITIONAL_QUERY || "奶芙小羊抱枕", productId: null, costReference: null }];
  }
  const rules = JSON.parse(fs.readFileSync(SHOP_RULES_PATH, "utf8"));
  const watched = Array.isArray(rules.watched_products) ? rules.watched_products : [];
  const targets = watched
    .filter((item) => item && item.competitor_search_keyword)
    .map((item) => ({
      alias: item.alias || item.title || item.competitor_search_keyword,
      keyword: String(item.competitor_search_keyword).trim(),
      productId: item.product_id || null,
      costReference: typeof item.cost_reference === "number" ? item.cost_reference : null,
    }));

  if (targets.length === 0) {
    return [{ alias: "默认搜索", keyword: POSITIONAL_QUERY || "奶芙小羊抱枕", productId: null, costReference: null }];
  }
  return targets;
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

async function crawlOneKeyword(d, keyword) {
  const mallSels = [
    'android=new UiSelector().text("商城")',
    'android=new UiSelector().text("抖音商城")',
    'android=new UiSelector().descriptionContains("商城")',
    '//*[@text="商城" or @text="抖音商城"]',
  ];
  const findVisibleMall = async () => {
    for (const s of mallSels) {
      try {
        const el = await d.$(s);
        if (await el.isDisplayed()) return { sel: s, el };
      } catch {}
    }
    return null;
  };
  let foundMall = await findVisibleMall();
  if (!foundMall) {
    log("底部商城Tab不可见，连按返回回主页…");
    for (let i = 0; i < 5 && !foundMall; i++) {
      try { await d.back(); } catch {}
      await sleep(600);
      foundMall = await findVisibleMall();
    }
  }
  if (foundMall) {
    await foundMall.el.click();
    log(`已点击「商城Tab」: ${foundMall.sel.slice(0, 70)}`);
  } else {
    await clickFirst(d, mallSels, "商城Tab");
  }
  await sleep(800);

  await clickFirst(d, [
    'android=new UiSelector().descriptionContains("搜索")',
    'android=new UiSelector().textContains("搜索")',
    '//*[contains(@content-desc,"搜索")]',
    '//*[contains(@text,"搜索")]',
  ], "搜索入口");
  await sleep(600);

  let typed = false;
  try {
    const focused = await d.$('android=new UiSelector().className("android.widget.EditText").focused(true)');
    await focused.waitForDisplayed({ timeout: 3000 });
    await focused.setValue(keyword);
    typed = true;
  } catch {}
  if (!typed) {
    const box = await d.$('android=new UiSelector().className("android.widget.EditText")');
    await box.waitForDisplayed({ timeout: 4000 });
    await box.click();
    await box.setValue(keyword);
  }
  log(`已输入搜索词: ${keyword}`);
  await sleep(400);

  try {
    await d.pressKeyCode(66);
  } catch {
    await clickFirst(d, ['android=new UiSelector().text("搜索")', '//*[@text="搜索"]'], "搜索按钮");
  }
  await sleep(2000);

  await clickFirst(d, [
    'android=new UiSelector().text("商品")',
    '//android.widget.TextView[@text="商品"]',
    '//*[@text="商品" and @clickable="true"]',
  ], "商品Tab");
  await sleep(1000);
  await dismissPopups(d);
  await sleep(500);

  fs.mkdirSync(LOG_DIR, { recursive: true });
  const seenTitles = new Set();
  const products = [];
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
    log(`[${keyword}] 第 ${i + 1}/${SCROLLS + 1} 屏：本屏新增 ${added} 条，累计 ${products.length} 条`);
    if (i < SCROLLS) {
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

  fs.writeFileSync(path.join(LOG_DIR, "last-page.xml"), lastXml, "utf8");
  return products;
}

function writeReports(results) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const date = todayStr();
  const mdLines = [
    `# ${date} 抖音手机端同行同款巡检${DRY_RUN ? "（离线演练 DRY-RUN）" : ""}`,
    "",
    `> 生成时间：${new Date().toLocaleString("zh-CN", { hour12: false })}`,
    "",
  ];

  for (const r of results) {
    const jsonName = `${date}_${sanitizeFilename(r.keyword)}${DRY_RUN ? "_dryrun" : ""}.json`;
    const jsonPath = path.join(REPORT_DIR, jsonName);
    fs.writeFileSync(jsonPath, JSON.stringify(r, null, 2), "utf8");

    const s = r.summary;
    mdLines.push(`## ${r.alias}（搜索词：\`${r.keyword}\`）`);
    if (r.productId) mdLines.push(`- 对应店铺商品 ID：\`${r.productId}\``);
    if (r.costReference != null) mdLines.push(`- 参考采购成本：¥${r.costReference}`);
    mdLines.push(
      `- 抓取样本：共 ${r.products.length} 条（有效价格 ${s.pricedCount} 条）`,
      `- 同款价格带：最低 ${s.min != null ? `¥${s.min}` : "-"} ｜ 中位 ${s.median != null ? `¥${s.median}` : "-"} ｜ 均价 ${s.avg != null ? `¥${s.avg}` : "-"} ｜ 最高 ${s.max != null ? `¥${s.max}` : "-"}`,
      `- **判断建议**：${s.verdict}`,
      ""
    );

    if (r.products.length > 0) {
      mdLines.push("| # | 同款标题 | 价格标签 | 数值价 | 销量 |");
      mdLines.push("|---:|---|---|---:|---|");
      r.products.slice(0, 20).forEach((p, idx) => {
        const title = String(p.title || "(仅价格)").replace(/\|/g, " ");
        const detail = String(p.detail || p.price || "-").replace(/\|/g, " ");
        const pv = p.priceValue != null ? `¥${p.priceValue}` : "-";
        const sales = String(p.sales || "-").replace(/\|/g, " ");
        mdLines.push(`| ${idx + 1} | ${title} | ${detail} | ${pv} | ${sales} |`);
      });
      mdLines.push("");
    }
  }

  const mdName = `${date}_同行巡检${DRY_RUN ? "_dryrun" : ""}.md`;
  const mdPath = path.join(REPORT_DIR, mdName);
  fs.writeFileSync(mdPath, mdLines.join("\n"), "utf8");
  return { mdPath };
}

/* ----------------------------------------------------------------- 主流程 --- */

async function main() {
  const targets = loadTargets();
  log(`待巡检目标 (${targets.length} 个): ${targets.map((t) => `${t.alias}[${t.keyword}]`).join(", ")}`);

  if (DRY_RUN) {
    const sampleXml = `
      <hierarchy>
        <android.view.ViewGroup content-desc="奶芙小羊抱枕长条睡觉毛绒玩具趴趴羊玩偶女生礼物" resource-id="" />
        <android.view.ViewGroup content-desc="券后价¥24.90" resource-id="" />
        <android.view.ViewGroup content-desc="已售1.2万+件" resource-id="" />
        <android.view.ViewGroup content-desc="软萌趴趴羊长条抱枕侧睡夹腿枕床上公仔" resource-id="" />
        <android.view.ViewGroup content-desc="到手价¥19.80" resource-id="" />
        <android.view.ViewGroup content-desc="已售3500+件" resource-id="" />
        <android.view.ViewGroup content-desc="新款大号奶芙小羊毛绒抱枕送闺蜜生日礼物" resource-id="" />
        <android.view.ViewGroup content-desc="活动价¥29.90" resource-id="" />
        <android.view.ViewGroup content-desc="已售860件" resource-id="" />
      </hierarchy>
    `;
    const results = targets.map((t) => {
      const products = parseProducts(sampleXml);
      return { ...t, products, summary: summarizePrices(products, t.costReference) };
    });
    const { mdPath } = writeReports(results);
    log(`DRY-RUN 完成！离线演练报告已生成 → ${mdPath}`);
    return;
  }

  log(`Appium=http://${HOST}:${PORT}  udid=${UDID ?? "(默认)"}`);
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
      "appium:skipUnlock": true,
      "appium:newCommandTimeout": 300,
      "appium:settings[waitForIdleTimeout]": 0,
      "appium:settings[waitForSelectorTimeout]": 1000,
      ...(UDID ? { "appium:udid": UDID } : {}),
    },
  });

  try {
    log("activateApp", PKG);
    await d.execute("mobile: activateApp", { appId: PKG });
    await sleep(1500);

    const results = [];
    for (const t of targets) {
      const products = await crawlOneKeyword(d, t.keyword);
      results.push({ ...t, products, summary: summarizePrices(products, t.costReference) });
    }
    const { mdPath } = writeReports(results);
    log(`巡检完成！汇总报告已保存 → ${mdPath}`);
  } finally {
    try { await d.deleteSession(); } catch {}
  }
}

main().catch((e) => {
  console.error("[mobile-competitor] 失败:", e?.message || e);
  process.exit(1);
});
