import { chromium } from "playwright";
import { appConfig } from "../src/utils/config.js";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ storageState: appConfig.storageStatePath, locale: "zh-CN" });
const page = await context.newPage();
await page.goto("https://compass.jinritemai.com/shop/chance/product-rank", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(5000);
const scripts = await page.evaluate(() => performance.getEntriesByType("resource").map((e: PerformanceResourceTiming) => e.name).filter(n => /\.js(?:\?|$)/.test(n)));
const hits: Array<{ url: string; snippets: string[] }> = [];
for (const url of [...new Set(scripts)]) {
  try {
    const response = await page.request.get(url, { timeout: 15000 });
    const text = await response.text();
    if (!text.includes("market_hot_sale") && !text.includes("请求过于频繁")) continue;
    const snippets: string[] = [];
    for (const needle of ["market_hot_sale", "请求过于频繁", "date_type", "page_size"]) {
      let offset = text.indexOf(needle);
      if (offset < 0) continue;
      snippets.push(text.slice(Math.max(0, offset - 500), Math.min(text.length, offset + 1200)));
    }
    hits.push({ url, snippets });
  } catch {}
}
console.log(JSON.stringify({ scriptCount: scripts.length, hits }, null, 2));
await browser.close();
